/**
 * 실제 고도 자료로 높이 지도 만들기: `pnpm heights` (일부만: `pnpm heights moon`)
 *
 * 표면 굴곡(셰이더의 uBump)에 쓰는 1024×512 흑백 WebP(`public/textures/<이름>-height.webp`)를 만듭니다.
 * 밝을수록 높고, 가장 낮은 곳이 0·가장 높은 곳이 255입니다. 지구는 바다 밑을 0으로 눌러 육지 지형만 남깁니다.
 * 표면 사진과 같게 왼쪽 끝이 경도 180°(가운데가 0°)가 되도록 돌립니다.
 * 필요: libwebp의 `cwebp` (macOS: `brew install webp`). 받은 원본은 메모리에서만 다룹니다.
 *
 * - 달: LRO LOLA 고도 (NASA SVS CGI Moon Kit `ldem_4.tif`, 4픽셀/도, km, 32비트 실수 TIFF, 가운데가 경도 0°)
 * - 화성: MGS MOLA MEGDR (PDS `megt90n000cb.img`, 4픽셀/도, m, 16비트 빅엔디언, 왼쪽 끝이 경도 0°)
 * - 지구: NOAA ETOPO5 (5분 격자, m, 16비트 빅엔디언, 왼쪽 끝이 경도 0°)
 *
 * 출처는 docs/data-sources.md에 있습니다.
 */
import { execFileSync } from 'node:child_process'
import { mkdtemp, rm, writeFile } from 'node:fs/promises'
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
    const response = await fetch(source.url)
    if (!response.ok)
      throw new Error(`${name}: ${response.status} ${source.url}`)
    const grid = source.read(Buffer.from(await response.arrayBuffer()))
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
