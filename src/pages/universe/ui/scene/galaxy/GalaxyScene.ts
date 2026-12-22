/**
 * 우리 은하 규모 장면입니다: 나선 은하 입자 7만 개, 중심 블랙홀, 페르미 거품, 태양의 공전 궤도,
 * 성운·성단·블랙홀·위성 은하 표지. 우주 대전 중에는 표지 사이로 레이저가 오갑니다.
 */
import {
  AdditiveBlending,
  BufferAttribute,
  Color,
  BufferGeometry,
  Group,
  LineBasicMaterial,
  LineLoop,
  Mesh,
  MeshBasicMaterial,
  PlaneGeometry,
  Points,
  Raycaster,
  Scene,
  ShaderMaterial,
  SphereGeometry,
  Vector3,
} from 'three'
import type { PerspectiveCamera } from 'three'
import {
  GALAXY_OBJECTS,
  GALACTIC_YEAR,
  SUN_GALACTOCENTRIC_LY,
} from '../../../model/galaxy/catalog'
import type { NebulaLook } from '../../../model/galaxy/catalog'
import { makeBlob, makeSpiralGalaxy } from '../../../lib/galaxyModel'
import type { ParticleCloud } from '../../../lib/galaxyModel'
import {
  blackHoleFragment,
  glowVertex,
  pointsVertex,
  shellFragment,
  shellVertex,
  starPointsFragment,
} from '../../../lib/shaders'
import {
  blackHoleSlot,
  disposeObject,
  faceCamera,
  makeGlow,
  makeSelectionShell,
  makeSky,
  raDecToGalacticScene,
} from '../common'
import type { FrameContext, ScaleScene, Target } from '../types'
import { createLaserStorm, laserColor, warPalette } from '../effects/laserStorm'
import { FACTION_BY_ID } from '../../../model/war/catalog'
import type { FactionId } from '../../../model/war/catalog'

// 멀리서도 이름을 붙일 표지
const FAR_LABELS = new Set([
  'sun',
  'sgr-a',
  'lmc',
  'smc',
  'omega-centauri',
  'sgr1806',
  'eta-carinae',
])

/** 장면 1 = 천 광년 */
const KLY = 1000
// 태양의 은하 중심 거리 (장면 단위)
const SUN_R = SUN_GALACTOCENTRIC_LY / KLY

// 입자 구름(위치·색·크기 배열) → 점 물체. 다른 장면(국부 은하군)도 씀
export function cloudPoints(cloud: ParticleCloud, size: number) {
  const geometry = new BufferGeometry()
  geometry.setAttribute('position', new BufferAttribute(cloud.positions, 3))
  geometry.setAttribute('aColor', new BufferAttribute(cloud.colors, 3))
  geometry.setAttribute('aSize', new BufferAttribute(cloud.sizes, 1))
  const points = new Points(
    geometry,
    new ShaderMaterial({
      vertexShader: pointsVertex,
      fragmentShader: starPointsFragment,
      uniforms: {
        uPixelRatio: { value: 1 },
        uSize: { value: size },
        uOpacity: { value: 0.9 },
      },
      transparent: true,
      depthWrite: false,
      blending: AdditiveBlending,
    }),
  )
  // 점 크기를 셰이더가 정하므로 화면 밖 판정으로 잘리지 않게 함
  points.frustumCulled = false
  return points
}

/** 성운 빛깔 (발광은 수소의 붉은빛, 행성상은 산소의 청록빛 등) */
const NEBULA_COLORS: Record<NebulaLook, [number, number, number]> = {
  emission: [1, 0.42, 0.58],
  planetary: [0.42, 0.95, 0.88],
  reflection: [0.5, 0.68, 1],
  dark: [0.42, 0.26, 0.3],
  remnant: [0.62, 0.82, 1],
}

// 우리 은하 장면을 만듦
export function createGalaxyScene(): ScaleScene {
  const scene = new Scene()
  const sky = makeSky({
    radius: 20_000,
    stars: 1500,
    milkyWay: 0,
    seed: 29,
    frame: 'galactic',
  })
  scene.add(sky.group)

  // 은하 원반은 태양과 함께 돔 (은하 1년 2억 3천만 년). 원반에 붙인 것은 모두 함께 돕니다
  const disk = new Group()
  scene.add(disk)
  // 막대 나선 은하 입자 (반지름 5만 2천 광년)
  const milkyWay = cloudPoints(
    makeSpiralGalaxy({
      count: 70_000,
      seed: 3,
      radius: 52,
      barAngle: 0.47,
      spur: true,
    }),
    230,
  )
  disk.add(milkyWay)
  // 같은 모양의 크고 흐린 입자층을 겹쳐 나선팔이 빛나 보이게
  const armGlow = cloudPoints(
    makeSpiralGalaxy({
      count: 9000,
      seed: 8,
      radius: 52,
      barAngle: 0.47,
      spur: true,
    }),
    1500,
  )
  ;(armGlow.material as ShaderMaterial).uniforms.uOpacity.value = 0.09
  disk.add(armGlow)
  // 중심 팽대부의 빛
  const bulgeGlow = makeGlow('#ffd9a8', 26, 0.4)
  disk.add(bulgeGlow)

  // 은하 중심 블랙홀 (궁수자리 A*)
  const hole = new Mesh(
    new PlaneGeometry(1, 1),
    new ShaderMaterial({
      vertexShader: glowVertex,
      fragmentShader: blackHoleFragment,
      uniforms: { uTime: { value: 0 }, uDisk: { value: 0.8 } },
      transparent: true,
      depthWrite: false,
    }),
  )
  hole.scale.setScalar(3)
  hole.renderOrder = 6
  disk.add(hole)
  // 블랙홀 3D 모델이 있으면 그림 대신 보여 줌 (없으면 그림 그대로)
  const holeModel = blackHoleSlot(disk, hole)

  // 페르미 거품: 은하 중심 위아래로 2만 5천 광년
  for (const sign of [1, -1]) {
    const bubble = new Mesh(
      new SphereGeometry(1, 32, 16),
      new ShaderMaterial({
        vertexShader: shellVertex,
        fragmentShader: shellFragment,
        uniforms: {
          uColor: { value: new Color('#7fd0ff') },
          uOpacity: { value: 0.18 },
          uTime: { value: 0 },
        },
        transparent: true,
        depthWrite: false,
        blending: AdditiveBlending,
      }),
    )
    bubble.scale.set(9, 13, 9)
    bubble.position.set(0, sign * 13, 0)
    disk.add(bubble)
  }

  // 태양의 공전 궤도
  const orbit = new LineLoop(
    new BufferGeometry().setFromPoints(
      Array.from(
        { length: 160 },
        (_, i) =>
          new Vector3(
            Math.cos((i / 160) * Math.PI * 2) * SUN_R,
            0,
            Math.sin((i / 160) * Math.PI * 2) * SUN_R,
          ),
      ),
    ),
    new LineBasicMaterial({
      color: '#ffd27a',
      transparent: true,
      opacity: 0.45,
      depthWrite: false,
    }),
  )
  disk.add(orbit)

  // 표지 (id → 묶음)
  const markers = new Map<string, Group>()
  const pickables: Mesh[] = []
  for (const obj of GALAXY_OBJECTS) {
    const group = new Group()
    let pos: Vector3
    // 태양은 은하 중심에서 −X 쪽, 원반면보다 조금 위
    if (obj.id === 'sun') pos = new Vector3(-SUN_R, 0.065, 0)
    else {
      // 태양 기준 은하 좌표 + 태양의 은하 중심 기준 위치
      pos = raDecToGalacticScene(obj.ra!, obj.dec!, obj.distanceLy / KLY).add(
        new Vector3(-SUN_R, 0.065, 0),
      )
    }
    group.position.copy(pos)
    // 종류마다 표지 색 (블랙홀 주황, 성운 분홍, 위성 은하 흰빛, 신성 노랑, 그 밖은 하늘색)
    const color =
      obj.kind === 'sun'
        ? '#ffd27a'
        : obj.kind === 'blackHole'
          ? '#ffb070'
          : obj.kind === 'nebula' || obj.kind === 'remnant'
            ? '#ff8ac8'
            : obj.kind === 'satellite'
              ? '#c8d4ff'
              : obj.kind === 'nova'
                ? '#ffe7a3'
                : '#9fd6ff'
    const glow = makeGlow(color, obj.kind === 'sun' ? 2.2 : 1.6, 1.1)
    group.add(glow)
    // 매 프레임 카메라를 보게 하려고 기억해 둠
    group.userData.glow = glow
    // 위성 은하(마젤란 은하 등)는 작은 입자 구름
    if (obj.kind === 'satellite')
      group.add(
        cloudPoints(
          makeBlob(
            2500,
            obj.id.length * 7,
            obj.id === 'lmc' ? 8 : 5,
            [0.75, 0.82, 1],
          ),
          60,
        ),
      )
    // 성운은 빛깔에 맞는 구름 (크기는 보이도록 키움)
    if (obj.look)
      group.add(
        cloudPoints(
          makeBlob(
            obj.look === 'planetary' ? 260 : 700,
            obj.id.length * 13 + Math.round(obj.distanceLy),
            obj.look === 'planetary' ? 0.55 : 1.3,
            NEBULA_COLORS[obj.look],
            obj.look === 'planetary' ? 0.9 : 0.6,
          ),
          obj.look === 'dark' ? 26 : 34,
        ),
      )
    const pick = new Mesh(
      new SphereGeometry(obj.kind === 'satellite' ? 6 : 1.6, 8, 6),
      new MeshBasicMaterial({ visible: false }),
    )
    pick.userData.id = obj.id
    group.add(pick)
    pickables.push(pick)
    disk.add(group)
    markers.set(obj.id, group)
  }

  const shell = makeSelectionShell()
  scene.add(shell)
  // 우주 대전이 벌어지는 동안 은하를 가로지르는 레이저 (표지 사이, 은하 원반 위)
  const lasers = createLaserStorm(26)
  scene.add(lasers.mesh)
  // 원반의 회전각 (아주 빠르게 재생하면 이 값에 멈춰 둠)
  let heldAngle = 0

  // 대상의 위치와 크기. 원반이 돌므로 getWorldPosition으로 실제 위치를 구함
  const target = (id: string): Target | null => {
    const m = markers.get(id)
    if (!m) return null
    const radius = id === 'lmc' || id === 'smc' ? 8 : id === 'sgr-a' ? 3 : 1.5
    return { position: m.getWorldPosition(new Vector3()), radius }
  }

  return {
    id: 'galaxy',
    scene,
    near: 0.05,
    far: 60_000,
    overview: () => ({
      target: new Vector3(0, 0, 0),
      distance: 140,
      elevation: 1.1,
    }),
    target,
    labelAnchor: (id: string, camera: PerspectiveCamera) => {
      const t = target(id)
      if (!t) return null
      // 멀리서는 태양 근처 천체 이름이 겹치므로 큰 것만
      const d = camera.position.distanceTo(t.position)
      return d < 45 || (FAR_LABELS.has(id) && d < 600) ? t : null
    },
    pick(raycaster: Raycaster) {
      const hit = raycaster.intersectObjects(pickables, false)[0]
      return (hit?.object.userData.id as string | undefined) ?? null
    },
    // 한 프레임
    update(ctx: FrameContext) {
      // 1억 년/초보다 빠르면 깜빡이지 않게 회전을 멈춤
      if (ctx.world.speedIndex < 10)
        heldAngle =
          (((ctx.world.year - 2026) / GALACTIC_YEAR) * Math.PI * 2) %
          (Math.PI * 2)
      disk.rotation.y = heldAngle
      ;(milkyWay.material as ShaderMaterial).uniforms.uPixelRatio.value =
        ctx.pixelRatio
      ;(armGlow.material as ShaderMaterial).uniforms.uPixelRatio.value =
        ctx.pixelRatio
      faceCamera(bulgeGlow, ctx.camera)
      faceCamera(hole, ctx.camera)
      ;(hole.material as ShaderMaterial).uniforms.uTime.value = ctx.elapsed
      holeModel(true, 3, ctx.elapsed)
      // 표지 빛은 카메라를 보게, 입자 구름은 화면 배율을 맞춤
      for (const group of markers.values()) {
        const glow = group.userData.glow as Mesh
        faceCamera(glow, ctx.camera)
        for (const child of group.children)
          if (child instanceof Points)
            (child.material as ShaderMaterial).uniforms.uPixelRatio.value =
              ctx.pixelRatio
      }
      // 선택 표시
      const t = ctx.selected ? target(ctx.selected) : null
      shell.visible = Boolean(t)
      if (t) {
        shell.position.copy(t.position)
        shell.scale.setScalar(t.radius * 1.8)
        if (!ctx.reducedMotion) shell.rotation.y = ctx.elapsed * 0.08
      }
      ;(sky.stars.material as ShaderMaterial).uniforms.uPixelRatio.value =
        ctx.pixelRatio
      // 레이저가 오갈 표지 위치들
      const points = [...markers.values()].map((m) =>
        m.getWorldPosition(new Vector3()),
      )
      // 싸우는 세력의 레이저 색 (악시스는 붉은색, 얼라이언스는 푸른색 등)
      const palette = warPalette(
        ctx.world.wars,
        (id) => FACTION_BY_ID[id as FactionId].lasers,
      )
      // 레이저: 대전 중이고 '동작 줄이기'가 아닐 때만, 서로 다른 두 표지 사이로
      lasers.update(
        ctx.elapsed,
        !ctx.reducedMotion &&
          points.length > 1 &&
          ctx.world.wars.some((w) => w.status === 'raging'),
        0.26,
        () => {
          const i = Math.floor(Math.random() * points.length)
          // i가 아닌 다른 표지를 고르는 식 (i 다음부터 나머지 중 하나)
          const j =
            (i + 1 + Math.floor(Math.random() * (points.length - 1))) %
            points.length
          return {
            from: points[i].clone(),
            to: points[j].clone(),
            color: palette.length
              ? palette[Math.floor(Math.random() * palette.length)]
              : laserColor(),
            // 45%는 짧은 토막(볼트), 나머지는 끝까지 그어지는 줄기(빔)
            tail: Math.random() < 0.45 ? 0.25 : 1,
          }
        },
      )
    },
    dispose: () => disposeObject(scene),
  }
}
