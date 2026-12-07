/**
 * 우주 대전 3D 층입니다. 두 세력의 함대를 싸움터 양쪽에 대형으로 세우고, 광선·탄과 폭발, 도착 연출
 * (워프 진입, 차원 균열, 시간의 틈, 벌레떼, 고대 요새의 깨어남), 행성 파괴포 발사를 그립니다.
 * 남은 전력(world/war.ts의 warStrength)만큼 함선이 남고, 줄어든 만큼 폭발하며 사라집니다.
 * 함대 옆에는 대형 병기가 떠서 깨어나 차례마다 쏘고, 함대 뒤 위쪽에는 가세한 신적 존재가
 * 거대한 몸으로 서서 신의 일격을 내리치며, 두 존재는 결투해 진 쪽이 쓰러집니다.
 *
 * 구조: 전쟁 하나마다 Visual(물체 묶음)을 만들고, 매 프레임 updateVisual이 함대·광선·병기·존재·탄을 차례로 고칩니다.
 * 같은 모양의 함선은 InstancedMesh 하나로 모아 그려 그리기 호출을 줄입니다.
 */
import {
  AdditiveBlending,
  BufferAttribute,
  BufferGeometry,
  Color,
  CylinderGeometry,
  Group,
  InstancedMesh,
  Line,
  LineBasicMaterial,
  LineSegments,
  Matrix4,
  Mesh,
  MeshBasicMaterial,
  Quaternion,
  SphereGeometry,
  TorusGeometry,
  Vector3,
} from 'three'
import type { ShaderMaterial } from 'three'
import { clamp, seededRandom } from '@/shared/lib'
import type { BodyId } from '../../../../model/solar/bodies'
import {
  FACTION_BY_ID,
  MEGAWEAPONS,
  SMALL_CLASSES,
  WEAPONS,
  fleetOf,
} from '../../../../model/war/catalog'
import type {
  Faction,
  MegaweaponId,
  MegaweaponShot,
  ShipClassId,
  SpecialId,
} from '../../../../model/war/catalog'
import { BEING_BY_ID } from '../../../../model/mythic/catalog'
import type { Being } from '../../../../model/mythic/catalog'
import {
  WAR_AFTERGLOW_YEARS,
  fallenBeings,
  warStrength,
} from '../../../../model/world/war'
import type { War, WorldState } from '../../../../model/world/types'
import { warIdOf, warSceneId } from '../../../../model/objects'
import { faceCamera, makeGlow, setLine } from '../../common'
import type { FrameContext, Target } from '../../types'
import {
  makeBodyMaterial,
  makeWireMaterial,
  setBodyUniforms,
} from '../beings/hologram'
import { SITE_SCALE, siteCenter } from '../sites'
import type { SiteAnchors } from '../sites'
import type { Body3D } from '../beings/body'
import { SHIP_SIZE, lookKey, lookOf, shipGeometry } from './ships'
import { megaweaponShape } from './megaweapons'
import type { MegaweaponShape } from './megaweapons'
import { createLaserStorm } from '../../effects/laserStorm'
import type { LaserStorm } from '../../effects/laserStorm'

/** 함급마다 화면에 그리는 최대 척 수 (함대가 커도 이만큼만) */
const VISIBLE_MAX: Record<ShipClassId, number> = {
  fighter: 24,
  interceptor: 20,
  corsair: 16,
  swarmer: 40,
  drone: 24,
  mech: 12,
  frigate: 8,
  destroyer: 6,
  cruiser: 6,
  bioship: 4,
  battleship: 4,
  carrier: 2,
  dreadnought: 1,
  station: 1,
  fortress: 1,
}

/** 함대 대형의 줄 (앞 +z가 적 쪽): 작은 함선은 앞에, 큰 함선은 뒤에 */
const ROW: Record<ShipClassId, number> = {
  fighter: 0.55,
  interceptor: 0.55,
  corsair: 0.5,
  swarmer: 0.65,
  drone: 0.5,
  mech: 0.4,
  frigate: -0.05,
  destroyer: -0.15,
  cruiser: -0.3,
  bioship: -0.75,
  battleship: -0.7,
  carrier: -0.95,
  dreadnought: -1.05,
  station: -1.25,
  fortress: -1.3,
}

/** 두 함대 사이의 반거리 (싸움터 배율을 곱함) */
const HALF_GAP = 1.9
/** 동시에 그리는 광선·탄 수 */
const BEAMS = 28
// 폭발, 행성 파괴포, 도착 연출이 이어지는 시간 (초)
const BOOM_SECONDS = 0.9
const KILLER_SECONDS = 2.6
const ARRIVAL_SECONDS = 1.4
/** 대형 병기·신적 존재의 크기 (싸움터 배율을 곱함) */
const MEGA_SIZE = 0.95
const CHAMPION_SIZE = 0.85
/** 신적 존재가 한 줄에 서는 수 (넘으면 위로 줄을 더함) */
const CHAMPION_ROW = 5
/** 대형 병기가 깨어나며 펼쳐지는 시간 (초) */
const AWAKEN_SECONDS = 3

/**
 * 신적 존재의 3D 몸 묶음 (존재 층과 같은 묶음을 따로 받음).
 * ??= 는 "비어 있을 때만 넣기"라 import를 한 번만 시작합니다
 */
let bodiesModule: Promise<typeof import('../beings/bodies')> | null = null
const loadBodies = () => (bodiesModule ??= import('../beings/bodies'))

/** 천천히 도는 꼴 (도는 축은 꼴의 위 +Y 또는 앞 +Z) */
const SPIN: Partial<Record<string, { axis: Vector3; speed: number }>> = {
  ring: { axis: new Vector3(0, 0, 1), speed: 0.25 },
  mirrors: { axis: new Vector3(0, 0, 1), speed: 0.05 },
  spire: { axis: new Vector3(0, 1, 0), speed: 0.3 },
  hourglass: { axis: new Vector3(0, 1, 0), speed: 0.35 },
  prism: { axis: new Vector3(0, 1, 0), speed: 0.15 },
}

// 함선 한 척의 자리
interface Slot {
  cls: ShipClassId
  /** 함대 안 자리: x 옆, y 위, z 앞(적 쪽) */
  home: Vector3
  // 흔들림 위상, 작은 함선인지, 모양 열쇠, 그 모양 InstancedMesh 안의 번호, 살아 있는지
  phase: number
  small: boolean
  key: string
  index: number
  alive: boolean
  /** 이번 프레임의 장면 위치 */
  pos: Vector3
}

// 한 편의 함대
interface Fleet {
  faction: Faction
  /** a는 +1, b는 −1 (싸움터 축의 어느 쪽인지) */
  sign: 1 | -1
  /** 이번 프레임의 함대 가운데와 축 (옆 x, 앞 z), 방향 */
  origin: Vector3
  forward: Vector3
  side: Vector3
  turn: Quaternion
  slots: Slot[]
  // 모양 열쇠 → 몸·선 InstancedMesh (모양을 받으면 채움)
  meshes: Map<string, { body: InstancedMesh; wire: InstancedMesh }>
  // 세력 색의 홀로그램 재질 (몸과 선), 도착 문, 지금 불투명도
  bodyMaterial: ShaderMaterial
  wireMaterial: ShaderMaterial
  portal: Group | null
  opacity: number
}

// 광선 하나 (쏜 함선, 맞는 함선, 쏜 편, 시작, 수명, 색)
interface Beam {
  from: Slot | null
  to: Slot | null
  side: 0 | 1
  start: number
  life: number
  color: string
}

// 폭발 하나
interface Boom {
  mesh: Mesh
  start: number
  size: number
}

/** 대형 병기 */
interface Mega {
  id: MegaweaponId
  side: 0 | 1
  root: Group
  core: Mesh
  shape: MegaweaponShape
  /** 이미 그린 발사 수 */
  fired: number
}

/** 가세한 신적 존재 */
interface Champion {
  being: Being
  side: 0 | 1
  /** 그 편에서 내세운 순번 (결투 짝·자리) */
  index: number
  // 묶음, 빛무리, 3D 몸(받기 전에는 null), 몸이 나타난 정도, 불투명도, 쓰러졌는지
  root: Group
  aura: Mesh
  body: Body3D | null
  bodyMix: number
  opacity: number
  fell: boolean
  /** 이미 그린 일격 수 */
  struck: number
  // 바라보는 방향
  facing: Vector3
}

/** 대형 병기·신의 일격이 날아가는 모습 (끝나면 치움) */
interface Shot {
  kind: MegaweaponShot | 'divine'
  start: number
  life: number
  from: Vector3
  to: Vector3
  color: string
  size: number
  meshes: Mesh[]
  /** 무리 탄의 옆 흔들림 */
  offsets: Vector3[]
  // 맞았는지 (폭발을 한 번만 일으키려고)
  hit: boolean
}

// 전쟁 하나를 그리는 물체 묶음
interface Visual {
  id: number
  root: Group
  fleets: [Fleet, Fleet]
  beams: Beam[]
  // 함대 사이 광선들 (선분 하나에 광선 하나)
  lines: LineSegments
  /** 전장 밖으로 길게 뻗는 장거리 레이저 (붉은색이 많음) */
  lances: LaserStorm
  booms: Boom[]
  // 고르기용 구, 싸움터 가운데, 크기
  pick: Mesh
  center: Vector3
  radius: number
  /** 처음 그린 시각 (장면 시간, 도착 연출) */
  appear: number | null
  // 행성 파괴포: 쏜 시각, 표적 위치, 광선, 섬광
  killer: {
    firedAt: number | null
    target: Vector3 | null
    beam: Mesh
    flash: Mesh
  }
  megas: Mega[]
  champions: Champion[]
  /** 신들의 결투 전 짝지은 두 존재 사이의 번개 (짝마다 하나) */
  arcs: Line[]
  /** 결투 장면을 그린 진 존재들 */
  dueled: Set<string>
  shots: Shot[]
  // 정리했는지 (늦게 도착한 모양·몸을 붙이지 않으려고)
  disposed: boolean
}

// 태양계 장면이 쓰는 인터페이스
export interface WarLayer {
  group: Group
  pickables: Mesh[]
  update(ctx: FrameContext, anchors: SiteAnchors): void
  target(sceneId: string): Target | null
  /** 하늘을 밝히는 섬광 세기 (행성 파괴포, 0~1) */
  flash(): number
  dispose(): void
}

// 계산에 다시 쓰는 임시 값들 (매 프레임 새로 만들지 않으려고)
const m4 = new Matrix4()
const q4 = new Quaternion()
const s3 = new Vector3()
const basis = new Matrix4()
const up = new Vector3(0, 1, 0)
const camUp = new Vector3()
const camRight = new Vector3()
const toCamera = new Vector3()
const tmpDir = new Vector3()
const zero = new Vector3()
const look = new Matrix4()
const turn = new Quaternion()

/** 함대 대형을 짬 (시드가 같으면 같은 자리) */
function makeSlots(faction: Faction, war: War): Slot[] {
  const random = seededRandom(war.seed + (faction.id === war.a ? 1 : 2))
  const slots: Slot[] = []
  const keyCount = new Map<string, number>()
  for (const { cls, count } of fleetOf(faction, war.size)) {
    // 함급마다 보일 척 수
    const shown = Math.min(VISIBLE_MAX[cls.id], count)
    const small = SMALL_CLASSES.includes(cls.id)
    const key = lookKey(lookOf(faction.id, cls.id))
    for (let i = 0; i < shown; i++) {
      const spread = small ? 1.3 : 0.32 + shown * 0.12
      // 작은 함선은 넓게 흩어지고, 큰 함선은 옆으로 나란히 섬
      const home = small
        ? new Vector3(
            (random() - 0.5) * 2 * spread,
            (random() - 0.5) * 0.9,
            ROW[cls.id] + (random() - 0.5) * 0.5,
          )
        : new Vector3(
            (i - (shown - 1) / 2) * (SHIP_SIZE[cls.id] * 2.4 + 0.12),
            (random() - 0.5) * 0.25,
            ROW[cls.id] + (random() - 0.5) * 0.1,
          )
      // 같은 모양끼리 InstancedMesh 안의 번호를 차례로
      const index = keyCount.get(key) ?? 0
      keyCount.set(key, index + 1)
      slots.push({
        cls: cls.id,
        home,
        phase: random() * Math.PI * 2,
        small,
        key,
        index,
        alive: true,
        pos: new Vector3(),
      })
    }
  }
  return slots
}

/** 균열·시간의 틈 같은 도착 문 (그 밖의 도착 방식은 없음) */
function makePortal(faction: Faction): Group | null {
  if (faction.arrival !== 'rift' && faction.arrival !== 'time') return null
  const portal = new Group()
  // 세력 색의 빛나는 재질
  const material = () =>
    new MeshBasicMaterial({
      color: faction.color,
      transparent: true,
      opacity: 0.85,
      depthWrite: false,
      blending: AdditiveBlending,
    })
  // 차원 균열: 고리 하나와 빛
  if (faction.arrival === 'rift') {
    const glow = makeGlow(faction.color, 1.7, 0.9)
    // 매 프레임 카메라를 보게 할 빛이라는 표시
    glow.userData.glow = true
    portal.add(new Mesh(new TorusGeometry(0.95, 0.05, 8, 48), material()), glow)
    // 시간의 틈: 서로 반대로 도는 두 고리와 빛
  } else {
    const outer = new Mesh(new TorusGeometry(0.9, 0.025, 6, 60), material())
    const inner = new Mesh(new TorusGeometry(0.62, 0.02, 6, 48), material())
    outer.name = 'outer'
    inner.name = 'inner'
    const glow = makeGlow(faction.color, 1.4, 0.7)
    glow.userData.glow = true
    portal.add(outer, inner, glow)
  }
  return portal
}

// 한 편의 함대를 만듦
function makeFleet(faction: Faction, war: War, sign: 1 | -1): Fleet {
  return {
    faction,
    sign,
    origin: new Vector3(),
    forward: new Vector3(),
    side: new Vector3(),
    turn: new Quaternion(),
    slots: makeSlots(faction, war),
    meshes: new Map(),
    bodyMaterial: makeBodyMaterial(faction.color),
    wireMaterial: makeWireMaterial(faction.color),
    portal: makePortal(faction),
    opacity: 0,
  }
}

// 전쟁 하나의 물체 묶음을 만듦
function makeVisual(war: War, group: Group, pickables: Mesh[]): Visual {
  const root = new Group()
  const fleets: [Fleet, Fleet] = [
    makeFleet(FACTION_BY_ID[war.a], war, 1),
    makeFleet(FACTION_BY_ID[war.b], war, -1),
  ]
  for (const fleet of fleets) if (fleet.portal) root.add(fleet.portal)
  // 광선·탄: 선분마다 색 (가산 혼합이라 어두우면 흐려짐)
  const geometry = new BufferGeometry()
  geometry.setAttribute(
    'position',
    new BufferAttribute(new Float32Array(BEAMS * 6), 3),
  )
  geometry.setAttribute(
    'color',
    new BufferAttribute(new Float32Array(BEAMS * 6), 3),
  )
  const lines = new LineSegments(
    geometry,
    new LineBasicMaterial({
      vertexColors: true,
      transparent: true,
      depthWrite: false,
      blending: AdditiveBlending,
    }),
  )
  lines.frustumCulled = false
  const pick = new Mesh(
    new SphereGeometry(1, 12, 8),
    new MeshBasicMaterial({ visible: false }),
  )
  // 고르면 `war:<번호>`
  pick.userData.id = warSceneId(war.id)
  // 행성 파괴포 광선과 섬광
  const killerBeam = new Mesh(
    new CylinderGeometry(1, 1, 1, 10, 1, true),
    new MeshBasicMaterial({
      color: WEAPONS.particle.color,
      transparent: true,
      opacity: 0,
      depthWrite: false,
      blending: AdditiveBlending,
    }),
  )
  killerBeam.visible = false
  const killerFlash = makeGlow('#fff2c9', 1, 2.2)
  killerFlash.visible = false
  // 결투 짝의 번개
  const pairs = Math.min(war.aBeings.length, war.bBeings.length)
  const arcs = Array.from({ length: pairs }, () => {
    const arc = new Line(
      new BufferGeometry(),
      new LineBasicMaterial({
        color: '#f2f6ff',
        transparent: true,
        opacity: 0,
        blending: AdditiveBlending,
        depthWrite: false,
      }),
    )
    arc.frustumCulled = false
    return arc
  })
  root.add(lines, pick, killerBeam, killerFlash, ...arcs)
  group.add(root)
  pickables.push(pick)
  const visual: Visual = {
    id: war.id,
    root,
    fleets,
    beams: Array.from({ length: BEAMS }, (_, k) => ({
      from: null,
      to: null,
      // 광선은 두 편이 번갈아 쏨
      side: (k % 2) as 0 | 1,
      start: -1,
      life: 0,
      color: '#ffffff',
    })),
    lines,
    lances: createLaserStorm(10),
    booms: [],
    pick,
    center: new Vector3(),
    radius: 3,
    appear: null,
    killer: {
      firedAt: null,
      target: null,
      beam: killerBeam,
      flash: killerFlash,
    },
    megas: [],
    champions: [],
    arcs,
    dueled: new Set(),
    shots: [],
    disposed: false,
  }
  root.add(visual.lances.mesh)
  // 대형 병기: 꼴은 여러 전쟁이 함께 쓰고, 재질은 그 세력 함대의 홀로그램 재질
  const sides = [
    { weapon: war.aWeapon, beings: war.aBeings },
    { weapon: war.bWeapon, beings: war.bBeings },
  ]
  sides.forEach(({ weapon, beings }, k) => {
    const side = k as 0 | 1
    const fleet = fleets[side]
    if (weapon && MEGAWEAPONS[weapon]) {
      const shape = megaweaponShape(MEGAWEAPONS[weapon].form)
      const megaRoot = new Group()
      const body = new Mesh(shape.geometry, fleet.bodyMaterial)
      const wire = new Mesh(shape.geometry, fleet.wireMaterial)
      for (const mesh of [body, wire]) {
        // 함께 쓰는 꼴이라 이 전쟁을 정리할 때 지우지 않음 (disposeVisual이 봄)
        mesh.userData.sharedGeometry = true
        mesh.frustumCulled = false
      }
      // 빛나는 핵 (세력의 첫 레이저 색)
      const core = makeGlow(
        fleet.faction.lasers[0] ?? fleet.faction.color,
        1,
        1,
      )
      core.position.copy(shape.core)
      megaRoot.add(body, wire, core)
      megaRoot.visible = false
      root.add(megaRoot)
      visual.megas.push({
        id: weapon,
        side,
        root: megaRoot,
        core,
        shape,
        fired: 0,
      })
    }
    // 가세한 신적 존재
    beings.forEach((being, index) => {
      const info = BEING_BY_ID[being]
      if (!info) return
      const championRoot = new Group()
      const aura = makeGlow(info.color, 1, 0)
      championRoot.add(aura)
      championRoot.visible = false
      root.add(championRoot)
      const champion: Champion = {
        being: info,
        side,
        index,
        root: championRoot,
        aura,
        body: null,
        bodyMix: 0,
        opacity: 0,
        fell: false,
        struck: 0,
        facing: new Vector3(0, 0, 1),
      }
      visual.champions.push(champion)
      // 3D 몸은 따로 받아 오면 붙임 (그동안은 빛무리만). 그사이 전쟁이 끝나 정리됐으면 버림
      loadBodies()
        .then((m) => m.createBody(info))
        .then((b) => {
          if (!b) return
          if (visual.disposed) {
            b.dispose()
            return
          }
          champion.body = b
          championRoot.add(b.object)
        })
        .catch(() => {})
    })
  })
  // 함선 모양은 따로 받아 오면 붙임 (같은 모양은 여러 전쟁이 함께 씀)
  for (const fleet of fleets) {
    // 모양마다 몇 척인지 세어 InstancedMesh 크기로
    const counts = new Map<string, number>()
    for (const slot of fleet.slots)
      counts.set(slot.key, (counts.get(slot.key) ?? 0) + 1)
    for (const [key, count] of counts) {
      const sample = fleet.slots.find((s) => s.key === key)!
      shipGeometry(lookOf(fleet.faction.id, sample.cls))
        .then((geometry) => {
          if (visual.disposed) return
          const body = new InstancedMesh(geometry, fleet.bodyMaterial, count)
          const wire = new InstancedMesh(geometry, fleet.wireMaterial, count)
          for (const mesh of [body, wire]) {
            mesh.frustumCulled = false
            mesh.userData.sharedGeometry = true
            // 처음에는 크기 0으로 숨겨 둠 (다음 프레임에 자리를 잡음)
            m4.makeScale(0, 0, 0)
            for (let i = 0; i < count; i++) mesh.setMatrixAt(i, m4)
          }
          fleet.meshes.set(key, { body, wire })
          root.add(body, wire)
        })
        .catch(() => {})
    }
  }
  return visual
}

// 전쟁 하나의 물체를 모두 정리
function disposeVisual(v: Visual, pickables: Mesh[]) {
  v.disposed = true
  // 신적 존재의 몸은 모델 틀을 함께 쓰므로 몸이 스스로 정리함
  for (const c of v.champions)
    if (c.body) {
      c.root.remove(c.body.object)
      c.body.dispose()
      c.body = null
    }
  v.root.removeFromParent()
  const i = pickables.indexOf(v.pick)
  if (i >= 0) pickables.splice(i, 1)
  // 함께 쓰는 모양은 남기고 나머지 모양·재질을 풂
  v.root.traverse((o) => {
    const mesh = o as Mesh
    if (!mesh.isMesh && !(o as LineSegments).isLineSegments) return
    if (!mesh.userData.sharedGeometry) mesh.geometry?.dispose()
    const material = mesh.material as { dispose?: () => void } | undefined
    material?.dispose?.()
  })
  for (const fleet of v.fleets) {
    fleet.bodyMaterial.dispose()
    fleet.wireMaterial.dispose()
  }
  v.lances.dispose()
}

// 처음엔 빠르고 끝에서 느려지는 곡선 (0→1)
const ease = (t: number) => 1 - (1 - t) ** 3

// 우주 대전 층을 만듦
export function createWarLayer(): WarLayer {
  const group = new Group()
  const pickables: Mesh[] = []
  const visuals = new Map<number, Visual>()
  // 이번 프레임의 하늘 섬광 세기
  let skyFlash = 0

  // 살아 있는 함선
  function liveSlots(fleet: Fleet) {
    return fleet.slots.filter((s) => s.alive)
  }

  // 전쟁 하나를 고침
  function updateVisual(
    v: Visual,
    war: War,
    world: WorldState,
    ctx: FrameContext,
    anchors: SiteAnchors,
  ) {
    const now = ctx.elapsed
    // 처음 그리는 프레임의 시각을 기억
    v.appear ??= now
    const sinceAppear = now - v.appear
    const scale = SITE_SCALE[war.site]
    const center = siteCenter(war.site, anchors)
    // 존재의 격돌과 겹치지 않게 싸움터 가운데에서 조금 비켜 남.
    // 태양에서 바깥 방향(radial)과 위(up)로 싸움터의 축(axis)과 들어 올림 방향(lift)을 만듦
    const radial = center.clone().normalize()
    const axis = new Vector3().crossVectors(radial, up)
    if (axis.lengthSq() < 1e-6) axis.set(1, 0, 0)
    axis.normalize()
    const lift = new Vector3().crossVectors(axis, radial).normalize()
    center.addScaledVector(lift, 2.4 * scale)
    v.center.copy(center)
    // 함대 위의 신적 존재와 아래의 대형 병기까지 담음
    v.radius = (HALF_GAP + 1.4) * scale
    v.pick.position.copy(center)
    v.pick.scale.setScalar(v.radius * 0.8)

    // 남은 전력, 끝났는지, 끝난 뒤 옅어지는 정도
    const strength = warStrength(war, world.year)
    const over = war.status === 'over'
    const fade = over
      ? clamp(1 - (world.year - war.endYear) / WAR_AFTERGLOW_YEARS, 0, 1)
      : 1
    const reduced = ctx.reducedMotion
    // '동작 줄이기'면 흔들림을 멈춤
    const t = reduced ? 0 : now

    // 함대마다
    v.fleets.forEach((fleet, k) => {
      const side = k === 0 ? 'a' : 'b'
      // 진 편은 사라지고, 이긴 편은 여운 기간 동안 옅어짐
      const lost = over && war.winner !== side
      const left = lost ? 0 : Math.min(1, strength[side])
      const goal = lost ? 0 : fade
      // 불투명도를 목표로 부드럽게 (초당 약 3배 빠르기)
      fleet.opacity += (goal - fleet.opacity) * Math.min(1, ctx.dt * 3)
      const forward = axis.clone().multiplyScalar(fleet.sign)
      const origin = center.clone().addScaledVector(forward, -HALF_GAP * scale)
      // 도착 연출: 워프는 멀리서 미끄러져 들어오고, 벌레떼·각성은 커지며 나타남
      const arrival = reduced
        ? 1
        : ease(clamp(sinceAppear / ARRIVAL_SECONDS, 0, 1))
      if (fleet.faction.arrival === 'warp' || fleet.faction.arrival === 'time')
        origin.addScaledVector(forward, -(1 - arrival) * 8 * scale)
      const grow =
        fleet.faction.arrival === 'swarm' || fleet.faction.arrival === 'awaken'
          ? arrival
          : 1
      // 함대 축: x 옆(lift×forward), y 위(lift), z 앞(forward). 세 축으로 회전을 만듦
      const side3 = new Vector3().crossVectors(lift, forward).normalize()
      basis.makeBasis(side3, lift, forward)
      q4.setFromRotationMatrix(basis)
      fleet.origin.copy(origin)
      fleet.forward.copy(forward)
      fleet.side.copy(side3)
      fleet.turn.copy(q4)
      // 남은 전력만큼 함선을 남김 (작은 함선부터 잃고 큰 함선은 늦게 잃음). 방금 잃은 함선은 폭발
      const order = fleet.slots
        .map((slot, i) => ({ slot, i }))
        .sort((x, y) => SHIP_SIZE[x.slot.cls] - SHIP_SIZE[y.slot.cls])
      const keep = Math.ceil(order.length * left)
      order.forEach(({ slot }, rank) => {
        const alive = rank >= order.length - keep
        if (slot.alive && !alive && fleet.opacity > 0.2 && !reduced)
          boom(v, slot.pos, SHIP_SIZE[slot.cls] * scale * 3, now)
        slot.alive = alive
      })
      // 함선마다 자리를 정해 InstancedMesh 행렬에 적음
      for (const slot of fleet.slots) {
        const local = slot.home.clone()
        // 작은 함선은 적 쪽으로 돌진했다 돌아오는 고리를 그림
        if (slot.small) {
          local.z += 0.55 * Math.sin(t * 0.9 + slot.phase)
          local.x += 0.25 * Math.sin(t * 0.6 + slot.phase * 1.7)
          local.y += 0.15 * Math.cos(t * 0.8 + slot.phase)
        } else local.y += 0.03 * Math.sin(t * 0.4 + slot.phase)
        // 함대 축으로 함대 안 자리를 장면 위치로 바꿈
        slot.pos
          .copy(origin)
          .addScaledVector(side3, local.x * scale)
          .addScaledVector(lift, local.y * scale)
          .addScaledVector(forward, local.z * scale)
        const meshes = fleet.meshes.get(slot.key)
        if (!meshes) continue
        // 잃은 함선은 크기 0으로 숨김
        const size = slot.alive ? SHIP_SIZE[slot.cls] * scale * grow : 0
        s3.setScalar(size)
        m4.compose(slot.pos, q4, s3)
        meshes.body.setMatrixAt(slot.index, m4)
        meshes.wire.setMatrixAt(slot.index, m4)
      }
      // 행렬을 고쳤으니 GPU로 다시 올림
      for (const { body, wire } of fleet.meshes.values()) {
        body.instanceMatrix.needsUpdate = true
        wire.instanceMatrix.needsUpdate = true
      }
      setBodyUniforms(fleet.bodyMaterial, fleet.opacity, now)
      setBodyUniforms(fleet.wireMaterial, fleet.opacity * 0.55, now)
      // 도착 문: 함대 뒤에, 고리가 돎
      if (fleet.portal) {
        fleet.portal.visible = fleet.opacity > 0.01 && !over
        fleet.portal.position
          .copy(center)
          .addScaledVector(forward, -(HALF_GAP + 1.6) * scale)
        fleet.portal.quaternion.copy(q4)
        fleet.portal.scale.setScalar(scale * (0.8 + 0.2 * arrival))
        if (!reduced) {
          fleet.portal.rotateZ(now * 0.6)
          fleet.portal.getObjectByName('inner')?.rotateZ(-now * 1.4)
        }
        fleet.portal.traverse((o) => {
          if (o.userData.glow) faceCamera(o, ctx.camera)
        })
      }
    })

    // 광선, 장거리 레이저, 폭발, 행성 파괴포, 대형 병기, 신적 존재, 날아가는 일격
    updateBeams(v, now, over || reduced)
    updateLances(v, now, over || reduced, scale)
    updateBooms(v, now, ctx)
    updateKiller(v, war, now, anchors, scale, ctx)
    updateMegas(v, war, ctx, scale, sinceAppear)
    updateChampions(v, war, world, ctx, scale)
    updateShots(v, now, ctx, scale)
  }

  /** 끝난 교전 차례에서 한쪽이(being이 있으면 그 존재가) 일으킨 특수 작전 수 */
  function doneCount(war: War, side: 0 | 1, id: SpecialId, being?: string) {
    const key = side === 0 ? 'a' : 'b'
    let n = 0
    for (const r of war.rounds)
      if (r.done)
        for (const x of r.specials)
          if (x.id === id && x.side === key && (!being || x.being === being))
            n++
    return n
  }

  /** 대형 병기: 함대 옆에 떠서 깨어나며 펼쳐지고, 핵이 빛나며, 차례마다 쏨 */
  function updateMegas(
    v: Visual,
    war: War,
    ctx: FrameContext,
    scale: number,
    sinceAppear: number,
  ) {
    const reduced = ctx.reducedMotion
    const t = reduced ? 0 : ctx.elapsed
    const awaken = reduced ? 1 : ease(clamp(sinceAppear / AWAKEN_SECONDS, 0, 1))
    for (const m of v.megas) {
      const fleet = v.fleets[m.side]
      const enemy = v.fleets[1 - m.side]
      m.root.visible = fleet.opacity > 0.01
      if (!m.root.visible) continue
      // 위아래로 천천히 흔들림
      const bob = 0.06 * Math.sin(t * 0.5 + m.side * 2)
      // 화면에서 함대 아래쪽에 떠 있음 (위에는 신적 존재, 가운데는 함대):
      // 내려다보는 각도에서도 가리지 않게 카메라의 위 방향으로 벌림 (카메라 행렬의 둘째 열이 위 방향)
      camUp.setFromMatrixColumn(ctx.camera.matrixWorld, 1)
      m.root.position
        .copy(fleet.origin)
        .addScaledVector(camUp, (bob - 1.25) * scale)
        .addScaledVector(fleet.forward, -0.6 * scale)
      m.root.quaternion.copy(fleet.turn)
      // 도는 꼴이면 돌림
      const spin = SPIN[MEGAWEAPONS[m.id].form]
      if (spin && !reduced) m.root.rotateOnAxis(spin.axis, t * spin.speed)
      // 깨어나며 커지고 핵이 밝아짐
      m.root.scale.setScalar(MEGA_SIZE * scale * (0.3 + 0.7 * awaken))
      m.core.scale.setScalar(m.shape.coreSize * 4)
      const glow = (m.core.material as ShaderMaterial).uniforms
      glow.uIntensity.value =
        fleet.opacity *
        awaken *
        (0.8 + (reduced ? 0 : 0.35 * Math.sin(t * 2.2)))
      glow.uTime.value = ctx.elapsed
      faceCamera(m.core, ctx.camera)
      // 새로 끝난 발사 차례가 있으면 쏨 (쏘는 자리를 장면 좌표로 바꿔 적 함대 가운데로)
      const fired = doneCount(war, m.side, 'megaweapon')
      if (fired > m.fired) {
        m.fired = fired
        if (!reduced && fleet.opacity > 0.2) {
          m.root.updateMatrixWorld(true)
          const from = m.root.localToWorld(m.shape.muzzle.clone())
          const weapon = MEGAWEAPONS[m.id]
          const palette = fleet.faction.lasers
          startShot(v, {
            kind: weapon.shot,
            from,
            to: enemy.origin.clone(),
            color: palette[fired % palette.length] ?? fleet.faction.color,
            size: scale,
            now: ctx.elapsed,
          })
        }
      }
    }
  }

  /** 신적 존재: 함대 뒤 위쪽에 서서 적을 보고, 일격·결투, 진 쪽은 쓰러져 사라짐 */
  function updateChampions(
    v: Visual,
    war: War,
    world: WorldState,
    ctx: FrameContext,
    scale: number,
  ) {
    const reduced = ctx.reducedMotion
    const t = reduced ? 0 : ctx.elapsed
    const fallen = fallenBeings(war, world.year)
    // 장면 길이 1이 화면 몇 픽셀인지 (몸의 선 굵기 계산용)
    const pixelScale =
      (ctx.height / 2) * ctx.camera.projectionMatrix.elements[5]
    camUp.setFromMatrixColumn(ctx.camera.matrixWorld, 1)
    camRight.setFromMatrixColumn(ctx.camera.matrixWorld, 0)
    // 편마다 몇 명인지
    const counts = [0, 0]
    for (const c of v.champions) counts[c.side]++
    for (const c of v.champions) {
      const fleet = v.fleets[c.side]
      const enemy = v.fleets[1 - c.side]
      // 결투에 진 존재는 쓰러지는 몸짓을 하고 천천히 사라짐
      if (fallen.has(c.being.id) && !c.fell) {
        c.fell = true
        c.body?.fall()
      }
      const goal = c.fell ? 0 : fleet.opacity
      c.opacity += (goal - c.opacity) * Math.min(1, ctx.dt * (c.fell ? 0.6 : 2))
      if (reduced) c.opacity = goal
      c.root.visible = c.opacity > 0.01
      if (!c.root.visible) continue
      // 존재의 크기 (전승의 크기 비율을 0.7~1.4로 제한)
      const radius = CHAMPION_SIZE * scale * clamp(c.being.size ?? 1, 0.7, 1.4)
      // 화면에서 함대 뒤 위쪽 (카메라의 위 방향으로 벌림), 여럿이면 한 줄에 5명씩 나란히
      const cols = Math.min(counts[c.side], CHAMPION_ROW)
      const row = Math.floor(c.index / CHAMPION_ROW)
      const spread = ((c.index % CHAMPION_ROW) - (cols - 1) / 2) * 1.25 * scale
      c.root.position
        .copy(fleet.origin)
        .addScaledVector(fleet.forward, -1.2 * scale)
        .addScaledVector(camRight, spread)
        .addScaledVector(
          camUp,
          (1.3 + 1.1 * row + 0.05 * Math.sin(t * 0.6 + c.side * 2 + c.index)) *
            scale,
        )
      // 적을 보되 3/4쯤 이쪽으로 돌아 모습이 잘 보이게
      toCamera.subVectors(ctx.camera.position, c.root.position).normalize()
      c.facing
        .copy(fleet.forward)
        .multiplyScalar(0.8)
        .addScaledVector(toCamera, 0.6)
        .normalize()
      // 3D 몸: 서서히 나타나고, 바라보는 방향으로 부드럽게 돌고(slerp), 몸의 움직임을 진행
      if (c.body) {
        c.bodyMix = reduced ? 1 : clamp(c.bodyMix + ctx.dt * 1.2, 0, 1)
        const object = c.body.object
        object.scale.setScalar(radius)
        look.lookAt(c.facing, zero, camUp)
        turn.setFromRotationMatrix(look)
        if (c.bodyMix < 0.05 || reduced) object.quaternion.copy(turn)
        else object.quaternion.slerp(turn, 1 - Math.exp(-ctx.dt * 2.5))
        c.body.update({
          dt: ctx.dt,
          time: t,
          opacity: c.opacity * c.bodyMix,
          reducedMotion: reduced,
          camera: ctx.camera,
          pixelScale,
          pixelRatio: ctx.pixelRatio,
        })
      }
      // 빛무리는 몸이 나타날수록 옅게
      c.aura.scale.setScalar(radius * 3.2)
      const glow = (c.aura.material as ShaderMaterial).uniforms
      glow.uIntensity.value = 0.45 * c.opacity * (1 - 0.35 * c.bodyMix)
      glow.uTime.value = ctx.elapsed
      faceCamera(c.aura, ctx.camera)
      // 신의 일격: 적 함대 한가운데로 내리침
      const struck = doneCount(war, c.side, 'divine-strike', c.being.id)
      if (struck > c.struck) {
        c.struck = struck
        if (!reduced && c.opacity > 0.2) {
          c.body?.strike()
          startShot(v, {
            kind: 'divine',
            from: c.root.position.clone(),
            to: enemy.origin.clone(),
            color: c.being.color,
            size: scale,
            now: ctx.elapsed,
          })
          skyFlash = Math.max(skyFlash, 0.35)
        }
      }
    }
    // 결투 전: 짝지은 두 존재 사이에 번개, 결투 때: 이긴 쪽이 덮치고 진 쪽에 섬광
    const champion = (side: 0 | 1, index: number) =>
      v.champions.find((c) => c.side === side && c.index === index)
    const byId = (id: string | undefined) =>
      v.champions.find((c) => c.being.id === id)
    v.arcs.forEach((arc, i) => {
      const a = champion(0, i)
      const b = champion(1, i)
      const mat = arc.material as LineBasicMaterial
      const live =
        a &&
        b &&
        !fallen.has(a.being.id) &&
        !fallen.has(b.being.id) &&
        war.status === 'raging' &&
        a.root.visible &&
        b.root.visible
      if (!live) {
        mat.opacity = 0
        return
      }
      // 번개 모양은 1/12초마다 바뀜 (시각으로 시드를 정함)
      const random = seededRandom(Math.floor(ctx.elapsed * 12) + v.id * 7 + i)
      const pts: Vector3[] = []
      const span = a.root.position.distanceTo(b.root.position)
      // 두 존재 사이 19점을 카메라 위 방향으로 흔들어 지그재그로
      for (let k = 0; k <= 18; k++) {
        const p = a.root.position.clone().lerp(b.root.position, k / 18)
        if (k > 0 && k < 18 && !reduced)
          p.addScaledVector(camUp, (random() - 0.5) * span * 0.08)
        pts.push(p)
      }
      setLine(arc, pts)
      mat.opacity = reduced
        ? 0.2
        : (0.2 + 0.35 * Math.abs(Math.sin(ctx.elapsed * 6 + v.id + i))) *
          Math.min(a.opacity, b.opacity)
    })
    // 지난 차례의 결투를 아직 안 그렸으면 그림
    for (const r of war.rounds) {
      if (r.year > world.year) break
      for (const x of r.specials) {
        if (x.id !== 'divine-duel' || !x.rival || v.dueled.has(x.rival))
          continue
        v.dueled.add(x.rival)
        const winner = byId(x.being)
        const loser = byId(x.rival)
        if (!winner || !loser || reduced) continue
        winner.body?.strike()
        startShot(v, {
          kind: 'divine',
          from: winner.root.position.clone(),
          to: loser.root.position.clone(),
          color: winner.being.color,
          size: scale * 1.4,
          now: ctx.elapsed,
        })
        skyFlash = Math.max(skyFlash, 0.6)
      }
    }
  }

  /** 대형 병기·신의 일격 한 발을 시작 (꼴마다 다른 물체를 만들어 붙임) */
  function startShot(
    v: Visual,
    o: {
      kind: Shot['kind']
      from: Vector3
      to: Vector3
      color: string
      size: number
      now: number
    },
  ) {
    // 빛나는 반투명 재질
    const additive = (color: string, opacity = 0.9) =>
      new MeshBasicMaterial({
        color,
        transparent: true,
        opacity,
        depthWrite: false,
        blending: AdditiveBlending,
      })
    const meshes: Mesh[] = []
    const offsets: Vector3[] = []
    let life = 1.2
    switch (o.kind) {
      // 광선·신의 일격: 원통 줄기와 맞는 곳의 섬광
      case 'beam':
      case 'divine':
        meshes.push(
          new Mesh(
            new CylinderGeometry(1, 1, 1, 12, 1, true),
            additive(o.color),
          ),
          makeGlow(o.color, 1, 2),
        )
        life = o.kind === 'divine' ? 1.1 : 1.5
        break
      // 질량탄: 빛나는 탄과 가는 꼬리
      case 'slug':
        meshes.push(
          makeGlow('#ffffff', 1, 2.4),
          new Mesh(
            new CylinderGeometry(1, 1, 1, 6, 1, true),
            additive(o.color, 0.6),
          ),
        )
        life = 0.9
        break
      // 특이점: 검은 구와 빛
      case 'orb': {
        const core = new Mesh(
          new SphereGeometry(1, 16, 12),
          new MeshBasicMaterial({ color: '#000000' }),
        )
        meshes.push(core, makeGlow(o.color, 1, 1.6))
        life = 1.8
        break
      }
      // 무리 탄: 빛 12개가 흩어져 날아감
      case 'swarm':
        for (let i = 0; i < 12; i++) {
          meshes.push(makeGlow(o.color, 1, 1.4))
          offsets.push(
            new Vector3(
              Math.random() - 0.5,
              Math.random() - 0.5,
              Math.random() - 0.5,
            ),
          )
        }
        life = 1.4
        break
      // 파동: 퍼지는 그물 구와 빛
      case 'pulse': {
        const shell = new Mesh(
          new SphereGeometry(1, 24, 14),
          new MeshBasicMaterial({
            color: o.color,
            wireframe: true,
            transparent: true,
            opacity: 0.8,
            depthWrite: false,
            blending: AdditiveBlending,
          }),
        )
        meshes.push(shell, makeGlow(o.color, 1, 1.8))
        life = 1.7
        break
      }
      // 차원 절단: 초승달 날
      case 'wave':
        meshes.push(
          new Mesh(
            new TorusGeometry(1, 0.06, 3, 40, Math.PI * 1.2),
            additive(o.color),
          ),
        )
        life = 1.1
        break
    }
    for (const mesh of meshes) {
      mesh.frustumCulled = false
      mesh.renderOrder = 6
      v.root.add(mesh)
    }
    v.shots.push({
      kind: o.kind,
      start: o.now,
      life,
      from: o.from,
      to: o.to,
      color: o.color,
      size: o.size,
      meshes,
      offsets,
      hit: false,
    })
  }

  // 날아가는 일격들을 고치고, 끝난 것은 치움
  function updateShots(
    v: Visual,
    now: number,
    ctx: FrameContext,
    scale: number,
  ) {
    v.shots = v.shots.filter((shot) => {
      const k = (now - shot.start) / shot.life
      if (k >= 1) {
        for (const mesh of shot.meshes) {
          mesh.removeFromParent()
          mesh.geometry.dispose()
          ;(mesh.material as MeshBasicMaterial).dispose()
        }
        return false
      }
      const { from, to, size } = shot
      const dir = tmpDir.subVectors(to, from)
      const length = dir.length()
      dir.normalize()
      const at = (u: number) => from.clone().lerp(to, u)
      const fade = 1 - k
      // 진행이 u를 넘으면 맞은 것으로 (폭발과 하늘 섬광 한 번)
      const hitAt = (u: number) => {
        if (shot.hit || k < u) return
        shot.hit = true
        boom(v, to, size * 2.2, now)
        skyFlash = Math.max(skyFlash, shot.kind === 'divine' ? 0.4 : 0.3)
      }
      switch (shot.kind) {
        case 'beam':
        case 'divine': {
          const [beam, flash] = shot.meshes
          const width = (shot.kind === 'divine' ? 0.09 : 0.06) * size * fade
          beam.position.copy(at(0.5))
          beam.quaternion.setFromUnitVectors(up, dir)
          beam.scale.set(width, length, width)
          ;(beam.material as MeshBasicMaterial).opacity = 0.9 * fade
          flash.position.copy(to)
          flash.scale.setScalar(size * (0.8 + 1.6 * ease(k)))
          ;(flash.material as ShaderMaterial).uniforms.uIntensity.value =
            2 * fade
          faceCamera(flash, ctx.camera)
          hitAt(0.05)
          break
        }
        // 날아가는 탄과 꼬리: 앞 55% 동안 날아가 맞음
        case 'slug': {
          const u = clamp(k / 0.55, 0, 1)
          const [head, trail] = shot.meshes
          head.position.copy(at(u))
          head.scale.setScalar(size * 0.5)
          faceCamera(head, ctx.camera)
          ;(head.material as ShaderMaterial).uniforms.uIntensity.value =
            u < 1 ? 2.2 : 0
          const tail = Math.max(0, u - 0.25)
          trail.position.copy(at((tail + u) / 2))
          trail.quaternion.setFromUnitVectors(up, dir)
          trail.scale.set(
            0.012 * size,
            Math.max(1e-3, length * (u - tail)),
            0.012 * size,
          )
          ;(trail.material as MeshBasicMaterial).opacity = 0.6 * fade
          hitAt(0.55)
          break
        }
        // 검은 구가 천천히 날아가 함대 가운데서 무너짐
        case 'orb': {
          const u = clamp(k / 0.7, 0, 1)
          const [core, glow] = shot.meshes
          const r = size * 0.18 * (u < 1 ? 1 : 1 - (k - 0.7) / 0.3)
          core.position.copy(at(u))
          core.scale.setScalar(Math.max(1e-3, r))
          glow.position.copy(core.position)
          glow.scale.setScalar(size * 0.9)
          ;(glow.material as ShaderMaterial).uniforms.uIntensity.value =
            1.4 * fade
          faceCamera(glow, ctx.camera)
          hitAt(0.7)
          break
        }
        // 빛마다 조금씩 늦게 출발해 옆으로 흔들리며 날아감
        case 'swarm':
          shot.meshes.forEach((mesh, i) => {
            const delay = (i / shot.meshes.length) * 0.35
            const u = clamp((k - delay) / 0.5, 0, 1)
            const wobble = Math.sin(u * Math.PI) * 0.4 * size
            mesh.position.copy(at(u)).addScaledVector(shot.offsets[i], wobble)
            mesh.scale.setScalar(size * 0.22)
            ;(mesh.material as ShaderMaterial).uniforms.uIntensity.value =
              u > 0 && u < 1 ? 1.5 : 0
            faceCamera(mesh, ctx.camera)
          })
          hitAt(0.75)
          break
        // 핵에서 퍼지는 파동이 적 함대를 지나감
        case 'pulse': {
          const [shell, glow] = shot.meshes
          shell.position.copy(from)
          shell.scale.setScalar(Math.max(1e-3, length * 1.15 * ease(k)))
          ;(shell.material as MeshBasicMaterial).opacity = 0.7 * fade
          glow.position.copy(from)
          glow.scale.setScalar(size * (0.6 + k))
          ;(glow.material as ShaderMaterial).uniforms.uIntensity.value =
            1.8 * fade
          faceCamera(glow, ctx.camera)
          hitAt(0.8)
          break
        }
        // 초승달 날이 커지며 날아가 전열을 가름
        case 'wave': {
          const u = clamp(k / 0.6, 0, 1)
          const [arc] = shot.meshes
          arc.position.copy(at(u))
          arc.lookAt(to)
          arc.rotateZ(Math.PI * 0.4)
          arc.scale.setScalar(scale * (0.4 + 1.2 * u))
          ;(arc.material as MeshBasicMaterial).opacity = 0.9 * fade
          hitAt(0.6)
          break
        }
      }
      return true
    })
  }

  // 폭발 하나를 더함 (한 전쟁에 24개까지)
  function boom(v: Visual, at: Vector3, size: number, now: number) {
    if (v.booms.length > 24) return
    const mesh = makeGlow('#ffd2a0', 1, 1.8)
    mesh.position.copy(at)
    v.root.add(mesh)
    v.booms.push({ mesh, start: now, size })
  }

  /** 큰 함선이 적을 꿰뚫고 태양계 너머로 뻗거나, 먼 곳에서 날아드는 장거리 레이저 */
  function updateLances(v: Visual, now: number, idle: boolean, scale: number) {
    const random = Math.random
    v.lances.update(now, !idle, 0.02 * scale, () => {
      const k = random() < 0.5 ? 0 : 1
      const shooters = liveSlots(v.fleets[k]).filter((s) => !s.small)
      const targets = liveSlots(v.fleets[1 - k])
      if (shooters.length === 0 || targets.length === 0) return null
      const from = shooters[Math.floor(random() * shooters.length)].pos
      const to = targets[Math.floor(random() * targets.length)].pos
      const dir = to.clone().sub(from).normalize()
      const palette = v.fleets[k].faction.lasers
      const color = palette[Math.floor(random() * palette.length)]
      const far = (40 + random() * 50) * scale
      // 65%는 쏜 함선에서 적을 지나 멀리 뻗음
      if (random() < 0.65)
        return {
          from: from.clone(),
          to: from.clone().addScaledVector(dir, far),
          color,
          tail: random() < 0.5 ? 0.18 : 1,
        }
      // 먼 곳의 함대가 쏜 포격이 날아듦
      const away = new Vector3(
        random() - 0.5,
        (random() - 0.5) * 0.4,
        random() - 0.5,
      ).normalize()
      return {
        from: to.clone().addScaledVector(away, far),
        to: to.clone(),
        color,
        tail: 0.2,
      }
    })
  }

  // 폭발: 커지며 옅어지다 0.9초 뒤 치움
  function updateBooms(v: Visual, now: number, ctx: FrameContext) {
    v.booms = v.booms.filter((b) => {
      const k = (now - b.start) / BOOM_SECONDS
      if (k >= 1) {
        b.mesh.removeFromParent()
        b.mesh.geometry.dispose()
        ;(b.mesh.material as ShaderMaterial).dispose()
        return false
      }
      b.mesh.scale.setScalar(b.size * (0.3 + ease(k)))
      ;(b.mesh.material as ShaderMaterial).uniforms.uIntensity.value =
        1.8 * (1 - k)
      faceCamera(b.mesh, ctx.camera)
      return true
    })
  }

  // 함대 사이 광선: 수명이 끝나면 살아 있는 두 함선을 새로 골라 쏨
  function updateBeams(v: Visual, now: number, idle: boolean) {
    const position = v.lines.geometry.getAttribute(
      'position',
    ) as BufferAttribute
    const color = v.lines.geometry.getAttribute('color') as BufferAttribute
    const random = Math.random
    const tint = new Color()
    v.beams.forEach((beam, k) => {
      const shooter = v.fleets[beam.side]
      const target = v.fleets[1 - beam.side]
      if (!idle && (beam.from === null || now - beam.start > beam.life)) {
        const from = liveSlots(shooter)
        const to = liveSlots(target)
        beam.from = from.length
          ? from[Math.floor(random() * from.length)]
          : null
        beam.to = to.length ? to[Math.floor(random() * to.length)] : null
        beam.start = now + random() * 0.25
        beam.life = 0.35 + random() * 0.5
        const palette = shooter.faction.lasers
        beam.color = palette[Math.floor(random() * palette.length)]
      }
      // 세력의 주포 모양 (줄기 또는 날아가는 탄)
      const weapon = WEAPONS[shooter.faction.weapon]
      const age = (now - beam.start) / Math.max(beam.life, 1e-3)
      const on =
        !idle &&
        beam.from?.alive &&
        beam.to?.alive &&
        age >= 0 &&
        age <= 1 &&
        shooter.opacity > 0.05
      // 쉬는 광선은 색을 검게 (가산 혼합이라 안 보임)
      if (!on) {
        for (let j = 0; j < 2; j++) color.setXYZ(k * 2 + j, 0, 0, 0)
        return
      }
      const p0 = beam.from!.pos
      const p1 = beam.to!.pos
      let a = 0
      let b = 1
      // 날아가는 탄: 짧은 토막이 쏜 쪽에서 맞는 쪽으로
      if (weapon.look === 'bolt') {
        a = age * 0.85
        b = a + 0.15
      }
      position.setXYZ(
        k * 2,
        p0.x + (p1.x - p0.x) * a,
        p0.y + (p1.y - p0.y) * a,
        p0.z + (p1.z - p0.z) * a,
      )
      position.setXYZ(
        k * 2 + 1,
        p0.x + (p1.x - p0.x) * b,
        p0.y + (p1.y - p0.y) * b,
        p0.z + (p1.z - p0.z) * b,
      )
      // 줄기는 가운데에서 가장 밝게
      const flicker =
        (weapon.look === 'beam' ? Math.sin(age * Math.PI) : 1) * shooter.opacity
      tint.set(beam.color).multiplyScalar(flicker)
      for (let j = 0; j < 2; j++)
        color.setXYZ(k * 2 + j, tint.r, tint.g, tint.b)
    })
    position.needsUpdate = true
    color.needsUpdate = true
  }

  // 행성 파괴포: 기함(드레드노트)에서 표적 천체로 굵은 광선과 섬광 (2.6초)
  function updateKiller(
    v: Visual,
    war: War,
    now: number,
    anchors: SiteAnchors,
    scale: number,
    ctx: FrameContext,
  ) {
    const { killer } = v
    if (war.target) {
      const p = anchors.positions.get(war.target as BodyId)
      if (p) killer.target = (killer.target ?? new Vector3()).copy(p)
    }
    // 발사 차례가 지났으면 처음 본 시각을 기억
    const fired = war.rounds.some(
      (r) => r.done && r.specials.some((s) => s.id === 'planet-killer'),
    )
    if (fired && killer.firedAt === null) killer.firedAt = now
    const age = killer.firedAt === null ? Infinity : now - killer.firedAt
    const shooterIndex = v.fleets.findIndex((f) =>
      f.faction.specials.includes('planet-killer'),
    )
    const shooter = shooterIndex >= 0 ? v.fleets[shooterIndex] : null
    const flagship = shooter?.slots.find((s) => s.cls === 'dreadnought')
    // 표적 천체가 없으면 상대 함대 첫 함선으로
    const target =
      killer.target ??
      (shooter ? v.fleets[1 - shooterIndex].slots[0]?.pos : null)
    const active =
      age < KILLER_SECONDS && flagship && target && !ctx.reducedMotion
    killer.beam.visible = Boolean(active)
    killer.flash.visible = Boolean(active)
    if (!active) return
    const k = age / KILLER_SECONDS
    const from = flagship!.pos
    const to = target!
    const mid = from.clone().add(to).multiplyScalar(0.5)
    const length = from.distanceTo(to)
    killer.beam.position.copy(mid)
    killer.beam.quaternion.setFromUnitVectors(
      up,
      to.clone().sub(from).normalize(),
    )
    const width = 0.05 * scale * (1 - k * 0.6)
    killer.beam.scale.set(width, length, width)
    ;(killer.beam.material as MeshBasicMaterial).opacity = 0.9 * (1 - k)
    killer.flash.position.copy(to)
    killer.flash.scale.setScalar(scale * (1.2 + 2.5 * ease(k)))
    faceCamera(killer.flash, ctx.camera)
    skyFlash = Math.max(skyFlash, 0.7 * (1 - k))
  }

  return {
    group,
    pickables,
    // 한 프레임: 사라진 전쟁은 정리하고, 새 전쟁은 만들고, 모두 고침
    update(ctx, anchors) {
      skyFlash = 0
      const world = ctx.world
      const wars = world.wars
      const wanted = new Set(wars.map((w) => w.id))
      for (const [id, v] of visuals)
        if (!wanted.has(id)) {
          disposeVisual(v, pickables)
          visuals.delete(id)
        }
      for (const war of wars) {
        let v = visuals.get(war.id)
        if (!v) {
          v = makeVisual(war, group, pickables)
          visuals.set(war.id, v)
        }
        updateVisual(v, war, world, ctx, anchors)
      }
    },
    // `war:<번호>` → 싸움터 가운데와 크기
    target(sceneId) {
      const id = warIdOf(sceneId)
      const v = id !== null ? visuals.get(id) : undefined
      if (!v) return null
      return { position: v.center.clone(), radius: v.radius }
    },
    flash: () => skyFlash,
    dispose() {
      for (const v of visuals.values()) disposeVisual(v, pickables)
      visuals.clear()
      group.removeFromParent()
    },
  }
}
