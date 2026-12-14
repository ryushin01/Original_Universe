/**
 * 이웃 별 규모 장면입니다: 태양 둘레 1,000광년 안의 별, 거리 고리, 오르트 구름, 글리제 710의 앞날.
 * 별이 초신성으로 터지면 잠깐 타오르고, 문명이 Ⅱ·Ⅲ단계에 이르면 태양과 별들을 다이슨 구로 감쌉니다.
 */
import {
  BufferGeometry,
  Color,
  EdgesGeometry,
  Group,
  IcosahedronGeometry,
  InstancedMesh,
  Line,
  LineBasicMaterial,
  LineLoop,
  LineSegments,
  Matrix4,
  Mesh,
  MeshBasicMaterial,
  Raycaster,
  Scene,
  ShaderMaterial,
  SphereGeometry,
  Vector3,
} from 'three'
import type { PerspectiveCamera } from 'three'
import { clamp } from '@/shared/lib'
import { STARS } from '../../../model/stars/catalog'
import { destinationsOf } from '../../../model/objects'
import { blackbodyColor } from '../../../model/solar/sun'
import { civLevel } from '../../../model/world/civilization'
import {
  disposeObject,
  blastKey,
  faceCamera,
  makeGlow,
  makeSelectionShell,
  makeSky,
  raDecToScene,
} from '../common'
import type { FrameContext, ScaleScene, Target } from '../types'

// 멀리서도 이름을 붙일 주요 별 (목적지 띠에 있는 별)
const MAJOR = new Set(destinationsOf('stars').map((o) => o.id))

/** 거리 압축: 장면 반지름 = 6·√(광년). 가까운 별과 먼 별이 한 화면에 들어오게 제곱근으로 줄임 */
const sceneRadius = (ly: number) => 6 * Math.sqrt(ly)

// 별 하나를 그리는 물체 묶음
interface StarVisual {
  id: string
  group: Group
  // 빛 번짐, 고르기용 구 (핵과 줄기는 모든 별을 묶어 한 번에 그림)
  glow: Mesh
  pick: Mesh
  /** 묶어 그리는 핵에서 이 별의 차례 */
  index: number
  /** 핵이 지금 보이는지 (바뀔 때만 인스턴스 행렬을 고침) */
  coreShown: boolean
  // 장면 위치와 그림 크기
  base: Vector3
  size: number
  /** 폭발 전 빛깔 (처음으로 돌리거나 폭발 전 저장을 불러오면 되돌림) */
  color: Color
  // 초신성이 될 수 있는 별이면 그 폭발 자료 id
  blastId?: string
  /** 폭발 모습으로 바꿨는지 */
  exploded?: boolean
  /** Ⅲ단계 문명이 감싼 다이슨 구 */
  dyson: LineSegments
}

/** 다이슨 구에 감싸인 별: 보이는 빛은 막히고 데워진 껍질의 붉은 적외선빛만 새어 나옴 */
const INFRARED = new Color('#ff7a52')
// 다이슨 구 모양은 모든 별이 함께 씀 (하나만 만들어 메모리를 아낌)
const DYSON_GEOMETRY = new EdgesGeometry(new IcosahedronGeometry(1, 1))
const dysonShell = () => {
  const shell = new LineSegments(DYSON_GEOMETRY, lineMaterial('#9ad5ff', 0.55))
  // 모든 별이 함께 쓰는 모양이라는 표시: 장면을 정리할 때(disposeObject) 지우지 않음
  shell.userData.sharedGeometry = true
  shell.visible = false
  return shell
}

// 반투명 선 재질
const lineMaterial = (color: string, opacity: number) =>
  new LineBasicMaterial({
    color,
    transparent: true,
    opacity,
    depthWrite: false,
  })

// 이웃 별 장면을 만듦
export function createStarsScene(): ScaleScene {
  const scene = new Scene()
  const sky = makeSky({
    radius: 12_000,
    stars: 3200,
    milkyWay: 0.85,
    seed: 17,
    frame: 'ecliptic',
  })
  scene.add(sky.group)

  // 거리 고리 (황도면): Space Advisor의 가는 궤도선처럼
  for (const ly of [5, 10, 25, 50, 100, 250, 500, 1000]) {
    const r = sceneRadius(ly)
    const ring = new LineLoop(
      new BufferGeometry().setFromPoints(
        Array.from(
          { length: 128 },
          (_, i) =>
            new Vector3(
              Math.cos((i / 128) * Math.PI * 2) * r,
              0,
              Math.sin((i / 128) * Math.PI * 2) * r,
            ),
        ),
      ),
      lineMaterial('#7c9cff', ly >= 100 ? 0.16 : 0.22),
    )
    scene.add(ring)
  }

  // 태양과 오르트 구름 (약 1.5광년)
  const sun = makeGlow('#ffd27a', 5, 1.3, 0.5)
  const sunCore = new Mesh(
    new SphereGeometry(0.6, 24, 12),
    new MeshBasicMaterial({ color: '#ffe2a0' }),
  )
  const sunPick = new Mesh(
    new SphereGeometry(2, 8, 6),
    new MeshBasicMaterial({ visible: false }),
  )
  sunPick.userData.id = 'sun'
  const oort = new LineLoop(
    new BufferGeometry().setFromPoints(
      Array.from({ length: 96 }, (_, i) =>
        new Vector3(
          Math.cos((i / 96) * Math.PI * 2),
          0,
          Math.sin((i / 96) * Math.PI * 2),
        ).multiplyScalar(sceneRadius(1.5)),
      ),
    ),
    lineMaterial('#a9bdff', 0.35),
  )
  const sunDyson = dysonShell()
  sunDyson.scale.setScalar(1.6)
  scene.add(sun, sunCore, sunPick, oort, sunDyson)

  const visuals = new Map<string, StarVisual>()
  const pickables: Mesh[] = [sunPick]
  // 별의 핵: 별마다 메시를 두면 draw call이 별 수만큼 늘어, 반지름 1짜리 구 하나를 인스턴스로 묶어 한 번에 그림
  // (자리·크기는 인스턴스 행렬, 색은 인스턴스 색)
  const cores = new InstancedMesh(
    new SphereGeometry(1, 16, 8),
    new MeshBasicMaterial(),
    STARS.length,
  )
  // 인스턴스가 장면 전체에 흩어져 있어 화면 밖 판정(원점 기준)을 끔
  cores.frustumCulled = false
  const coreMatrix = new Matrix4()
  // 핵 하나를 보이거나 감춤. 인스턴스는 visible이 없어 크기를 0으로 줄여 감춤
  const showCore = (v: StarVisual, shown: boolean) => {
    v.coreShown = shown
    const r = shown ? v.size * 0.18 : 0
    coreMatrix.makeScale(r, r, r).setPosition(v.base)
    cores.setMatrixAt(v.index, coreMatrix)
    cores.instanceMatrix.needsUpdate = true
  }
  // 황도면까지 내린 줄기의 양 끝점 (별마다 두 점). 움직이지 않으므로 선분 묶음 하나로 그림
  const stemPoints: Vector3[] = []
  // 별마다: 적경·적위·거리로 자리를 정하고, 표면 온도로 색, 광도로 크기를 정함
  for (const [index, star] of STARS.entries()) {
    const dir = raDecToScene(star.ra, star.dec)
    const base = dir.clone().multiplyScalar(sceneRadius(star.distanceLy))
    const [r, g, b] = blackbodyColor(star.temperature)
    const color = new Color(r, g, b)
    // 광도의 로그로 크기 (아주 밝은 별도 화면을 덮지 않게 상한)
    const size = clamp(1.2 + Math.log10(star.luminosity + 1e-4) * 0.7, 0.6, 5.5)
    const group = new Group()
    group.position.copy(base)
    const glow = makeGlow(color, size * 4, 1, 0.35)
    const pick = new Mesh(
      new SphereGeometry(Math.max(size * 0.8, 2.2), 8, 6),
      new MeshBasicMaterial({ visible: false }),
    )
    pick.userData.id = star.id
    const dyson = dysonShell()
    dyson.scale.setScalar(Math.max(size * 0.9, 0.9))
    group.add(glow, pick, dyson)
    // 황도면까지 내린 줄기 (입체감)
    stemPoints.push(base, new Vector3(base.x, 0, base.z))
    scene.add(group)
    pickables.push(pick)
    const visual: StarVisual = {
      id: star.id,
      group,
      glow,
      pick,
      index,
      coreShown: true,
      base,
      size,
      color,
      blastId: star.blastId,
      dyson,
    }
    cores.setColorAt(index, color)
    showCore(visual, true)
    visuals.set(star.id, visual)
  }
  scene.add(
    cores,
    new LineSegments(
      new BufferGeometry().setFromPoints(stemPoints),
      lineMaterial('#7c9cff', 0.25),
    ),
  )

  // 글리제 710의 앞날: 약 130만 년 뒤 태양 쪽으로 다가오는 길
  const g710 = visuals.get('gliese710')
  const g710Path = new Line(new BufferGeometry(), lineMaterial('#ff9a9a', 0.55))
  if (g710) {
    const end = g710.base
      .clone()
      .normalize()
      .multiplyScalar(sceneRadius(0.17))
      .applyAxisAngle(new Vector3(0, 1, 0), 0.4)
    g710Path.geometry.setFromPoints([g710.base.clone(), end])
  }
  scene.add(g710Path)

  const shell = makeSelectionShell()
  scene.add(shell)
  // 폭발을 처음 본 실제 시각 (폭발 열쇠 → 시각)
  const flareStart = new Map<string, number>()

  // 대상의 위치와 크기
  const target = (id: string): Target | null => {
    if (id === 'sun') return { position: new Vector3(0, 0, 0), radius: 2.5 }
    const v = visuals.get(id)
    return v
      ? { position: v.group.position.clone(), radius: Math.max(v.size, 1.6) }
      : null
  }

  return {
    id: 'stars',
    scene,
    near: 0.05,
    far: 40_000,
    overview: () => ({
      target: new Vector3(0, 0, 0),
      distance: 300,
      elevation: 0.5,
    }),
    target,
    labelAnchor: (id: string, camera: PerspectiveCamera) => {
      const t = target(id)
      if (!t) return null
      // 멀리서 볼 때는 주요 별만 이름을 붙여 겹침을 줄임
      const d = camera.position.distanceTo(t.position)
      return d < 90 || (MAJOR.has(id) && d < 900) ? t : null
    },
    // 광선에 처음 닿은 고르기용 구의 id
    pick(raycaster: Raycaster) {
      const hit = raycaster.intersectObjects(pickables, false)[0]
      return (hit?.object.userData.id as string | undefined) ?? null
    },
    // 한 프레임
    update(ctx: FrameContext) {
      // 세계가 바뀌어 사라진 폭발의 시작 시각은 지움 (새 폭발이 같은 id를 받을 수 있음)
      const live = new Set(ctx.world.blasts.map(blastKey))
      for (const key of flareStart.keys())
        if (!live.has(key)) flareStart.delete(key)
      faceCamera(sun, ctx.camera)
      // 문명 단계: Ⅱ단계부터 태양, Ⅲ단계면 이웃 별들도 다이슨 구로 감쌈
      const level = civLevel(ctx.world)?.id
      const wrapStars = level === 'type3'
      const wrapSun = level === 'type2' || level === 'type3'
      sunDyson.visible = wrapSun
      sunCore.visible = !wrapSun
      // 감싸인 태양은 어둡고 붉게
      const su = (sun.material as ShaderMaterial).uniforms
      su.uIntensity.value = wrapSun ? 0.5 : 1.3
      su.uColor.value.set(wrapSun ? INFRARED : '#ffd27a')
      for (const v of visuals.values()) {
        faceCamera(v.glow, ctx.camera)
        // 초신성이 된 별은 몇 초 동안 밝게 타오르고 잔해로 남음
        const blast = v.blastId
          ? ctx.world.blasts.find((b) => b.sourceId === v.blastId)
          : undefined
        const u = (v.glow.material as ShaderMaterial).uniforms
        if (blast) {
          const key = blastKey(blast)
          if (!flareStart.has(key)) flareStart.set(key, ctx.elapsed)
          const t = ctx.elapsed - flareStart.get(key)!
          // 처음에 7배쯤 커졌다가 3초 남짓에 걸쳐 1.2배로 줄어듦
          const flare = Math.exp(-t / 3) * 6 + 1.2
          v.glow.scale.setScalar(v.size * 4 * flare)
          u.uIntensity.value = 1.4
          u.uColor.value.set('#e8f0ff')
          if (v.coreShown) showCore(v, false)
          v.exploded = true
        } else {
          // 폭발 기록이 없는 세계(처음으로·불러오기)로 바뀌면 원래 별로
          if (v.exploded) {
            v.glow.scale.setScalar(v.size * 4)
            v.exploded = false
          }
          u.uIntensity.value = wrapStars ? 0.6 : 1
          u.uColor.value.copy(wrapStars ? INFRARED : v.color)
          // 감싸인 별은 보이는 빛이 막혀 핵이 보이지 않음
          if (v.coreShown === wrapStars) showCore(v, !wrapStars)
        }
        v.dyson.visible = wrapStars && !blast
      }
      // 선택 표시
      const t = ctx.selected ? target(ctx.selected) : null
      shell.visible = Boolean(t)
      if (t) {
        shell.position.copy(t.position)
        shell.scale.setScalar(t.radius * 2.2)
        if (!ctx.reducedMotion) shell.rotation.y = ctx.elapsed * 0.08
      }
      ;(sky.stars.material as ShaderMaterial).uniforms.uPixelRatio.value =
        ctx.pixelRatio
    },
    // 정리
    dispose: () => disposeObject(scene),
  }
}
