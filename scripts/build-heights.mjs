/**
 * 실제 고도 자료로 높이 지도 만들기: `pnpm heights` (일부만: `pnpm heights moon`)
 *
 * 표면 굴곡(셰이더의 uBump)에 쓰는 1024×512 흑백 WebP(`public/textures/<이름>-height.webp`)를 만듭니다.
 * 밝을수록 높고, 가장 낮은 곳이 0·가장 높은 곳이 255입니다. 지구는 바다 밑을 0으로 눌러 육지 지형만 남깁니다.
 * 표면 사진과 같게 왼쪽 끝이 경도 180°(가운데가 0°)가 되도록 돌립니다.
 * 필요: libwebp의 `cwebp` (macOS: `brew install webp`). 받은 원본은 메모리에서만 다룹니다(HEIGHTS_DIR로 미리 받은 파일을 쓸 수 있음).
 *
 * - 달: LRO LOLA 고도 (NASA SVS CGI Moon Kit `ldem_4.tif`, 4픽셀/도, km, 32비트 실수 TIFF, 가운데가 경도 0°)
 * - 화성: MGS MOLA MEGDR (PDS `megt90n000cb.img`, 4픽셀/도, m, 16비트 빅엔디언, 왼쪽 끝이 경도 0°)
 * - 지구: NOAA ETOPO5 (5분 격자, m, 16비트 빅엔디언, 왼쪽 끝이 경도 0°)
 * - 수성: MESSENGER USGS DEM (665 m/픽셀, 23040×11520, 16비트 정수 TIFF, 약 530 MB)
 * - 세레스: Dawn HAMO DTM (DLR, 60픽셀/도, 21600×10800, 16비트 정수 TIFF, 약 470 MB)
 *   두 TIFF의 좌표 태그는 왼쪽 끝을 −180°로 적고 있지만, 실제 자료는 표면 사진과 반 바퀴 어긋나 있어 돌려 맞춥니다
 *   (세레스는 사진의 가장 밝은 점이 오카토르 자리(북위 20°·동경 239°)에 있어 사진이 맞음을 확인)
 *   두 원본은 너무 커서 통째로 풀지 않고, 읽으면서 바로 1024×512로 평균 냅니다
 *
 * 출처는 docs/data-sources.md에 있습니다.
 */
import { execFileSync } from 'node:child_process'
import { existsSync } from 'node:fs'
import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import path from 'node:path'

const W = 1024
const H = 512

/** @type {Record<string, { url: string, read: (bytes: Buffer) => { w: number, h: number, z: Float32Array }, roll: number, floor?: number }>} */
const SOURCES = {
  moon: {
    url: 'https://svs.gsfc.nasa.gov/vis/a000000/a004700/a004720/ldem_4.tif',
    read: readFloatTiff,
    roll: 0,
  },
  mars: {
    url: 'https://pds-geosciences.wustl.edu/mgs/mgs-m-mola-5-megdr-l3-v1/mgsl_300x/meg004/megt90n000cb.img',
    read: (bytes) => readInt16BE(bytes, 1440, 720),
    roll: 0.5,
  },
  mercury: {
    url: 'https://planetarymaps.usgs.gov/mosaic/Mercury_Messenger_USGS_DEM_Global_665m_v2.tif',
    read: readInt16TiffShrunk,
    // 높이 기울기와 표면 사진 밝기의 상관: 그대로 0.00, 반 바퀴 0.15 (같은 방법으로 정렬된 달은 그대로 0.19)
    roll: 0.5,
  },
  ceres: {
    url: 'https://planetarymaps.usgs.gov/mosaic/Ceres_Dawn_FC_HAMO_DTM_DLR_Global_60ppd_Oct2016.tif',
    read: readInt16TiffShrunk,
    // 상관: 그대로 0.01, 반 바퀴 0.23
    roll: 0.5,
  },
  earth: {
    url: 'https://www.ngdc.noaa.gov/mgg/global/relief/ETOPO5/TOPO/ETOPO5/ETOPO5.DAT',
    read: (bytes) => readInt16BE(bytes, 4320, 2160),
    roll: 0.5,
    // 바다 밑 지형은 물에 가려 보이지 않으므로 해수면 아래는 모두 0으로
    floor: 0,
  },
}

/** 압축 없는 한 채널 32비트 실수 TIFF (띠마다 시작 위치가 적힌 표를 따라 읽음) */
function readFloatTiff(bytes) {
  const little = bytes.toString('latin1', 0, 2) === 'II'
  const u16 = (at) => (little ? bytes.readUInt16LE(at) : bytes.readUInt16BE(at))
  const u32 = (at) => (little ? bytes.readUInt32LE(at) : bytes.readUInt32BE(at))
  const ifd = u32(4)
  const tags = new Map()
  for (let i = 0; i < u16(ifd); i++) {
    const at = ifd + 2 + i * 12
    // 값이 하나이고 4바이트 안이면 그 자리에, 아니면 그 위치를 가리킴 (여기서는 위치만 씀)
    const type = u16(at + 2)
    tags.set(u16(at), {
      count: u32(at + 4),
      value: type === 3 && u32(at + 4) === 1 ? u16(at + 8) : u32(at + 8),
    })
  }
  const w = tags.get(256).value
  const h = tags.get(257).value
  if (tags.get(259).value !== 1 || tags.get(339)?.value !== 3)
    throw new Error('압축 없는 32비트 실수 TIFF가 아닙니다')
  const strips = tags.get(273)
  const offsets =
    strips.count === 1
      ? [strips.value]
      : Array.from({ length: strips.count }, (_, i) =>
          u32(strips.value + 4 * i),
        )
  const rowsPerStrip = h / offsets.length
  const z = new Float32Array(w * h)
  offsets.forEach((offset, s) => {
    for (let k = 0; k < w * rowsPerStrip; k++)
      z[s * w * rowsPerStrip + k] = little
        ? bytes.readFloatLE(offset + 4 * k)
        : bytes.readFloatBE(offset + 4 * k)
  })
  return { w, h, z }
}

/**
 * 압축 없는 한 채널 16비트 부호 있는 정수 TIFF(리틀엔디언)를 읽으면서 W×H로 상자 평균 냄.
 * 원본 전체를 Float32Array로 풀면 1 GB가 넘어, 줄마다 읽어 해당 칸의 합과 개수에 바로 더함 (−32768은 자료 없음)
 */
function readInt16TiffShrunk(bytes) {
  if (bytes.toString('latin1', 0, 2) !== 'II')
    throw new Error('리틀엔디언 TIFF가 아닙니다')
  const ifd = bytes.readUInt32LE(4)
  const tags = new Map()
  for (let i = 0; i < bytes.readUInt16LE(ifd); i++) {
    const at = ifd + 2 + i * 12
    const type = bytes.readUInt16LE(at + 2)
    const count = bytes.readUInt32LE(at + 4)
    tags.set(bytes.readUInt16LE(at), {
      count,
      value:
        type === 3 && count === 1
          ? bytes.readUInt16LE(at + 8)
          : bytes.readUInt32LE(at + 8),
    })
  }
  const w = tags.get(256).value
  const h = tags.get(257).value
  if (
    tags.get(259).value !== 1 ||
    tags.get(258).value !== 16 ||
    tags.get(339)?.value !== 2
  )
    throw new Error('압축 없는 16비트 정수 TIFF가 아닙니다')
  const strips = tags.get(273)
  if (strips.count !== h) throw new Error('한 띠에 한 줄인 TIFF만 읽습니다')
  const sum = new Float64Array(W * H)
  const count = new Uint32Array(W * H)
  for (let y = 0; y < h; y++) {
    const offset = bytes.readUInt32LE(strips.value + 4 * y)
    const row = Math.min(H - 1, Math.floor((y * H) / h)) * W
    for (let x = 0; x < w; x++) {
      const v = bytes.readInt16LE(offset + 2 * x)
      if (v === -32768) continue
      const k = row + Math.min(W - 1, Math.floor((x * W) / w))
      sum[k] += v
      count[k]++
    }
  }
  return {
    w: W,
    h: H,
    z: Float32Array.from(sum, (v, i) => (count[i] ? v / count[i] : 0)),
  }
}

/** 머리말 없는 16비트 빅엔디언 정수 격자 */
function readInt16BE(bytes, w, h) {
  if (bytes.length < w * h * 2) throw new Error('자료가 짧습니다')
  const z = new Float32Array(w * h)
  for (let i = 0; i < w * h; i++) z[i] = bytes.readInt16BE(2 * i)
  return { w, h, z }
}

/** 상자 평균으로 W×H로 줄이고, 가로로 roll만큼 돌림 (경도 0°를 가운데로) */
function resample({ w, h, z }, roll) {
  const out = new Float32Array(W * H)
  const shift = Math.round(W * roll)
  for (let y = 0; y < H; y++) {
    const y0 = Math.floor((y * h) / H)
    const y1 = Math.max(y0 + 1, Math.floor(((y + 1) * h) / H))
    for (let x = 0; x < W; x++) {
      const x0 = Math.floor((x * w) / W)
      const x1 = Math.max(x0 + 1, Math.floor(((x + 1) * w) / W))
      let sum = 0
      for (let yy = y0; yy < y1; yy++)
        for (let xx = x0; xx < x1; xx++) sum += z[yy * w + xx]
      out[y * W + ((x + shift) % W)] = sum / ((y1 - y0) * (x1 - x0))
    }
  }
  return out
}

/** 가장 낮은 곳 0 ~ 가장 높은 곳 255로 (floor가 있으면 그보다 낮은 곳은 floor로) */
function toBytes(z, floor) {
  const v = floor === undefined ? z : z.map((x) => Math.max(x, floor))
  let lo = Infinity
  let hi = -Infinity
  for (const x of v) {
    lo = Math.min(lo, x)
    hi = Math.max(hi, x)
  }
  return {
    px: Uint8Array.from(v, (x) => Math.round(((x - lo) / (hi - lo)) * 255)),
    lo,
    hi,
  }
}

/**
 * 원본 받기. HEIGHTS_DIR에 같은 파일 이름으로 이미 받아 둔 것이 있으면 그것을 씀
 * (수성·세레스 원본은 수백 MB라 다시 받지 않게: `HEIGHTS_DIR=~/Downloads pnpm heights mercury`)
 */
async function download(url) {
  const dir = process.env.HEIGHTS_DIR
  if (dir) {
    const local = path.join(dir, path.basename(new URL(url).pathname))
    if (existsSync(local)) return readFile(local)
  }
  const response = await fetch(url)
  if (!response.ok) throw new Error(`${response.status} ${url}`)
  return Buffer.from(await response.arrayBuffer())
}

const names = process.argv.slice(2).length
  ? process.argv.slice(2)
  : Object.keys(SOURCES)
const work = await mkdtemp(path.join(tmpdir(), 'heights-'))
try {
  for (const name of names) {
    const source = SOURCES[name]
    if (!source)
      throw new Error(
        `모르는 높이 지도: ${name} (${Object.keys(SOURCES).join(', ')})`,
      )
    const grid = source.read(await download(source.url))
    const { px, lo, hi } = toBytes(resample(grid, source.roll), source.floor)
    // 흑백을 RGB 세 채널에 똑같이 넣은 PPM → 손실 없는 WebP (손실 압축의 네모 무늬가 굴곡으로 보이지 않게)
    const rgb = new Uint8Array(W * H * 3)
    px.forEach((v, i) => rgb.fill(v, 3 * i, 3 * i + 3))
    const ppm = path.join(work, `${name}.ppm`)
    await writeFile(
      ppm,
      Buffer.concat([Buffer.from(`P6\n${W} ${H}\n255\n`), rgb]),
    )
    const out = path.join('public', 'textures', `${name}-height.webp`)
    execFileSync('cwebp', ['-quiet', '-lossless', '-z', '9', ppm, '-o', out])
    console.log(
      `만듦 ${out} (가장 낮은 곳 ${lo.toFixed(1)}, 가장 높은 곳 ${hi.toFixed(1)})`,
    )
  }
} finally {
  await rm(work, { recursive: true, force: true })
}
