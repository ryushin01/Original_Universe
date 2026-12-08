/**
 * 작은 천체 실제 모양 모델 만들기: `pnpm shapes <아포피스 OBJ> <핼리 TAB>`
 *
 * NASA PDS 자료실은 사람 확인 때문에 자동으로 받을 수 없어서, 브라우저로 받아 푼 파일을 넘깁니다.
 * - 아포피스: gbo.ast-apophis.jpl.radar.shape_model_v1.0 묶음의 `data/apophis_v233s7.obj`
 *   (레이더 모양 모델, 꼭짓점 2000·면 3996, km, DOI 10.26033/ydyq-5756)
 * - 핼리 혜성 핵: small_bodies.stooke.shape-models 묶음의 `data/1682q1halley.tab`
 *   (경도·위도 5° 간격 반지름 km, Stooke·Abergel, DOI 10.26033/yt84-5y91)
 *
 * 아포피스는 천체 고정 좌표(x: 경도 0°, y: 동경 90°, z: 북극)를 장면 좌표(x, z, −y)로 돌리고, 가장 먼 점이
 * 반지름 1이 되게 맞춰 16비트 정수 꼭짓점·삼각형으로, 핼리는 격자 반지름만 16비트로 줄여
 * base64로 `src/pages/universe/ui/scene/solar/shapeData.ts`에 씁니다(1.16.2부터 핼리는 반지름만 담아 7배쯤 작음).
 */
import { readFile, writeFile } from 'node:fs/promises'

const [objPath, tabPath] = process.argv.slice(2)
if (!objPath || !tabPath)
  throw new Error(
    '쓰는 법: pnpm shapes <apophis_v233s7.obj> <1682q1halley.tab>',
  )

/** OBJ의 v·f 줄 (면은 1부터 세는 번호, 삼각형만) */
async function readObj(file) {
  const vertices = []
  const faces = []
  for (const line of (await readFile(file, 'utf8')).split('\n')) {
    const [kind, ...rest] = line.trim().split(/\s+/)
    if (kind === 'v') vertices.push(rest.slice(0, 3).map(Number))
    else if (kind === 'f') {
      const ids = rest.map((t) => Number(t.split('/')[0]) - 1)
      if (ids.length !== 3) throw new Error(`삼각형이 아닌 면: ${line}`)
      faces.push(ids)
    }
  }
  return { vertices, faces }
}

/**
 * 경도·위도 격자 반지름 표 → 꼭짓점 순서대로 늘어놓은 반지름(남극, 위도 −85°~85° 5° 간격 × 경도 0°~355°, 북극).
 * 격자는 규칙적이라 삼각형 번호는 화면 코드(`shapes.ts`의 gridMesh)가 직접 만들고, 여기서는 반지름만 담습니다.
 */
async function readGrid(file) {
  const radius = new Map()
  for (const line of (await readFile(file, 'utf8')).split('\n')) {
    const [lon, lat, r] = line.trim().split(/\s+/).map(Number)
    if (Number.isFinite(r)) radius.set(`${lon % 360},${lat}`, r)
  }
  const at = (lon, lat) => {
    const r = radius.get(`${lon},${lat}`)
    if (r === undefined) throw new Error(`반지름 없음: ${lon}, ${lat}`)
    return r
  }
  const radii = [at(0, -90)]
  for (let lat = -85; lat <= 85; lat += 5)
    for (let lon = 0; lon < 360; lon += 5) radii.push(at(lon, lat))
  radii.push(at(0, 90))
  return radii
}

/** 반지름 격자: 가장 먼 점을 1로 맞춰 부호 없는 16비트로 줄임 (꼭짓점·삼각형을 담는 것보다 7배쯤 작음) */
function packGrid(radii) {
  const far = Math.max(...radii)
  const values = Uint16Array.from(radii, (r) => Math.round((r / far) * 65535))
  return {
    radii: Buffer.from(values.buffer).toString('base64'),
    sizeKm: Math.round(far * 2 * 1000) / 1000,
  }
}

/** 장면 좌표로 돌려 가장 먼 점을 1로 맞추고 16비트로 줄임 */
function pack({ vertices, faces }) {
  const far = Math.max(...vertices.map((v) => Math.hypot(...v)))
  const positions = new Int16Array(vertices.length * 3)
  vertices.forEach(([x, y, z], i) => {
    positions[3 * i] = Math.round((x / far) * 32767)
    positions[3 * i + 1] = Math.round((z / far) * 32767)
    positions[3 * i + 2] = Math.round((-y / far) * 32767)
  })
  const indices = Uint16Array.from(faces.flat())
  return {
    positions: Buffer.from(positions.buffer).toString('base64'),
    indices: Buffer.from(indices.buffer).toString('base64'),
    sizeKm: Math.round(far * 2 * 1000) / 1000,
  }
}

const apophis = pack(await readObj(objPath))
const halley = packGrid(await readGrid(tabPath))
const out = `/**
 * 작은 천체의 실제 모양 모델 (\`pnpm shapes\`가 만든 파일, 손으로 고치지 않음).
 * 장면 좌표(x: 경도 0°, y: 북극, z: 서경 90°)이고 가장 먼 점이 1입니다. 모두 base64입니다.
 * - 아포피스(메시): 16비트 정수 꼭짓점과 삼각형 번호
 * - 핼리(격자): 5° 경위도 격자의 반지름만(16비트). 꼭짓점·삼각형은 shapes.ts가 만듦
 * - 아포피스: NASA PDS 레이더 모양 모델 (Brozović 외 2018, Lawrence·Benner, DOI 10.26033/ydyq-5756)
 * - 핼리 혜성 핵: Giotto·Vega 영상으로 만든 Stooke·Abergel 모양 모델 (DOI 10.26033/yt84-5y91)
 */
export interface PackedMesh {
  positions: string
  indices: string
  /** 가장 먼 두 점 사이 거리의 어림 (km, 가장 먼 점 반지름 × 2) */
  sizeKm: number
}

export interface PackedGrid {
  radii: string
  /** 가장 먼 두 점 사이 거리의 어림 (km, 가장 먼 점 반지름 × 2) */
  sizeKm: number
}

export type PackedShape = PackedMesh | PackedGrid

export const SHAPE_DATA: { apophis: PackedMesh; halley: PackedGrid } = ${JSON.stringify({ apophis, halley }, null, 2)}
`
await writeFile('src/pages/universe/ui/scene/solar/shapeData.ts', out)
console.log(
  `만듦 shapeData.ts: 아포피스 ${apophis.sizeKm} km, 핼리 ${halley.sizeKm} km`,
)
