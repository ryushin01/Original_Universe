/**
 * 국부 은하군 규모 장면입니다: 우리 은하와 안드로메다의 충돌(제한된 N체, model/local/collision.ts)과
 * 이웃 은하들. 충돌은 매 프레임 조금씩 계산해 시뮬레이션 날짜까지 따라잡습니다.
 */
import {
  AdditiveBlending,
  BufferAttribute,
  BufferGeometry,
  Group,
  Mesh,
  MeshBasicMaterial,
  Points,
  Raycaster,
  Scene,
  ShaderMaterial,
  SphereGeometry,
  Vector3,
} from 'three'
import type { PerspectiveCamera } from 'three'
import { createLaserStorm, laserColor, warPalette } from '../effects/laserStorm'
import { FACTION_BY_ID } from '../../../model/war/catalog'
import type { FactionId } from '../../../model/war/catalog'
import { LOCAL_GALAXIES } from '../../../model/local/catalog'
import {
  advanceCollision,
  CATALOG_EPOCH_YEAR,
  createCollision,
  separation,
} from '../../../model/local/collision'
import type { Collision } from '../../../model/local/collision'
import { makeBlob, makeSpiralGalaxy } from '../../../lib/galaxyModel'
import { pointsVertex, starPointsFragment } from '../../../lib/shaders'
import { cloudPoints } from '../galaxy/GalaxyScene'
import {
  disposeObject,
  faceCamera,
  makeGlow,
  makeSelectionShell,
  makeSky,
  raDecToGalacticScene,
} from '../common'
import type { FrameContext, ScaleScene, Target } from '../types'

/** 장면 1 = 1만 광년 */
const UNIT_LY = 10_000
// 충돌 모형의 은하마다 별 수
const PER_GALAXY = 7000
/** 국부 은하군 밖 이웃 은하(1천만~5천만 광년): 멀리서도 보이도록 표지 빛과 고르기 구를 크게 */
const OUTSIDE_GLOW = 70
const OUTSIDE_PICK = 40
/** 멀리서도 이름을 보이는 이웃 은하 (나머지는 가까이 가야 보여 이름표가 겹치지 않게) */
const FAR_LABELS = new Set(['centaurus-a', 'm87'])

// 국부 은하군 장면을 만듦
export function createLocalScene(): ScaleScene {
  const scene = new Scene()
  const sky = makeSky({
    radius: 30_000,
    stars: 1800,
    milkyWay: 0,
    seed: 41,
    frame: 'galactic',
  })
  scene.add(sky.group)

  // 안드로메다의 위치 (천 광년 단위, 충돌 모형의 시작 위치)
  const andromeda = LOCAL_GALAXIES.find((g) => g.id === 'andromeda')!
  const andromedaKly = raDecToGalacticScene(
    andromeda.ra,
    andromeda.dec,
    andromeda.distanceLy / 1000,
  )

  // 우리 은하·안드로메다: 충돌 모형의 별 (천 광년 단위라 장면에서는 0.1배)
  let collision: Collision | null = null
  const colors = new Float32Array(PER_GALAXY * 2 * 3)
  const sizes = new Float32Array(PER_GALAXY * 2)
  // 별마다 색과 크기: 우리 은하는 푸르게, 안드로메다는 따뜻하게.
  // 큰 소수를 곱한 나머지로 난수 없이 고르게 흩어진 값을 만듦
  for (let i = 0; i < PER_GALAXY * 2; i++) {
    const warm = i >= PER_GALAXY
    const b = 0.45 + ((i * 2654435761) % 1000) / 1800
    colors.set(
      warm ? [1 * b, 0.84 * b, 0.62 * b] : [0.7 * b, 0.82 * b, 1 * b],
      i * 3,
    )
    sizes[i] = 0.7 + (((i * 40503) % 997) / 997) ** 4 * 2.4
  }
  const pairGeometry = new BufferGeometry()
  pairGeometry.setAttribute(
    'position',
    new BufferAttribute(new Float32Array(PER_GALAXY * 2 * 3), 3),
  )
  pairGeometry.setAttribute('aColor', new BufferAttribute(colors, 3))
  pairGeometry.setAttribute('aSize', new BufferAttribute(sizes, 1))
  // 두 은하의 별 (위치는 매 프레임 충돌 계산 결과로 채움)
  const pair = new Points(
    pairGeometry,
    new ShaderMaterial({
      vertexShader: pointsVertex,
      fragmentShader: starPointsFragment,
      uniforms: {
        uPixelRatio: { value: 1 },
        uSize: { value: 420 },
        uOpacity: { value: 0.95 },
      },
      transparent: true,
      depthWrite: false,
      blending: AdditiveBlending,
    }),
  )
  pair.scale.setScalar(1000 / UNIT_LY)
  pair.frustumCulled = false
  scene.add(pair)
  // 태양 표지와 두 은하의 중심 빛
  const sunMarker = makeGlow('#ffd27a', 1.4, 1.4)
  scene.add(sunMarker)
  const cores = [makeGlow('#c8d6ff', 9, 0.7), makeGlow('#ffd8a8', 11, 0.7)]
  scene.add(...cores)

  // 나머지 은하
  const markers = new Map<string, Group>()
  const pickables: Mesh[] = []
  LOCAL_GALAXIES.forEach((g, index) => {
    const group = new Group()
    // 충돌 모형이 그리는 두 은하를 뺀 나머지: 모양에 맞는 입자 구름
    if (g.id !== 'milky-way' && g.id !== 'andromeda') {
      group.position.copy(
        raDecToGalacticScene(g.ra, g.dec, g.distanceLy / UNIT_LY),
      )
      const r = Math.max(g.diameterLy / UNIT_LY / 2, 0.25)
      // 나선 은하는 나선, 나머지(타원·왜소·불규칙)는 덩어리
      const cloud =
        g.type === 'spiral'
          ? makeSpiralGalaxy({
              count: 4000,
              seed: index + 5,
              radius: r,
              palette: 'cool',
            })
          : makeBlob(
              g.type === 'dwarf' ? 500 : 1800,
              index * 13 + 3,
              r,
              g.type === 'elliptical' ? [1, 0.86, 0.66] : [0.78, 0.86, 1],
              g.type === 'irregular' ? 0.7 : 1,
            )
      const points = cloudPoints(cloud, 420)
      const halo = makeGlow(
        g.type === 'elliptical' ? '#ffd8a8' : '#c8d6ff',
        g.outside ? OUTSIDE_GLOW : Math.max(r * 3, 2.4),
        0.55,
      )
      group.add(halo)
      group.userData.glow = halo
      // 나선 은하는 비스듬히 기울여 원반이 보이게
      if (g.type === 'spiral') points.rotation.set(0.9, 0.3, 0.2)
      group.add(points)
    }
    // 고르기용 구 (두 은하도 표지 묶음은 있어 고를 수 있음)
    const pick = new Mesh(
      new SphereGeometry(
        g.outside ? OUTSIDE_PICK : Math.max(g.diameterLy / UNIT_LY / 2, 1.5),
        8,
        6,
      ),
      new MeshBasicMaterial({ visible: false }),
    )
    pick.userData.id = g.id
    group.add(pick)
    pickables.push(pick)
    scene.add(group)
    markers.set(g.id, group)
  })

  const shell = makeSelectionShell()
  scene.add(shell)
  // 우주 대전이 벌어지는 동안 은하 사이를 질러가는 레이저
  const lasers = createLaserStorm(26)
  scene.add(lasers.mesh)
  // 정보 카드에 충돌 상태를 마지막으로 알린 시각
  let lastInfo = -1

  // 두 은하의 중심 (충돌 계산 전이면 처음 자리)
  const centerOf = (i: 0 | 1) =>
    collision
      ? new Vector3(...collision.galaxies[i].pos).multiplyScalar(1000 / UNIT_LY)
      : i === 0
        ? new Vector3()
        : andromedaKly.clone().multiplyScalar(1000 / UNIT_LY)

  // 대상의 위치와 크기
  const target = (id: string): Target | null => {
    if (id === 'milky-way') return { position: centerOf(0), radius: 6 }
    if (id === 'andromeda') return { position: centerOf(1), radius: 8 }
    const m = markers.get(id)
    const g = LOCAL_GALAXIES.find((x) => x.id === id)
    if (!m || !g) return null
    return {
      position: m.position.clone(),
      radius: Math.max(g.diameterLy / UNIT_LY / 2, 1.2),
    }
  }

  return {
    id: 'local',
    scene,
    near: 0.1,
    far: 80_000,
    overview: () => ({
      target: andromedaKly.clone().multiplyScalar(0.5 * (1000 / UNIT_LY)),
      distance: 330,
      elevation: 0.55,
    }),
    target,
    labelAnchor: (id: string, camera: PerspectiveCamera) => {
      const t = target(id)
      if (!t) return null
      const d = camera.position.distanceTo(t.position)
      return d < 1600 || (FAR_LABELS.has(id) && d < 7000) ? t : null
    },
    pick(raycaster: Raycaster) {
      const hit = raycaster.intersectObjects(pickables, false)[0]
      return (hit?.object.userData.id as string | undefined) ?? null
    },
    // 한 프레임
    update(ctx: FrameContext) {
      const year = ctx.world.year
      // 목록 시각에서 시작해 아래 advanceCollision이 프레임마다 나눠 따라잡음
      // (처음 연 시각에 따라 결과가 달라지지 않도록). 과거로 크게 돌아가면 처음부터 다시
      if (!collision || year < collision.year - 1e6) {
        collision = createCollision({
          year: CATALOG_EPOCH_YEAR,
          andromeda: [andromedaKly.x, andromedaKly.y, andromedaKly.z],
          perGalaxy: PER_GALAXY,
          seed: 7,
        })
      }
      // 한 프레임에 최대 60걸음
      const caughtUp = advanceCollision(collision, year, 60)
      const attr = pairGeometry.attributes.position as BufferAttribute
      // 계산된 별 위치를 GPU 버퍼에 통째로 복사
      ;(attr.array as Float32Array).set(collision.pos)
      attr.needsUpdate = true
      // 태양 표지는 태양으로 정한 별을 따라감
      const s = collision.sunIndex
      sunMarker.position
        .set(
          collision.pos[s * 3],
          collision.pos[s * 3 + 1],
          collision.pos[s * 3 + 2],
        )
        .multiplyScalar(1000 / UNIT_LY)
      faceCamera(sunMarker, ctx.camera)
      cores.forEach((core, i) => {
        core.position.copy(centerOf(i as 0 | 1))
        faceCamera(core, ctx.camera)
      })
      // 두 은하의 표지(고르기용)도 중심을 따라감
      markers.get('milky-way')!.position.copy(centerOf(0))
      markers.get('andromeda')!.position.copy(centerOf(1))
      // 정보 카드는 메인 스레드에 있으므로 엔진을 거쳐 알림 (0.4초에 한 번)
      if (ctx.elapsed - lastInfo > 0.4) {
        lastInfo = ctx.elapsed
        ctx.reportCollision({
          separationLy: separation(collision) * 1000,
          merged: collision.merged,
          catchingUp: !caughtUp,
        })
      }
      ;(pair.material as ShaderMaterial).uniforms.uPixelRatio.value =
        ctx.pixelRatio
      // 은하 빛은 카메라를 보게, 입자 구름은 화면 배율을 맞춤
      for (const group of markers.values()) {
        const halo = group.userData.glow as typeof sunMarker | undefined
        if (halo) faceCamera(halo, ctx.camera)
      }
      for (const group of markers.values())
        for (const child of group.children)
          if (child instanceof Points)
            (child.material as ShaderMaterial).uniforms.uPixelRatio.value =
              ctx.pixelRatio
      // 선택 표시
      const t = ctx.selected ? target(ctx.selected) : null
      shell.visible = Boolean(t)
      if (t) {
        shell.position.copy(t.position)
        shell.scale.setScalar(t.radius * 1.6)
        if (!ctx.reducedMotion) shell.rotation.y = ctx.elapsed * 0.06
      }
      ;(sky.stars.material as ShaderMaterial).uniforms.uPixelRatio.value =
        ctx.pixelRatio
      // 레이저가 오갈 은하 위치들
      const points = [
        centerOf(0),
        centerOf(1),
        ...[...markers.values()].map((m) => m.position),
      ]
      // 싸우는 세력의 레이저 색 (악시스는 붉은색, 얼라이언스는 푸른색 등)
      const palette = warPalette(
        ctx.world.wars,
        (id) => FACTION_BY_ID[id as FactionId].lasers,
      )
      lasers.update(
        ctx.elapsed,
        !ctx.reducedMotion && ctx.world.wars.some((w) => w.status === 'raging'),
        0.5,
        () => {
          const i = Math.floor(Math.random() * points.length)
          // i가 아닌 다른 은하를 고르는 식
          const j =
            (i + 1 + Math.floor(Math.random() * (points.length - 1))) %
            points.length
          return {
            from: points[i].clone(),
            to: points[j].clone(),
            color: palette.length
              ? palette[Math.floor(Math.random() * palette.length)]
              : laserColor(),
            tail: Math.random() < 0.45 ? 0.25 : 1,
          }
        },
      )
    },
    dispose: () => disposeObject(scene),
  }
}
