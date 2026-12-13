/**
 * 가까이 볼 때 쓰는 고해상도 텍스처 만들기: `pnpm textures:hd` (일부만: `pnpm textures:hd mars`)
 *
 * Solar System Scope 원본(CC BY 4.0)을 받아 `public/textures-hd/<이름>.webp`로 만듭니다.
 * 행성·달은 2048×1024, 지구는 4096×2048(8K 원본을 줄임)입니다. 금성·토성·천왕성·해왕성은 원본이 매끈해
 * 크게 해도 달라지는 것이 없어 만들지 않습니다.
 * 이 폴더는 서비스 워커가 설치 때 미리 받지 않고(설치 용량을 늘리지 않게), 카메라가 천체에 다가갔을 때만 받아
 * 받은 것은 캐시에 남깁니다. 못 받으면(오프라인 등) 기본 1024 텍스처를 그대로 씁니다.
 * 필요: libwebp의 `cwebp`·`dwebp` (macOS: `brew install webp`).
 */
import { execFileSync } from 'node:child_process'
import { mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import path from 'node:path'

const SSS = 'https://www.solarsystemscope.com/textures/download/'

/**
 * 이름 → [원본 파일, 가로 크기, 색을 맞출 기본 텍스처, 구름처럼 밝기를 알파로 담아 기본 텍스처 폴더에 둘지] (세로는 가로의 절반)
 */
const SOURCES = {
  mercury: ['2k_mercury', 2048],
  // 기본 지구 텍스처는 three.js 예제 것이라 색감이 달라, 바꿔 끼울 때 튀지 않게 그 색에 맞춤
  earth: ['8k_earth_daymap', 4096, 'earth-albedo'],
  moon: ['2k_moon', 2048],
  mars: ['2k_mars', 2048],
  jupiter: ['2k_jupiter', 2048],
  // 밤 불빛도 다가가면 4K로 (기본 불빛 지도의 색감에 맞춤)
  'earth-lights': ['8k_earth_nightmap', 4096, 'earth-lights'],
  // 구름은 미리 받는 기본 지도를 1024 → 2048로. 구름 셰이더는 알파 채널만 읽으므로 밝기를 알파에, 색은 흰색으로
  'earth-clouds': ['8k_earth_clouds', 2048, undefined, true],
  // 이름 끝이 -hd면 다가갈 때만 받는 폴더에 (-hd를 뗀 이름으로): 지구에 다가가면 구름도 4K
  'earth-clouds-hd': ['8k_earth_clouds', 4096, undefined, true],
}

const run = (command, args) => execFileSync(command, args, { stdio: 'inherit' })

/** PPM(P6) 픽셀 읽기 */
async function readPpm(file) {
  const data = await readFile(file)
  let at = 0
  const fields = []
  while (fields.length < 3) {
    const end = data.indexOf(0x0a, at)
    fields.push(data.subarray(at, end).toString('ascii'))
    at = end + 1
  }
  const [w, h] = fields[1].split(' ').map(Number)
  return { w, h, px: new Uint8Array(data.subarray(at, at + w * h * 3)) }
}

/** 채널마다 평균·표준편차 */
function stats(px) {
  return [0, 1, 2].map((c) => {
    let sum = 0
    let sq = 0
    let n = 0
    for (let i = c; i < px.length; i += 3) {
      sum += px[i]
      sq += px[i] * px[i]
      n++
    }
    const mean = sum / n
    return { mean, sd: Math.sqrt(Math.max(sq / n - mean * mean, 1)) }
  })
}

/** 채널마다 평균·표준편차를 기준 그림에 맞춤 (색감 맞추기) */
function matchColors(px, reference) {
  const from = stats(px)
  const to = stats(reference)
  return px.map((v, i) => {
    const c = i % 3
    const x = ((v - from[c].mean) / from[c].sd) * to[c].sd + to[c].mean
    return Math.max(0, Math.min(255, Math.round(x)))
  })
}

const names = process.argv.slice(2).length
  ? process.argv.slice(2)
  : Object.keys(SOURCES)
const work = await mkdtemp(path.join(tmpdir(), 'textures-hd-'))
await mkdir(path.join('public', 'textures-hd'), { recursive: true })
try {
  for (const name of names) {
    const source = SOURCES[name]
    if (!source)
      throw new Error(
        `모르는 텍스처: ${name} (${Object.keys(SOURCES).join(', ')})`,
      )
    const [file, width, match, alpha] = source
    const response = await fetch(`${SSS}${file}.jpg`)
    if (!response.ok) throw new Error(`${name}: ${response.status} ${file}`)
    const original = path.join(work, `${name}.jpg`)
    await writeFile(original, Buffer.from(await response.arrayBuffer()))
    const lazy = name.endsWith('-hd')
    const out = path.join(
      'public',
      alpha && !lazy ? 'textures' : 'textures-hd',
      `${name.replace(/-hd$/, '')}.webp`,
    )
    // 손실 없이 줄여 픽셀로 풀고, 색을 맞춘 뒤 한 번만 손실 압축
    const resized = path.join(work, `${name}.webp`)
    run('cwebp', [
      '-quiet',
      '-lossless',
      '-resize',
      `${width}`,
      `${width / 2}`,
      original,
      '-o',
      resized,
    ])
    const ppm = path.join(work, `${name}.ppm`)
    run('dwebp', ['-quiet', resized, '-ppm', '-o', ppm])
    const image = await readPpm(ppm)
    if (match) {
      const ref = path.join(work, `${name}-ref.ppm`)
      run('dwebp', [
        '-quiet',
        path.join('public', 'textures', `${match}.webp`),
        '-ppm',
        '-o',
        ref,
      ])
      image.px = matchColors(image.px, (await readPpm(ref)).px)
    }
    if (alpha) {
      // PAM(P7, RGB_ALPHA): 흰색에 밝기를 알파로
      const rgba = new Uint8Array(image.w * image.h * 4).fill(255)
      for (let i = 0; i < image.w * image.h; i++)
        rgba[4 * i + 3] = Math.round(
          0.299 * image.px[3 * i] +
            0.587 * image.px[3 * i + 1] +
            0.114 * image.px[3 * i + 2],
        )
      const pam = path.join(work, `${name}.pam`)
      await writeFile(
        pam,
        Buffer.concat([
          Buffer.from(
            `P7\nWIDTH ${image.w}\nHEIGHT ${image.h}\nDEPTH 4\nMAXVAL 255\nTUPLTYPE RGB_ALPHA\nENDHDR\n`,
          ),
          rgba,
        ]),
      )
      // 색은 흰색 하나라 품질을 낮추고, 알파는 50이면 평균 오차 약 5/255로 구름 모양이 그대로이면서 1.4 MB → 0.5 MB
      run('cwebp', [
        '-quiet',
        '-q',
        '50',
        '-alpha_q',
        '50',
        '-alpha_filter',
        'best',
        '-m',
        '6',
        pam,
        '-o',
        out,
      ])
      console.log('만듦', out)
      continue
    }
    await writeFile(
      ppm,
      Buffer.concat([
        Buffer.from(`P6\n${image.w} ${image.h}\n255\n`),
        image.px,
      ]),
    )
    // 기본 텍스처(-q 78)보다 조금 높은 품질: 가까이서 보는 지도라 압축 무늬가 눈에 띄기 쉬움
    run('cwebp', ['-quiet', '-q', '82', ppm, '-o', out])
    console.log('만듦', out)
  }
} finally {
  await rm(work, { recursive: true, force: true })
}
