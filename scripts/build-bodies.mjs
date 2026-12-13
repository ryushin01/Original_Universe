/**
 * 천체 3D 모델 넣기: `pnpm bodies`
 *
 * 1. 구한 GLB를 `scripts/bodies/<천체 id>.glb`로 넣습니다 (예: earth.glb, moon.glb, mars.glb, saturn.glb).
 *    천체 id는 src/pages/universe/model/solar/bodies.ts의 이름입니다(sun, mercury, venus, earth, moon, mars, ceres,
 *    jupiter, io, europa, ganymede, callisto, saturn, titan, uranus, neptune, pluto, halley, apophis).
 * 2. `scripts/bodies/sources.json`에 출처를 적습니다: { "id", "title", "author", "license", "url" } (필수),
 *    돌려 놓기 "turn"·"tilt"(도, 기본 0), 텍스처 가로 크기 "textureSize"(기본 2048), 고리 남기기 "keepRings"(기본 false)
 * 3. `pnpm bodies`를 돌리면 장면에 맞게 줄여 public/models/bodies/<id>.glb(모양)와 <id>.webp(텍스처)로 쓰고,
 *    장면이 읽는 목록(src/pages/universe/ui/scene/solar/bodyModels.ts)을 다시 만듭니다. 원본 GLB는 커밋하지 않습니다(.gitignore).
 * 4. 모델을 빼려면 GLB를 지우고 다시 돌립니다(목록과 결과 파일이 함께 지워짐).
 *
 * 장면은 모양과 텍스처만 쓰고 빛·그림자·구름·재해 흔적 같은 효과는 그대로 입힙니다(ui/scene/solar/bodyModel.ts).
 * 장면이 고리를 따로 그리므로 고리처럼 납작한 부분(세로 두께가 너비의 10% 미만)은 기본으로 뺍니다.
 * 필요: libwebp의 `cwebp` (macOS: `brew install webp`).
 */
import { execFileSync } from 'node:child_process'
import {
  mkdir,
  mkdtemp,
  readFile,
  readdir,
  rm,
  stat,
  writeFile,
} from 'node:fs/promises'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { NodeIO } from '@gltf-transform/core'
import { ALL_EXTENSIONS } from '@gltf-transform/extensions'
import {
  dedup,
  flatten,
  join,
  meshopt,
  prune,
  weld,
} from '@gltf-transform/functions'
import { MeshoptDecoder, MeshoptEncoder } from 'meshoptimizer'

const root = fileURLToPath(new URL('..', import.meta.url))
const SRC = path.join(root, 'scripts', 'bodies')
const OUT = path.join(root, 'public', 'models', 'bodies')
const LIST = path.join(
  root,
  'src',
  'pages',
  'universe',
  'ui',
  'scene',
  'solar',
  'bodyModels.ts',
)

// 천체 id 목록: bodies.ts의 BODIES 객체 키 (두 칸 들여쓴 `이름: {` 줄)
const bodiesSource = await readFile(
  path.join(root, 'src', 'pages', 'universe', 'model', 'solar', 'bodies.ts'),
  'utf8',
)
const BODY_IDS = new Set(
  [
    ...bodiesSource
      .slice(bodiesSource.indexOf('export const BODIES'))
      .matchAll(/^ {2}(\w+): \{$/gm),
  ].map((m) => m[1]),
)

const { bodies: sources } = JSON.parse(
  await readFile(path.join(SRC, 'sources.json'), 'utf8'),
)
const files = (await readdir(SRC)).filter((f) => f.endsWith('.glb'))

await Promise.all([MeshoptDecoder.ready, MeshoptEncoder.ready])
const io = new NodeIO()
  .registerExtensions(ALL_EXTENSIONS)
  .registerDependencies({
    'meshopt.decoder': MeshoptDecoder,
    'meshopt.encoder': MeshoptEncoder,
  })

/** 고리처럼 납작한 덩어리인지 (세로 두께가 가로·깊이 중 큰 쪽의 10% 미만) */
function isFlat(prim) {
  const position = prim.getAttribute('POSITION')
  const min = position.getMinNormalized([])
  const max = position.getMaxNormalized([])
  const [w, h, d] = [0, 1, 2].map((k) => max[k] - min[k])
  return h < Math.max(w, d) * 0.1
}

const list = {}
await mkdir(OUT, { recursive: true })
const work = await mkdtemp(path.join(tmpdir(), 'bodies-'))
try {
  for (const file of files) {
    const id = path.basename(file, '.glb')
    if (!BODY_IDS.has(id))
      throw new Error(
        `${file}: 천체 id가 아닙니다 (${[...BODY_IDS].join(', ')})`,
      )
    const source = sources.find((s) => s.id === id)
    for (const field of ['title', 'author', 'license', 'url'])
      if (!source?.[field])
        throw new Error(
          `${id}: scripts/bodies/sources.json에 ${field}를 적어 주세요 (출처·라이선스 기록)`,
        )

    const doc = await io.read(path.join(SRC, file))
    const docRoot = doc.getRoot()

    // 텍스처: 첫 재질의 기본 색 지도를 WebP로 (장면이 따로 받음)
    const map = docRoot
      .listMaterials()
      .map((m) => m.getBaseColorTexture())
      .find(Boolean)
    let texture = false
    if (map?.getImage()) {
      const ext = map.getMimeType() === 'image/png' ? 'png' : 'jpg'
      const image = path.join(work, `${id}.${ext}`)
      await writeFile(image, map.getImage())
      const size = String(source.textureSize ?? 2048)
      execFileSync('cwebp', [
        '-quiet',
        '-q',
        '82',
        '-resize',
        size,
        '0',
        image,
        '-o',
        path.join(OUT, `${id}.webp`),
      ])
      texture = true
    }

    // 모양만: 재질·텍스처를 비우고 위치·UV만 남김 (법선은 장면이 다시 구함). 고리는 기본으로 뺌.
    // 텍스처를 뗀 뒤라 정리(prune)가 UV를 '안 쓰는 속성'으로 지우지 않게 keepAttributes
    let dropped = 0
    const material = doc.createMaterial('body')
    for (const mesh of docRoot.listMeshes())
      for (const prim of mesh.listPrimitives()) {
        if (!source.keepRings && isFlat(prim)) {
          prim.dispose()
          dropped++
          continue
        }
        prim.setMaterial(material)
        for (const semantic of prim.listSemantics())
          if (semantic !== 'POSITION' && semantic !== 'TEXCOORD_0')
            prim.setAttribute(semantic, null)
      }
    for (const t of docRoot.listTextures()) t.dispose()
    for (const other of docRoot.listMaterials())
      if (other !== material) other.dispose()
    for (const animation of docRoot.listAnimations()) animation.dispose()
    await doc.transform(
      dedup(),
      prune({ keepAttributes: true }),
      flatten(),
      join(),
      weld(),
    )
    await doc.transform(
      meshopt({ encoder: MeshoptEncoder, level: 'high' }),
      prune({ keepAttributes: true }),
    )
    const out = path.join(OUT, `${id}.glb`)
    await io.write(out, doc)

    list[id] = { texture, turn: source.turn ?? 0, tilt: source.tilt ?? 0 }
    const kb = (await stat(out)).size / 1024
    console.log(
      `${id}: 모양 ${kb.toFixed(1)}KB${texture ? ', 텍스처 있음' : ', 텍스처 없음(장면의 지도 사용)'}${dropped ? `, 납작한 부분 ${dropped}개 뺌` : ''}`,
    )
  }

  // GLB를 지운 천체의 결과 파일 정리
  for (const file of await readdir(OUT)) {
    const id = file.replace(/\.(glb|webp)$/, '')
    if (!list[id] || (file.endsWith('.webp') && !list[id].texture))
      await rm(path.join(OUT, file))
  }
} finally {
  await rm(work, { recursive: true, force: true })
}

const entries = Object.entries(list)
  .map(
    ([id, spec]) =>
      `  ${id}: { texture: ${spec.texture}, turn: ${spec.turn}, tilt: ${spec.tilt} },`,
  )
  .join('\n')
await writeFile(
  LIST,
  `/**
 * 천체 3D 모델 목록 (\`pnpm bodies\`가 만든 파일, 손으로 고치지 않음).
 * 원본은 scripts/bodies/<천체>.glb, 출처는 scripts/bodies/sources.json에 있습니다.
 * texture: 모델 텍스처가 있는지(public/models/bodies/<천체>.webp), turn·tilt: 돌려 놓을 각(도)
 */
import type { BodyId } from '../../../model/solar/bodies'

export interface BodyModelSpec {
  texture: boolean
  turn: number
  tilt: number
}

export const BODY_MODELS: Partial<Record<BodyId, BodyModelSpec>> = {${entries ? `\n${entries}\n` : ''}}
`,
)
console.log(`목록: ${Object.keys(list).join(', ') || '(없음)'}`)
