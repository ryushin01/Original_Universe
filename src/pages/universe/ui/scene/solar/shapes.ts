/**
 * 작은 천체(혜성 핵·소행성)의 울퉁불퉁한 모양입니다.
 * 실제 모양 모델(아포피스 레이더 모델, 핼리 Stooke 모델: shapeData.ts)은 따로 불러와 바꿔 끼우고,
 * 그 전에는 탐사·레이더로 알려진 크기 비율에 맞춰 공을 늘이고 허리를 잘록하게(두 덩이가 붙은 땅콩 모양)
 * 한 뒤 시드로 정한 언덕과 충돌구를 더한 근사 모양을 그립니다. 시드가 같으면 모양도 같습니다.
 */
import { BufferAttribute, BufferGeometry, SphereGeometry } from 'three'
import { mergeVertices } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import { seededRandom } from '@/shared/lib'
import type { BodyId } from '../../../model/solar/bodies'
import type { PackedGrid, PackedMesh, PackedShape } from './shapeData'

/** 근사 모양의 설정 */
export interface ShapeSpec {
  /** 축 비율 (x가 가장 긴 축) */
  axes: [number, number, number]
  /** 허리 잘록함 (0이면 타원체, 클수록 두 덩이가 뚜렷한 땅콩 모양) */
  waist: number
  /** 언덕 수와 최대 높이 (반지름 비율) */
  bumps: number
  bumpHeight: number
  /** 충돌구 수와 최대 깊이 (반지름 비율) */
  craters: number
  craterDepth: number
  // 난수 시드
  seed: number
}

/** 근사 모양을 쓰는 천체 */
export const SHAPES: Partial<Record<BodyId, ShapeSpec>> = {
  // 핼리 혜성 핵: 약 15×8×8 km의 땅콩 모양 (조토·베가 탐사선, 1986)
  halley: {
    axes: [1, 0.56, 0.5],
    waist: 0.24,
    bumps: 22,
    bumpHeight: 0.1,
    craters: 9,
    craterDepth: 0.07,
    seed: 1986,
  },
  // 아포피스: 약 450×370 m의 길쭉한 모양, 두 덩이가 붙은 모양일 수 있음 (레이더 관측)
  apophis: {
    axes: [1, 0.8, 0.7],
    waist: 0.14,
    bumps: 18,
    bumpHeight: 0.09,
    craters: 10,
    craterDepth: 0.08,
    seed: 2029,
  },
}

// 숫자 세 개짜리 벡터
type Vec = [number, number, number]

// 길이 1로 (길이가 0이면 1로 나눠 그대로 둠)
const normalized = (v: Vec): Vec => {
  const l = Math.hypot(v[0], v[1], v[2]) || 1
  return [v[0] / l, v[1] / l, v[2] / l]
}

/** 시드 난수로 고른 방향 (구면 위에 고르게 퍼지는 분포) */
const randomDirection = (random: () => number): Vec => {
  const z = random() * 2 - 1
  const a = random() * Math.PI * 2
  const s = Math.sqrt(1 - z * z)
  return [s * Math.cos(a), s * Math.sin(a), z]
}

/**
 * 방향(단위 벡터)마다의 반지름 배율을 돌려주는 함수를 만듦: 언덕과 충돌구.
 * 함수를 돌려주는 함수라, 언덕·충돌구 목록은 한 번만 만들고 꼭짓점마다 다시 씁니다 (클로저)
 */
function reliefOf(spec: ShapeSpec): (dir: Vec) => number {
  const random = seededRandom(spec.seed)
  const bumps = Array.from({ length: spec.bumps }, () => ({
    center: randomDirection(random),
    // 너비 (라디안)와 높이 (낮은 곳도 섞음)
    width: 0.3 + random() * 0.6,
    height: spec.bumpHeight * (random() * 1.6 - 0.6),
  }))
  const craters = Array.from({ length: spec.craters }, () => ({
    center: randomDirection(random),
    radius: 0.15 + random() * 0.3,
    depth: spec.craterDepth * (0.5 + random() * 0.5),
  }))
  return (dir) => {
    let k = 1
    // 언덕: 가운데에서 멀어질수록 낮아지는 종 모양 (가우스 곡선)
    for (const b of bumps) {
      const d =
        1 - (dir[0] * b.center[0] + dir[1] * b.center[1] + dir[2] * b.center[2])
      // 1 − cos θ ≈ θ²/2 라서 각도를 직접 구하지 않고 내적만으로 계산
      k += b.height * Math.exp(-d / ((b.width * b.width) / 2))
    }
    // 충돌구: 그릇 모양으로 파이고 가장자리는 살짝 솟음
    for (const c of craters) {
      const cos =
        dir[0] * c.center[0] + dir[1] * c.center[1] + dir[2] * c.center[2]
      const t = Math.acos(Math.min(1, Math.max(-1, cos))) / c.radius
      if (t < 1) k -= c.depth * (1 - t * t)
      k += c.depth * 0.35 * Math.exp(-(((t - 1) / 0.22) ** 2))
    }
    return k
  }
}

/**
 * 모양 메시: 가장 먼 점이 반지름 1이 되게 맞춤 (공 대신 넣어도 크기가 같게).
 * 꼭짓점을 합쳐 매끈한 법선을 씀 (uv는 쓰지 않음: 작은 천체는 텍스처 없이 잡음으로 칠함).
 */
export function makeShapeGeometry(
  spec: ShapeSpec,
  segments = 64,
): BufferGeometry {
  // 공에서 시작해 uv·법선을 지우고, 같은 자리의 꼭짓점을 하나로 합침
  const sphere = new SphereGeometry(1, segments, segments / 2)
  sphere.deleteAttribute('uv')
  sphere.deleteAttribute('normal')
  const geometry = mergeVertices(sphere, 1e-6)
  sphere.dispose()
  const relief = reliefOf(spec)
  const [ax, ay, az] = spec.axes
  const pos = geometry.getAttribute('position') as BufferAttribute
  let far = 0
  // 꼭짓점마다: 방향을 구해 축 비율로 늘이고, 허리를 조이고, 언덕·충돌구를 곱함
  for (let i = 0; i < pos.count; i++) {
    const dir = normalized([pos.getX(i), pos.getY(i), pos.getZ(i)])
    const x = dir[0] * ax
    // 가운데(x≈0)를 잘록하게
    const pinch = 1 - spec.waist * Math.exp(-((x / (ax * 0.42)) ** 2))
    const k = relief(dir)
    const p: Vec = [x * k, dir[1] * ay * pinch * k, dir[2] * az * pinch * k]
    pos.setXYZ(i, p[0], p[1], p[2])
    far = Math.max(far, Math.hypot(p[0], p[1], p[2]))
  }
  // 가장 먼 점이 1이 되게 줄이고, 법선과 경계 구를 다시 계산
  geometry.scale(1 / far, 1 / far, 1 / far)
  geometry.computeVertexNormals()
  geometry.computeBoundingSphere()
  return geometry
}

// base64 글자 → 바이트 배열 (atob는 base64를 푼 문자열을 돌려줌)
const fromBase64 = (text: string) =>
  Uint8Array.from(atob(text), (c) => c.charCodeAt(0)).buffer

/** 메시 형식(아포피스): 16비트 정수(−32767~32767) 좌표를 −1~1로 되돌리고 삼각형 번호는 그대로 씀 */
function meshArrays(packed: PackedMesh) {
  const raw = new Int16Array(fromBase64(packed.positions))
  return {
    positions: Float32Array.from(raw, (v) => v / 32767),
    indices: new Uint16Array(fromBase64(packed.indices)),
  }
}

// 핼리 격자: 경도 0°~355°(72칸), 위도 −85°~85°(35줄), 5° 간격. 남극·북극에 꼭짓점이 하나씩 더 있음
const GRID_LONS = 72
const GRID_LATS = 35
const GRID_STEP = (5 * Math.PI) / 180

/**
 * 격자 형식(핼리): 반지름만 담겨 있으므로 경위도에서 꼭짓점을 만들고, 규칙적인 격자라 삼각형도 여기서 짭니다.
 * 꼭짓점 순서는 생성 스크립트(`scripts/build-shapes.mjs`)의 반지름 순서와 같아야 합니다(남극, 위도 줄마다 경도 순, 북극).
 */
function gridArrays(packed: PackedGrid) {
  const radii = new Uint16Array(fromBase64(packed.radii))
  const positions = new Float32Array(radii.length * 3)
  // i번째 꼭짓점: 반지름(0~65535 → 0~1)을 경위도 방향으로 놓고, 천체 좌표(x, y, z)를 장면 좌표(x, z, −y)로 돌림
  const put = (i: number, lon: number, lat: number) => {
    const r = radii[i] / 65535
    positions[3 * i] = r * Math.cos(lat) * Math.cos(lon)
    positions[3 * i + 1] = r * Math.sin(lat)
    positions[3 * i + 2] = -r * Math.cos(lat) * Math.sin(lon)
  }
  put(0, 0, -Math.PI / 2)
  for (let row = 0; row < GRID_LATS; row++)
    for (let col = 0; col < GRID_LONS; col++)
      put(1 + row * GRID_LONS + col, col * GRID_STEP, (row - 17) * GRID_STEP)
  const north = radii.length - 1
  put(north, 0, Math.PI / 2)
  // 경도는 한 바퀴 돌아 0°로 이어지므로 col % 72로 마지막 칸과 첫 칸을 붙임
  const id = (row: number, col: number) =>
    1 + row * GRID_LONS + (col % GRID_LONS)
  const faces: number[] = []
  // 남극 부채꼴 → 위도 줄 사이 사각형마다 삼각형 둘 → 북극 부채꼴
  for (let c = 0; c < GRID_LONS; c++) faces.push(0, id(0, c + 1), id(0, c))
  for (let r = 0; r < GRID_LATS - 1; r++)
    for (let c = 0; c < GRID_LONS; c++)
      faces.push(
        ...[id(r, c), id(r, c + 1), id(r + 1, c + 1)],
        ...[id(r, c), id(r + 1, c + 1), id(r + 1, c)],
      )
  for (let c = 0; c < GRID_LONS; c++)
    faces.push(north, id(GRID_LATS - 1, c), id(GRID_LATS - 1, c + 1))
  return { positions, indices: Uint16Array.from(faces) }
}

/** 실제 모양 모델을 메시로 풂: 가장 먼 점이 반지름 1, 면이 바깥을 보게(부피가 음수면 감는 방향을 뒤집음) */
export function decodeShape(packed: PackedShape): BufferGeometry {
  // 반지름만 담긴 격자(핼리)인지, 꼭짓점·삼각형을 담은 메시(아포피스)인지에 따라 푸는 법이 다름
  const { positions, indices } =
    'radii' in packed ? gridArrays(packed) : meshArrays(packed)
  // 삼각형마다 원점과 이루는 사면체의 부피(부호 있음)를 더하면 메시의 부피가 됩니다
  let volume = 0
  for (let f = 0; f < indices.length; f += 3) {
    const [a, b, c] = [indices[f], indices[f + 1], indices[f + 2]].map((i) => [
      positions[3 * i],
      positions[3 * i + 1],
      positions[3 * i + 2],
    ])
    volume +=
      a[0] * (b[1] * c[2] - b[2] * c[1]) -
      a[1] * (b[0] * c[2] - b[2] * c[0]) +
      a[2] * (b[0] * c[1] - b[1] * c[0])
  }
  // 음수면 면이 안쪽을 보고 있으므로 삼각형의 두 꼭짓점 순서를 바꿈
  if (volume < 0)
    for (let f = 0; f < indices.length; f += 3)
      [indices[f + 1], indices[f + 2]] = [indices[f + 2], indices[f + 1]]
  const geometry = new BufferGeometry()
  geometry.setAttribute('position', new BufferAttribute(positions, 3))
  geometry.setIndex(new BufferAttribute(indices, 1))
  geometry.computeVertexNormals()
  geometry.computeBoundingSphere()
  return geometry
}

/** 실제 모양 모델 불러오기 (동적 import로 따로 나눈 조각이라 첫 화면을 무겁게 하지 않음) */
export async function loadRealShape(
  id: BodyId,
): Promise<BufferGeometry | null> {
  const { SHAPE_DATA } = await import('./shapeData')
  const packed = (SHAPE_DATA as Partial<Record<BodyId, PackedShape>>)[id]
  return packed ? decodeShape(packed) : null
}
