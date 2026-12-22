/**
 * 천체 3D 모델 줄이기 (선택): `pnpm bodies` (일부만: `pnpm bodies earth moon`)
 *
 * 모델은 `models/bodies/<천체 id>.glb|.gltf`에 넣기만 하면 장면에 바로 쓰입니다(docs/3d-models.md).
 * 받은 모델이 커서 첫 방문·오프라인 설치가 무거울 때만 이 명령으로 줄입니다:
 * - 모양: 정점이 많으면 `vertices`(sources.json, 기본 3만 개)까지 줄이고, 같은 정점 합치기(weld) + meshopt 압축(장면은 MeshoptDecoder로 풂)
 * - 텍스처: 가로 2048(sources.json의 `textureSize`로 바꿈)보다 크면 그 크기로 줄여 WebP(EXT_texture_webp)로
 * - 재질: 옛 형식(KHR_materials_pbrSpecularGlossiness)은 three.js가 읽지 못하므로 색·색 지도만 기본 재질로 옮김
 * - 애니메이션·뼈대는 지움 (천체는 장면이 돌림). `keepAnimations: true`면 애니메이션을 남김 (블랙홀처럼 모델 그대로 그리는 것)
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
  rmdir,
  stat,
  writeFile,
} from 'node:fs/promises'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { NodeIO } from '@gltf-transform/core'
import { ALL_EXTENSIONS, EXTTextureWebP } from '@gltf-transform/extensions'
import {
  dedup,
  meshopt,
  prune,
  simplify,
  weld,
} from '@gltf-transform/functions'
import {
  MeshoptDecoder,
  MeshoptEncoder,
  MeshoptSimplifier,
} from 'meshoptimizer'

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

await Promise.all([
  MeshoptDecoder.ready,
  MeshoptEncoder.ready,
  MeshoptSimplifier.ready,
])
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
    const doc = await io.read(input)
    const docRoot = doc.getRoot()
    const source = sources.find((s) => s.id === id) ?? {}
    // .gltf가 부르던 .bin·이미지 (원본과 함께 옮김)
    const resources = file.endsWith('.gltf')
      ? [
          ...docRoot.listBuffers().map((b) => b.getURI()),
          ...docRoot.listTextures().map((t) => t.getURI()),
        ].filter(Boolean)
      : []
    // 줄이기 전 크기는 .gltf가 부르는 .bin·이미지까지 더함
    let before = (await stat(input)).size
    for (const uri of resources)
      if (existsSync(path.join(DIR, uri)))
        before += (await stat(path.join(DIR, uri))).size

    if (!source.keepAnimations)
      for (const animation of docRoot.listAnimations()) animation.dispose()
    for (const skin of docRoot.listSkins()) skin.dispose()
    // 법선·접선은 장면이 모양에서 다시 계산함(bodyModel.ts). 면마다 다른 법선이 남아 있으면
    // 같은 자리 정점이 합쳐지지 않아(weld) 줄이기(simplify)가 거의 듣지 않으므로 먼저 지움
    for (const mesh of docRoot.listMeshes())
      for (const prim of mesh.listPrimitives())
        prim.setAttribute('NORMAL', null).setAttribute('TANGENT', null)

    // 옛 재질 형식(반사·광택)의 색과 색 지도를 기본 재질 자리로 옮기고 확장은 지움.
    // 이 확장이 '필수'로 남아 있으면 three.js가 재질을 읽지 못해 색이 모두 빠짐
    const OLD = 'KHR_materials_pbrSpecularGlossiness'
    for (const material of docRoot.listMaterials()) {
      const old = material.getExtension(OLD)
      if (!old) continue
      material
        .setBaseColorFactor(old.getDiffuseFactor())
        .setBaseColorTexture(old.getDiffuseTexture())
      // 텍스처 좌표 변환(KHR_texture_transform) 같은 설정도 함께 옮김
      const info = old.getDiffuseTextureInfo()
      if (info) material.getBaseColorTextureInfo()?.copy(info)
      material.setExtension(OLD, null)
    }
    for (const extension of docRoot.listExtensionsUsed())
      if (extension.extensionName === OLD) extension.dispose()
    // 쓰이지 않게 된 지도(광택 지도 등)는 WebP로 바꾸기 전에 지움
    await doc.transform(prune({ keepAttributes: true }))

    // 텍스처를 줄여 WebP로 (작은 텍스처를 키우지는 않음)
    const size = source.textureSize ?? 2048
    if (docRoot.listTextures().length)
      doc.createExtension(EXTTextureWebP).setRequired(true)
    for (const [i, texture] of docRoot.listTextures().entries()) {
      const image = texture.getImage()
      if (!image) continue
      const ext = texture.getMimeType() === 'image/png' ? 'png' : 'jpg'
      const from = path.join(work, `${id}-${i}.${ext}`)
      const to = path.join(work, `${id}-${i}.webp`)
      await writeFile(from, image)
      const wide = (texture.getSize()?.[0] ?? 0) > size
      execFileSync('cwebp', [
        '-quiet',
        '-q',
        '85',
        ...(wide ? ['-resize', String(size), '0'] : []),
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

    // 정점이 목표보다 많으면 비율만큼 줄임. 여러 조각으로 나뉜 모델은 조각 경계를 고정해(lockBorder) 틈이 벌어지지 않게 함.
    // error는 반지름의 0.1%까지 허용 (달이면 약 1.7 km, 장면 크기에서는 보이지 않음)
    const count = docRoot
      .listMeshes()
      .flatMap((mesh) => mesh.listPrimitives())
      .reduce(
        (sum, prim) => sum + (prim.getAttribute('POSITION')?.getCount() ?? 0),
        0,
      )
    // 기본 3만 개: 장면이 정점을 삼각형마다 풀어 쓰므로(약 6배) 이보다 많으면 GPU 없는 환경(CI의 SwiftShader)과 느린 기기에서 장면이 버거움
    const target = source.vertices ?? 30_000
    if (count > target)
      await doc.transform(
        simplify({
          simplifier: MeshoptSimplifier,
          ratio: target / count,
          error: 0.001,
          lockBorder: true,
        }),
      )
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
        // 자원을 옮기고 비어 버린 하위 폴더(textures/ 등)는 지움
        await rmdir(path.dirname(from)).catch(() => {})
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
