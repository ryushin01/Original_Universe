/**
 * 천체 3D 모델 줄이기 (선택): `pnpm bodies` (일부만: `pnpm bodies earth moon`)
 *
 * 모델은 `models/bodies/<천체 id>.glb|.gltf`에 넣기만 하면 장면에 바로 쓰입니다(docs/3d-models.md).
 * 받은 모델이 커서 첫 방문·오프라인 설치가 무거울 때만 이 명령으로 줄입니다:
 * - 모양: 같은 정점 합치기(weld) + meshopt 압축(장면은 MeshoptDecoder로 풂)
 * - 텍스처: 가로 2048(sources.json의 `textureSize`로 바꿈)까지 줄여 WebP(EXT_texture_webp)로
 * - 애니메이션·뼈대는 지움 (천체는 장면이 돌림)
 * 결과는 `models/bodies/<id>.glb` 한 파일이고, 원본(.gltf·.bin·이미지 포함)은 `.cache/bodies-originals/`로 옮겨 둡니다(커밋 안 됨).
 * 필요: libwebp의 `cwebp` (macOS: `brew install webp`).
 */
import { execFileSync } from 'node:child_process'
import { existsSync } from 'node:fs'
import {
  mkdir,
  mkdtemp,
  readFile,
  readdir,
  rename,
  rm,
  stat,
  writeFile,
} from 'node:fs/promises'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { NodeIO } from '@gltf-transform/core'
import { ALL_EXTENSIONS, EXTTextureWebP } from '@gltf-transform/extensions'
import { dedup, meshopt, prune, weld } from '@gltf-transform/functions'
import { MeshoptDecoder, MeshoptEncoder } from 'meshoptimizer'

const root = fileURLToPath(new URL('..', import.meta.url))
const DIR = path.join(root, 'models', 'bodies')
const ORIGINALS = path.join(root, '.cache', 'bodies-originals')

const sourcesFile = path.join(DIR, 'sources.json')
const sources = existsSync(sourcesFile)
  ? (JSON.parse(await readFile(sourcesFile, 'utf8')).bodies ?? [])
  : []
const only = process.argv.slice(2)
const models = (await readdir(DIR)).filter(
  (f) =>
    /\.(glb|gltf)$/.test(f) &&
    (!only.length || only.includes(f.replace(/\.(glb|gltf)$/, ''))),
)

await Promise.all([MeshoptDecoder.ready, MeshoptEncoder.ready])
const io = new NodeIO()
  .registerExtensions(ALL_EXTENSIONS)
  .registerDependencies({
    'meshopt.decoder': MeshoptDecoder,
    'meshopt.encoder': MeshoptEncoder,
  })

const work = await mkdtemp(path.join(tmpdir(), 'bodies-'))
await mkdir(ORIGINALS, { recursive: true })
try {
  for (const file of models) {
    const id = file.replace(/\.(glb|gltf)$/, '')
    const input = path.join(DIR, file)
    const before = (await stat(input)).size
    const doc = await io.read(input)
    const docRoot = doc.getRoot()
    // .gltf가 부르던 .bin·이미지 (원본과 함께 옮김)
    const resources = file.endsWith('.gltf')
      ? [
          ...docRoot.listBuffers().map((b) => b.getURI()),
          ...docRoot.listTextures().map((t) => t.getURI()),
        ].filter(Boolean)
      : []

    for (const animation of docRoot.listAnimations()) animation.dispose()
    for (const skin of docRoot.listSkins()) skin.dispose()

    // 텍스처를 줄여 WebP로
    const size = String(sources.find((s) => s.id === id)?.textureSize ?? 2048)
    if (docRoot.listTextures().length)
      doc.createExtension(EXTTextureWebP).setRequired(true)
    for (const [i, texture] of docRoot.listTextures().entries()) {
      const image = texture.getImage()
      if (!image) continue
      const ext = texture.getMimeType() === 'image/png' ? 'png' : 'jpg'
      const from = path.join(work, `${id}-${i}.${ext}`)
      const to = path.join(work, `${id}-${i}.webp`)
      await writeFile(from, image)
      execFileSync('cwebp', [
        '-quiet',
        '-q',
        '85',
        '-resize',
        size,
        '0',
        from,
        '-o',
        to,
      ])
      texture
        .setImage(new Uint8Array(await readFile(to)))
        .setMimeType('image/webp')
        .setURI(`${id}-${i}.webp`)
    }

    await doc.transform(dedup(), prune({ keepAttributes: true }), weld())
    await doc.transform(
      meshopt({ encoder: MeshoptEncoder, level: 'high' }),
      prune({ keepAttributes: true }),
    )

    // 원본을 옮기고 한 파일 .glb로 씀
    const keep = path.join(ORIGINALS, `${id}-${Date.now()}`)
    await mkdir(keep, { recursive: true })
    await rename(input, path.join(keep, file))
    for (const uri of resources) {
      const from = path.join(DIR, uri)
      if (existsSync(from)) {
        await mkdir(path.dirname(path.join(keep, uri)), { recursive: true })
        await rename(from, path.join(keep, uri))
      }
    }
    const out = path.join(DIR, `${id}.glb`)
    await io.write(out, doc)
    const after = (await stat(out)).size
    console.log(
      `${id}: ${(before / 1024).toFixed(0)}KB → ${(after / 1024).toFixed(0)}KB (원본: ${path.relative(root, keep)})`,
    )
  }
  if (!models.length) console.log('models/bodies/에 줄일 모델이 없습니다')
} finally {
  await rm(work, { recursive: true, force: true })
}
