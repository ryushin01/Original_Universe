/**
 * 태양계 장면의 우주적 존재 층입니다. 싸움터에 존재를 3D 몸(홀로그램 모델·계산한 몸, beings/bodies.ts)으로 그리고,
 * 몸을 받는 동안이나 받지 못하면 별자리 모양(figures.ts)으로 그립니다.
 * 격돌 중에는 두 존재가 서로를 보며 여파 때 덮치고, 그 사이에 번개 선과 여파 섬광을,
 * 진 쪽은 쓰러지며 사라지고, 태양 잠식 때는 해를 가리는 원판을 그립니다.
 */
import {
  AdditiveBlending,
  BufferAttribute,
  BufferGeometry,
  CircleGeometry,
  Color,
  GreaterDepth,
  Group,
  Line,
  LineBasicMaterial,
  LineLoop,
  LineSegments,
  Matrix4,
  Mesh,
  MeshBasicMaterial,
  Points,
  Quaternion,
  ShaderMaterial,
  SphereGeometry,
  Vector3,
} from 'three'
import { clamp, seededRandom } from '@/shared/lib'
import type { BodyId } from '../../../../model/solar/bodies'
import type { DistanceMode } from '../../../../model/solar/scale'
import { BEING_BY_ID } from '../../../../model/mythic/catalog'
import type { Being } from '../../../../model/mythic/catalog'
import { BATTLE_AFTERGLOW_YEARS } from '../../../../model/world/mythic'
import type { Battle, WorldState } from '../../../../model/world/types'
import { beingIdOf, beingSceneId } from '../../../../model/objects'
import { disposeObject, faceCamera, makeGlow, setLine } from '../../common'
import type { FrameContext, Target } from '../../types'
import { SITE_SCALE, siteCenter } from '../sites'
import type { Body3D } from './body'
import { drawBeing } from './figures'
import type { Drawing } from './figures'

/** 3D 몸 만들기 묶음 (GLTFLoader·몸 코드는 존재가 처음 나타날 때 받음) */
let bodiesModule: Promise<typeof import('./bodies')> | undefined
const loadBodies = () => (bodiesModule ??= import('./bodies'))

// 별자리 그림 버퍼 크기: 선 꼭짓점, 안개 입자, 별 (미리 넉넉히 만들고 drawRange로 쓸 만큼만 그림)
const MAX_LINE_VERTS = 4000
const HAZE = 640
const MAX_STARS = 160
const MAX_POINTS = HAZE + MAX_STARS

// 별·안개 점 셰이더 (몸의 별자리 점과 같은 방식)
const pointsVertex = /* glsl */ `
attribute float aSize;
attribute float aAlpha;
attribute vec3 aTint;
uniform float uPixelScale;
uniform float uPixelRatio;
varying float vAlpha;
varying vec3 vTint;
void main() {
  vec4 mv = modelViewMatrix * vec4(position, 1.0);
  gl_PointSize = clamp(aSize * uPixelScale / max(-mv.z, 1e-3), 1.0, 30.0) * uPixelRatio;
  vAlpha = aAlpha;
  vTint = aTint;
  gl_Position = projectionMatrix * mv;
}
`

const pointsFragment = /* glsl */ `
uniform vec3 uColor;
uniform float uOpacity;
varying float vAlpha;
varying vec3 vTint;
void main() {
  vec2 p = gl_PointCoord * 2.0 - 1.0;
  float d = dot(p, p);
  if (d > 1.0) discard;
  float a = exp(-d * 3.5);
  gl_FragColor = vec4(uColor * vTint * (0.7 + 0.6 * a), a * vAlpha * uOpacity);
}
`

// 존재의 기본 화면 반지름 (싸움터 배율과 존재 크기를 곱함)
const BASE_RADIUS = 1.3

// 존재 하나를 그리는 물체 묶음
interface Visual {
  being: Being
  // 묶음: 전체, 별자리 그림, 선, 점, 빛무리, 검은 핵, 고르기용 구
  root: Group
  figure: Group
  lines: LineSegments
  points: Points
  aura: Mesh
  core: Mesh
  pick: Mesh
  /** 획 위의 안개 입자: [획 번호, 획 위 위치, 흩어짐 x, y, 흐름 속도, 크기] */
  seeds: Float32Array
  // 그림의 획 수, 화면 반지름, 불투명도
  strokeCount: number
  radius: number
  opacity: number
  /** 지금 보여야 하는지 (아니면 사라지는 중) */
  wanted: boolean
  /** 3D 몸 (받는 중이거나 없으면 별자리 그림만) */
  body?: Body3D
  /** 별자리 그림에서 3D 몸으로 넘어간 정도 (0~1) */
  bodyMix: number
  /** 몸이 바라볼 쪽 (장면 좌표) */
  facing: Vector3
  /** 싸움에 져 쓰러지는 중 */
  fell: boolean
}

// 격돌 하나의 선들: 두 존재 사이 번개, 홀로 강림의 둘레 원과 남은 시간 호, 그린 여파 수, 격돌 열쇠
interface Clash {
  arc: Line
  ring: LineLoop
  progress: Line
  pulses: number
  key: string
}

// 여파 섬광 하나
interface Flash {
  mesh: Mesh
  start: number
}

// 싸움터 위치를 정할 때 필요한 값
export interface BeingAnchors {
  positions: Map<BodyId, Vector3>
  sunRadius: number
  mode: DistanceMode
  /** 태양이 보이는지 (블랙홀이면 가릴 해가 없음) */
  sunShining: boolean
}

// 태양계 장면이 쓰는 인터페이스
export interface BeingLayer {
  group: Group
  pickables: Mesh[]
  update(ctx: FrameContext, anchors: BeingAnchors): void
  target(sceneId: string): Target | null
  /** 하늘을 밝히는 섬광 세기 (0~1) */
  flash(): number
  dispose(): void
}

// 별·안개 점 재질
function makePointsMaterial(color: string) {
  return new ShaderMaterial({
    vertexShader: pointsVertex,
    fragmentShader: pointsFragment,
    uniforms: {
      uColor: { value: new Color(color) },
      uOpacity: { value: 0 },
      uPixelScale: { value: 500 },
      uPixelRatio: { value: 1 },
    },
    transparent: true,
    depthWrite: false,
    blending: AdditiveBlending,
  })
}

// 존재 하나의 물체 묶음을 만듦
function makeVisual(being: Being, group: Group, pickables: Mesh[]): Visual {
  const root = new Group()
  const figure = new Group()
  const lineGeometry = new BufferGeometry()
  lineGeometry.setAttribute(
    'position',
    new BufferAttribute(new Float32Array(MAX_LINE_VERTS * 3), 3),
  )
  // 처음에는 아무것도 그리지 않음
  lineGeometry.setDrawRange(0, 0)
  const lines = new LineSegments(
    lineGeometry,
    new LineBasicMaterial({
      color: being.color,
      transparent: true,
      opacity: 0,
      blending: AdditiveBlending,
      depthWrite: false,
    }),
  )
  lines.frustumCulled = false
  lines.renderOrder = 7
  const pointGeometry = new BufferGeometry()
  pointGeometry.setAttribute(
    'position',
    new BufferAttribute(new Float32Array(MAX_POINTS * 3), 3),
  )
  pointGeometry.setAttribute(
    'aSize',
    new BufferAttribute(new Float32Array(MAX_POINTS), 1),
  )
  pointGeometry.setAttribute(
    'aAlpha',
    new BufferAttribute(new Float32Array(MAX_POINTS), 1),
  )
  pointGeometry.setAttribute(
    'aTint',
    new BufferAttribute(new Float32Array(MAX_POINTS * 3).fill(1), 3),
  )
  const points = new Points(pointGeometry, makePointsMaterial(being.color))
  points.frustumCulled = false
  points.renderOrder = 7
  // 공허·동공을 가리는 검은 핵
  const core = new Mesh(
    new CircleGeometry(1, 40),
    new MeshBasicMaterial({
      color: '#000000',
      transparent: true,
      opacity: 0,
      depthWrite: false,
    }),
  )
  core.renderOrder = 6
  core.visible = false
  figure.add(core, lines, points)
  const aura = makeGlow(being.color, 1, 0)
  const pick = new Mesh(
    new SphereGeometry(1, 12, 8),
    new MeshBasicMaterial({ visible: false }),
  )
  // 고르면 `being:<존재 id>`
  pick.userData.id = beingSceneId(being.id)
  root.add(aura, figure, pick)
  group.add(root)
  pickables.push(pick)
  // 안개 입자 씨앗 (존재마다 같은 무늬: id 글자로 시드를 만듦)
  const random = seededRandom(
    [...being.id].reduce((h, c) => h * 31 + c.charCodeAt(0), 7) >>> 0,
  )
  const seeds = new Float32Array(HAZE * 6)
  for (let i = 0; i < HAZE; i++)
    seeds.set(
      [
        random(),
        random(),
        (random() - 0.5) * 0.09,
        (random() - 0.5) * 0.09,
        0.02 + random() * 0.08,
        0.012 + random() * 0.03,
      ],
      i * 6,
    )
  return {
    being,
    root,
    figure,
    lines,
    points,
    aura,
    core,
    pick,
    seeds,
    strokeCount: 0,
    radius: 1,
    opacity: 0,
    wanted: true,
    bodyMix: 0,
    facing: new Vector3(0, 0, 1),
    fell: false,
  }
}

/** 획 길이를 따라 위치 u(0~1)의 점 (두 꼭짓점 사이를 선형 보간) */
function along(stroke: number[], u: number, out: number[]) {
  const n = stroke.length / 3
  if (n < 2) {
    out[0] = stroke[0] ?? 0
    out[1] = stroke[1] ?? 0
    out[2] = stroke[2] ?? 0
    return
  }
  const f = u * (n - 1)
  const i = Math.min(n - 2, Math.floor(f))
  const k = f - i
  for (let c = 0; c < 3; c++)
    out[c] = stroke[i * 3 + c] * (1 - k) + stroke[(i + 1) * 3 + c] * k
}

// 임시 값
const tmpPoint = [0, 0, 0]
const hsl = new Color()

/** 그림을 버퍼에 옮김: 획 → 선분, 별, 획을 따라 흐르는 안개 */
function fill(visual: Visual, drawing: Drawing, t: number) {
  const linePos = visual.lines.geometry.attributes.position as BufferAttribute
  let v = 0
  // 획의 이웃한 두 점마다 선분 하나 (선분 묶음은 점 둘씩 짝을 지어 그림)
  for (const s of drawing.strokes) {
    const n = s.length / 3
    for (let i = 0; i < n - 1 && v < MAX_LINE_VERTS - 2; i++) {
      linePos.setXYZ(v++, s[i * 3], s[i * 3 + 1], s[i * 3 + 2])
      linePos.setXYZ(v++, s[i * 3 + 3], s[i * 3 + 4], s[i * 3 + 5])
    }
  }
  linePos.needsUpdate = true
  visual.lines.geometry.setDrawRange(0, v)

  const geo = visual.points.geometry
  const pos = geo.attributes.position as BufferAttribute
  const size = geo.attributes.aSize as BufferAttribute
  const alpha = geo.attributes.aAlpha as BufferAttribute
  const tint = geo.attributes.aTint as BufferAttribute
  // 획 끝과 몇 마디마다 별
  let p = 0
  for (const s of drawing.strokes) {
    const n = s.length / 3
    for (
      let i = 0;
      i < n && p < MAX_STARS;
      i += Math.max(1, Math.floor(n / 3))
    ) {
      pos.setXYZ(p, s[i * 3], s[i * 3 + 1], s[i * 3 + 2])
      size.setX(p, 0.045)
      alpha.setX(p, 0.9)
      tint.setXYZ(p, 1.3, 1.3, 1.3)
      p++
    }
  }
  // 그림이 따로 정한 별 [x, y, z, 크기] 넷씩
  for (let i = 0; i + 3 < drawing.stars.length && p < MAX_STARS; i += 4) {
    pos.setXYZ(p, drawing.stars[i], drawing.stars[i + 1], drawing.stars[i + 2])
    size.setX(p, 0.07 * drawing.stars[i + 3])
    alpha.setX(p, 1)
    tint.setXYZ(p, 1.6, 1.6, 1.6)
    p++
  }
  // 안개 입자
  const seeds = visual.seeds
  const strokes = drawing.strokes
  const cloud = drawing.cloud
  const colourful =
    visual.being.form === 'colour' || visual.being.form === 'globes'
  for (let i = 0; i < HAZE && p < MAX_POINTS; i++) {
    const s0 = seeds[i * 6]
    const u0 = seeds[i * 6 + 1]
    const jx = seeds[i * 6 + 2]
    const jy = seeds[i * 6 + 3]
    const speed = seeds[i * 6 + 4]
    const grain = seeds[i * 6 + 5]
    // 떼·구름: 저마다 다른 리사주 궤도로 맴돎
    if (cloud) {
      if (i >= cloud.count) break
      const a = u0 * 6.283 + t * cloud.swirl * (0.4 + speed * 8)
      const b = s0 * 6.283 + t * cloud.swirl * (0.3 + speed * 6)
      const r = cloud.spread * (0.25 + 0.75 * Math.sqrt(s0))
      pos.setXYZ(
        p,
        Math.sin(a) * r,
        Math.cos(b) * r * 0.75,
        Math.sin(a + b) * r * 0.3,
      )
      size.setX(p, grain * (visual.being.form === 'swarm' ? 0.8 : 1.6))
      alpha.setX(p, 0.55)
      // 획을 따라 흐르며 조금씩 흩어짐
    } else {
      if (strokes.length === 0) break
      const stroke = strokes[Math.floor(s0 * strokes.length) % strokes.length]
      along(stroke, (u0 + t * speed) % 1, tmpPoint)
      const wobble = Math.sin(t * 2 + i) * 0.01
      pos.setXYZ(
        p,
        tmpPoint[0] + jx + wobble,
        tmpPoint[1] + jy,
        tmpPoint[2] + jx * 0.5,
      )
      size.setX(p, grain)
      alpha.setX(p, 0.6)
    }
    // 이름 붙일 수 없는 빛깔: 입자마다 색이 천천히 바뀜
    if (colourful) {
      hsl.setHSL((u0 + t * 0.05 + s0 * 0.3) % 1, 0.7, 0.6)
      tint.setXYZ(p, hsl.r * 1.4, hsl.g * 1.4, hsl.b * 1.4)
    } else tint.setXYZ(p, 1, 1, 1)
    p++
  }
  // 채운 만큼만 그리고 GPU로 올림
  geo.setDrawRange(0, p)
  pos.needsUpdate = true
  size.needsUpdate = true
  alpha.needsUpdate = true
  tint.needsUpdate = true
  visual.strokeCount = strokes.length
}

// 임시 값: 카메라의 오른쪽·위, 카메라 쪽 방향, 원점, 바라보기 행렬·회전
const right = new Vector3()
const up = new Vector3()
const toCamera = new Vector3()
const origin = new Vector3()
const look = new Matrix4()
const turn = new Quaternion()

// 우주적 존재 층을 만듦
export function createBeingLayer(): BeingLayer {
  const group = new Group()
  const pickables: Mesh[] = []
  // 존재 id → 물체, 격돌 번호 → 선들, 여파 섬광들
  const visuals = new Map<string, Visual>()
  const clashes = new Map<number, Clash>()
  const flashes: Flash[] = []
  // 하늘 섬광 세기, 층을 정리했는지 (늦게 온 몸을 붙이지 않으려고)
  let skyFlash = 0
  let disposed = false

  // 해를 무는 원판 (태양 잠식): 해의 가운데 면에 놓고, 해 표면이 앞에 있는 자리에만 그려
  // (깊이 비교 GreaterDepth) 해 바깥 하늘은 가리지 않고 해만 초승달처럼 이지러지게 함
  const bite = new Mesh(
    new CircleGeometry(1, 48),
    new MeshBasicMaterial({
      color: '#05060a',
      transparent: true,
      opacity: 0.96,
      depthWrite: false,
      depthFunc: GreaterDepth,
    }),
  )
  bite.renderOrder = 4
  bite.visible = false
  // 먼 싸움터(은하 중심 쪽)의 하늘 빛
  const deepGlow = makeGlow('#c8a8ff', 1, 0, 0.5)
  deepGlow.visible = false
  group.add(bite, deepGlow)

  // 존재의 물체 (없으면 만듦)
  function visualOf(id: string): Visual {
    let v = visuals.get(id)
    if (!v) {
      const visual = makeVisual(BEING_BY_ID[id], group, pickables)
      visuals.set(id, visual)
      // 3D 몸은 따로 받아 오면 붙임 (그동안·실패하면 별자리 그림). 그사이 사라졌으면 버림
      loadBodies()
        .then((m) => m.createBody(visual.being))
        .then((body) => {
          if (!body) return
          if (disposed || visuals.get(id) !== visual) {
            body.dispose()
            return
          }
          visual.body = body
          visual.root.add(body.object)
        })
        .catch(() => {})
      v = visual
    }
    return v
  }

  // 격돌의 선들 (없으면 만듦). 같은 번호라도 시작 시각이 다르면(처음으로·불러오기) 새로
  function clashOf(battle: Battle): Clash {
    let c = clashes.get(battle.id)
    const key = `${battle.id}:${battle.startYear}`
    if (c && c.key !== key) {
      removeClash(battle.id)
      c = undefined
    }
    if (!c) {
      const arc = new Line(
        new BufferGeometry(),
        new LineBasicMaterial({
          color: '#e8f0ff',
          transparent: true,
          opacity: 0,
          blending: AdditiveBlending,
          depthWrite: false,
        }),
      )
      const ring = new LineLoop(
        new BufferGeometry(),
        new LineBasicMaterial({
          color: '#ffffff',
          transparent: true,
          opacity: 0,
          depthWrite: false,
        }),
      )
      const progress = new Line(
        new BufferGeometry(),
        new LineBasicMaterial({
          color: '#ff9a9a',
          transparent: true,
          opacity: 0,
          depthWrite: false,
        }),
      )
      for (const o of [arc, ring, progress]) {
        o.frustumCulled = false
        group.add(o)
      }
      c = {
        arc,
        ring,
        progress,
        // 이미 지난 여파는 섬광 없이 넘어감
        pulses: battle.pulses.filter((p) => p.done).length,
        key,
      }
      clashes.set(battle.id, c)
    }
    return c
  }

  // 격돌의 선들을 치움
  function removeClash(id: number) {
    const c = clashes.get(id)
    if (!c) return
    for (const o of [c.arc, c.ring, c.progress]) {
      group.remove(o)
      disposeObject(o)
    }
    clashes.delete(id)
  }

  // 여파 섬광 하나를 더함
  function addFlash(at: Vector3, color: string, size: number, now: number) {
    const mesh = makeGlow(color, size, 1.6, 1)
    mesh.position.copy(at)
    group.add(mesh)
    flashes.push({ mesh, start: now })
  }

  /** 격돌의 두 존재를 화면에서 나란히 (카메라 오른쪽으로 벌려) 놓음 */
  function place(
    battle: Battle,
    world: WorldState,
    ctx: FrameContext,
    anchors: BeingAnchors,
  ) {
    const center = siteCenter(battle.site, anchors)
    const scale = SITE_SCALE[battle.site]
    const over = battle.status === 'over'
    const ids = [battle.a, battle.b].filter(Boolean) as string[]
    // 끝난 격돌은 이긴 쪽만
    const shown = over ? ids.filter((id) => id === battle.winner) : ids
    const radii = ids.map(
      (id) => BASE_RADIUS * (BEING_BY_ID[id].size ?? 1) * scale,
    )
    // 카메라의 오른쪽·위 방향 (카메라 행렬의 첫째·둘째 열)
    right.setFromMatrixColumn(ctx.camera.matrixWorld, 0)
    up.setFromMatrixColumn(ctx.camera.matrixWorld, 1)
    toCamera.subVectors(ctx.camera.position, center).normalize()
    // 두 존재 사이 간격 (두 반지름 합의 62%씩 좌우로)
    const gap = ids.length === 2 ? (radii[0] + radii[1]) * 0.62 : 0
    const t = ctx.reducedMotion ? 0 : ctx.elapsed
    ids.forEach((id, k) => {
      // 진 쪽: 쓰러지며 사라짐
      if (!shown.includes(id)) {
        const v = visuals.get(id)
        if (v && !v.fell) {
          v.fell = true
          v.body?.fall()
        }
        return
      }
      // 쓰러지던 존재가 다시 나오면 새 몸으로
      if (visuals.get(id)?.fell) removeVisual(id)
      const v = visualOf(id)
      v.wanted = true
      v.radius = radii[k]
      const side = ids.length === 2 ? (k === 0 ? -1 : 1) : 0
      // 위아래로 천천히 흔들림
      const bob = Math.sin(t * 0.6 + k * 2) * 0.06 * v.radius
      v.root.position
        .copy(center)
        .addScaledVector(right, side * gap)
        .addScaledVector(up, bob)
      // 서로를 보되 3/4쯤 이쪽으로 돌아 모습이 잘 보이게, 홀로면 비스듬히 이쪽을 봄
      if (side !== 0 && !over)
        v.facing
          .copy(right)
          .multiplyScalar(-side * 0.8)
          .addScaledVector(toCamera, 0.6)
      else
        v.facing
          .copy(toCamera)
          .multiplyScalar(0.75)
          .addScaledVector(right, 0.66)
      v.facing.normalize()
    })

    const clash = clashOf(battle)
    // 여파가 터질 때마다 섬광
    const done = battle.pulses.filter((p) => p.done).length
    if (done > clash.pulses && !ctx.reducedMotion) {
      const actor = battle.pulses.filter((p) => p.done).at(-1)?.actor
      const actorId = actor === 'b' && battle.b ? battle.b : battle.a
      const v = visuals.get(actorId)
      // 여파를 터뜨린 쪽이 덮침
      v?.body?.strike()
      const at = v ? v.root.position.clone().lerp(center, 0.5) : center
      addFlash(at, BEING_BY_ID[actorId].color, radii[0] * 2.6, ctx.elapsed)
      skyFlash = Math.max(skyFlash, battle.site === 'deep' ? 1 : 0.45)
    }
    clash.pulses = done
    // 두 존재 사이의 번개 선 (1/12초마다 모양이 바뀜)
    const a = visuals.get(battle.a)
    const b = battle.b ? visuals.get(battle.b) : undefined
    const arcMat = clash.arc.material as LineBasicMaterial
    if (a && b && !over) {
      const random = seededRandom(Math.floor(ctx.elapsed * 12) + battle.id)
      const pts: Vector3[] = []
      const from = a.root.position
      const to = b.root.position
      const span = from.distanceTo(to)
      for (let i = 0; i <= 16; i++) {
        const p = from.clone().lerp(to, i / 16)
        if (i > 0 && i < 16 && !ctx.reducedMotion)
          p.addScaledVector(up, (random() - 0.5) * span * 0.12)
        pts.push(p)
      }
      setLine(clash.arc, pts)
      arcMat.opacity = ctx.reducedMotion
        ? 0.25
        : 0.25 + 0.45 * Math.abs(Math.sin(ctx.elapsed * 7 + battle.id))
    } else arcMat.opacity = 0
    // 홀로 강림: 둘레의 원과 재앙까지 남은 시간 (12시 방향에서 시계 방향으로 줄어드는 호)
    const ringMat = clash.ring.material as LineBasicMaterial
    const progMat = clash.progress.material as LineBasicMaterial
    if (!battle.b && !over && a) {
      const r = a.radius * 1.35
      const turn = t * 0.2
      const ring: Vector3[] = []
      const prog: Vector3[] = []
      const share = clamp(
        (world.year - battle.startYear) / (battle.endYear - battle.startYear),
        0,
        1,
      )
      for (let i = 0; i < 64; i++) {
        const ang = (i / 64) * Math.PI * 2 + turn
        ring.push(
          a.root.position
            .clone()
            .addScaledVector(right, Math.cos(ang) * r)
            .addScaledVector(up, Math.sin(ang) * r),
        )
      }
      for (let i = 0; i <= 48; i++) {
        const ang = Math.PI / 2 - (i / 48) * share * Math.PI * 2
        prog.push(
          a.root.position
            .clone()
            .addScaledVector(right, Math.cos(ang) * r * 1.08)
            .addScaledVector(up, Math.sin(ang) * r * 1.08),
        )
      }
      setLine(clash.ring, ring)
      setLine(clash.progress, prog)
      ringMat.opacity = 0.35
      progMat.opacity = 0.75
    } else {
      ringMat.opacity = 0
      progMat.opacity = 0
    }
    // 성간 우주 싸움터는 하늘 빛을 더함
    if (battle.site === 'deep' && !over) {
      deepGlow.visible = true
      deepGlow.position.copy(center)
      deepGlow.scale.setScalar(radii[0] * 6)
      ;(deepGlow.material as ShaderMaterial).uniforms.uIntensity.value = 0.35
      faceCamera(deepGlow, ctx.camera)
    }
  }

  // 존재 하나를 치움
  function removeVisual(id: string) {
    const v = visuals.get(id)
    if (!v) return
    group.remove(v.root)
    // 3D 몸은 모델 틀과 모양을 함께 쓰므로 몸이 스스로 정리함
    if (v.body) {
      v.root.remove(v.body.object)
      v.body.dispose()
    }
    disposeObject(v.root)
    pickables.splice(pickables.indexOf(v.pick), 1)
    visuals.delete(id)
  }

  return {
    group,
    pickables,
    // 한 프레임
    update(ctx, anchors) {
      const world = ctx.world
      // 일단 모두 "필요 없음"으로 두고, 지금 격돌에 나오는 존재만 다시 표시
      for (const v of visuals.values()) v.wanted = false
      deepGlow.visible = false
      // 벌어지는 격돌과 여운 기간이 남은 격돌
      const battles = world.battles.filter(
        (b) =>
          b.status === 'raging' ||
          world.year - b.endYear < BATTLE_AFTERGLOW_YEARS,
      )
      for (const battle of battles) place(battle, world, ctx, anchors)
      for (const id of [...clashes.keys()])
        if (!battles.some((b) => b.id === id)) removeClash(id)

      const t = ctx.reducedMotion ? 0 : ctx.elapsed
      // 장면 길이 1이 화면 몇 픽셀인지 (점 크기용)
      const pixelScale =
        (ctx.height / 2) * ctx.camera.projectionMatrix.elements[5]
      // 존재마다. [...map]으로 복사해 돌면 도는 중에 지워도 안전
      for (const [id, v] of [...visuals]) {
        // 나타날 때·사라질 때 1초 남짓 흐려지거나 밝아짐 (쓰러질 때는 천천히)
        const step = ctx.reducedMotion ? 1 : ctx.dt * (v.fell ? 0.5 : 1.2)
        v.opacity = clamp(v.opacity + (v.wanted ? step : -step), 0, 1)
        if (!v.wanted && v.opacity <= 0) {
          removeVisual(id)
          continue
        }
        // 3D 몸이 오면 별자리 그림에서 몸으로 천천히 넘어감
        if (v.body)
          v.bodyMix = ctx.reducedMotion
            ? 1
            : clamp(v.bodyMix + ctx.dt * 1.2, 0, 1)
        // 별자리 그림의 불투명도 (몸으로 넘어갈수록 옅어짐)
        const sketch = v.opacity * (1 - v.bodyMix)
        v.figure.visible = sketch > 0
        if (v.figure.visible) {
          // 이번 시각의 그림을 계산해 버퍼에 옮김 (화면 평면 그림은 카메라를 보게, 입체 그림은 조금 기울임)
          const drawing = drawBeing(
            v.being.form,
            v.being.shape ?? {},
            t + id.length,
          )
          fill(v, drawing, t)
          v.figure.scale.setScalar(v.radius)
          if (drawing.space === 'screen') faceCamera(v.figure, ctx.camera)
          else v.figure.rotation.set(0.35, 0, 0)
          ;(v.lines.material as LineBasicMaterial).opacity = 0.85 * sketch
          const pm = (v.points.material as ShaderMaterial).uniforms
          pm.uOpacity.value = sketch
          pm.uPixelScale.value = pixelScale * v.radius
          pm.uPixelRatio.value = ctx.pixelRatio
          v.core.visible = Boolean(drawing.core)
          if (drawing.core) {
            v.core.scale.setScalar(drawing.core)
            ;(v.core.material as MeshBasicMaterial).opacity = 0.92 * sketch
          }
        }
        // 3D 몸: 크기, 바라볼 쪽으로 천천히 돎(+Z가 앞), 몸의 움직임 진행
        if (v.body) {
          const object = v.body.object
          object.scale.setScalar(v.radius)
          up.setFromMatrixColumn(ctx.camera.matrixWorld, 1)
          look.lookAt(v.facing, origin, up)
          turn.setFromRotationMatrix(look)
          if (v.bodyMix === 0 || ctx.reducedMotion) object.quaternion.copy(turn)
          else object.quaternion.slerp(turn, 1 - Math.exp(-ctx.dt * 2.5))
          v.body.update({
            dt: ctx.dt,
            time: t,
            opacity: v.opacity * v.bodyMix,
            reducedMotion: ctx.reducedMotion,
            camera: ctx.camera,
            pixelScale,
            pixelRatio: ctx.pixelRatio,
          })
        }
        // 빛무리는 몸이 나타날수록 옅게
        v.aura.scale.setScalar(v.radius * 3.2)
        const glow = (v.aura.material as ShaderMaterial).uniforms
        glow.uIntensity.value = 0.45 * v.opacity * (1 - 0.35 * v.bodyMix)
        glow.uTime.value = ctx.elapsed
        faceCamera(v.aura, ctx.camera)
        v.pick.scale.setScalar(v.radius * 0.9)
      }

      // 여파 섬광: 커지며 옅어지다 1.4초 뒤 지움 (처음 크기는 userData.base에 기억)
      for (let i = flashes.length - 1; i >= 0; i--) {
        const f = flashes[i]
        const k = (ctx.elapsed - f.start) / 1.4
        if (k > 1) {
          group.remove(f.mesh)
          disposeObject(f.mesh)
          flashes.splice(i, 1)
          continue
        }
        f.mesh.scale.setScalar(
          (f.mesh.userData.base ??= f.mesh.scale.x) * (0.4 + k),
        )
        ;(f.mesh.material as ShaderMaterial).uniforms.uIntensity.value =
          1.6 * (1 - k) ** 1.5
        faceCamera(f.mesh, ctx.camera)
      }
      // 하늘 섬광은 0.6초 남짓에 걸쳐 잦아듦
      skyFlash *= Math.exp(-ctx.dt / 0.6)

      // 태양 잠식: 해 가운데 면에 검은 원판을 비껴 놓아 이지러진 모습으로 (많이 먹힐수록 가운데로)
      const dim = world.solarDim
      bite.visible = anchors.sunShining && dim > 0.01
      if (bite.visible) {
        right.setFromMatrixColumn(ctx.camera.matrixWorld, 0)
        const r = anchors.sunRadius
        bite.position
          .set(0, 0, 0)
          .addScaledVector(right, r * 2 * (1 - Math.sqrt(dim)))
        bite.scale.setScalar(r * 1.02)
        faceCamera(bite, ctx.camera)
      }
    },
    // `being:<id>` → 존재의 위치와 크기 (사라지는 중이면 없음)
    target(sceneId) {
      const id = beingIdOf(sceneId)
      const v = id ? visuals.get(id) : undefined
      if (!v || !v.wanted) return null
      return { position: v.root.position.clone(), radius: v.radius * 1.2 }
    },
    flash: () => skyFlash,
    dispose() {
      disposed = true
      for (const id of [...visuals.keys()]) removeVisual(id)
      for (const id of [...clashes.keys()]) removeClash(id)
      for (const f of flashes) disposeObject(f.mesh)
      disposeObject(group)
    },
  }
}
