/**
 * 사용자가 넣은 천체 3D 모델(저장소 맨 위 `models/bodies/<천체>.glb|.gltf`, bodyFiles.ts가 찾음)을 천체 메시로 바꿉니다.
 * 사용법은 docs/3d-models.md. 모델이 없거나 받지 못하면(깨진 파일 등) null이라 장면은 기본 모습을 그대로 씁니다.
 *
 * "모양만 교체" 방식: 모델의 모양과 (있으면) 텍스처를 쓰고, 빛·그림자·구름·재해 흔적 같은 효과는 그대로 입힙니다.
 * 효과에 쓰는 지도(높이·밤 불빛·구름 등)는 경위도 지도라 모델의 UV와 맞지 않으므로,
 * 정점 방향으로 경위도 UV(`uv`)를 새로 만들고 모델의 원래 UV는 `aModelUv`로 옮겨 모델 텍스처에만 씁니다.
 */
import {
  Box3,
  BufferAttribute,
  BufferGeometry,
  Euler,
  LoadingManager,
  Matrix4,
  Vector3,
} from 'three'
import type {
  AnimationClip,
  InterleavedBufferAttribute,
  Mesh,
  MeshStandardMaterial,
  Object3D,
  Texture,
} from 'three'
import {
  mergeGeometries,
  mergeVertices,
} from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import { BODY_IDS } from '../../../model/solar/bodies'
import type { BodyId } from '../../../model/solar/bodies'
import {
  BODY_FILES,
  BODY_SOURCES,
  EXTRA_MODEL_IDS,
  findBodyModels,
} from './bodyFiles'

/** 맞추기 설정: 돌려 놓기(도)와 고리 남기기 */
export interface BodyFit {
  turn: number
  tilt: number
  keepRings: boolean
}

/** 고리처럼 납작한 덩어리인지 (세로 두께가 가로·깊이 중 큰 쪽의 10% 미만) */
function isFlat(part: BufferGeometry) {
  const size = new Box3()
    .setFromBufferAttribute(part.getAttribute('position') as BufferAttribute)
    .getSize(new Vector3())
  return size.y < Math.max(size.x, size.z) * 0.1
}

/**
 * 정점 방향 → 경위도 UV (장면의 경위도 지도와 같게: u = 0.5가 경도 0°, 동쪽으로 늘고, v = 1이 북극).
 * 경도 180° 이음매를 걸치는 삼각형은 u가 0 근처와 1 근처로 갈라져 지도 전체가 한 삼각형에 늘어나므로,
 * 그런 삼각형의 작은 u에 1을 더해 이어 줍니다(텍스처가 가로로 되풀이되므로 1.0x도 맞는 자리).
 */
export function directionUv(position: BufferAttribute): Float32Array {
  const uv = new Float32Array(position.count * 2)
  const dir = new Vector3()
  for (let i = 0; i < position.count; i++) {
    dir.fromBufferAttribute(position, i).normalize()
    uv[2 * i] = 0.5 + Math.atan2(-dir.z, dir.x) / (2 * Math.PI)
    uv[2 * i + 1] = 0.5 + Math.asin(Math.max(-1, Math.min(1, dir.y))) / Math.PI
  }
  // 삼각형 세 꼭짓점마다 (색인 없는 메시라 세 개씩 이어짐)
  for (let t = 0; t + 2 < position.count; t += 3) {
    const us = [uv[2 * t]!, uv[2 * t + 2]!, uv[2 * t + 4]!]
    if (Math.max(...us) - Math.min(...us) <= 0.5) continue
    for (let k = 0; k < 3; k++)
      if (us[k]! < 0.5) uv[2 * (t + k)] = uv[2 * (t + k)]! + 1
  }
  return uv
}

/**
 * 압축(양자화)된 모델은 좌표·UV가 −1~1의 16비트 정수로 들어오므로, 그 배열에 바로 이동·확대를 하면 범위를 넘는 값이
 * 잘려 모양이 깨집니다. 정규화를 풀어 32비트 실수 배열로 옮겨 둠 (getX 등이 정규화를 풀어 줌)
 */
function toFloat(attribute: BufferAttribute | InterleavedBufferAttribute) {
  const size = attribute.itemSize
  const out = new Float32Array(attribute.count * size)
  for (let i = 0; i < attribute.count; i++)
    for (let k = 0; k < size; k++)
      out[i * size + k] = attribute.getComponent(i, k)
  return new BufferAttribute(out, size)
}

/**
 * 부드러운 법선: 색인 없는 메시에서 바로 구하면 면마다 각진 법선이 되므로, 같은 자리 정점을 합친 사본에서
 * 법선을 구해 자리(좌표)로 찾아 옮깁니다. 이음매에서 갈라진 정점도 같은 법선을 받아 이음선이 보이지 않음
 */
function smoothNormals(geometry: BufferGeometry) {
  const position = geometry.getAttribute('position') as BufferAttribute
  const shared = new BufferGeometry()
  shared.setAttribute('position', position.clone())
  const merged = mergeVertices(shared, 1e-6)
  merged.computeVertexNormals()
  // 같은 자리 열쇠: 1e-5 단위 정수 (글자로 바꾸면 −0.000001이 '-0.00000'이 되어 0과 다른 열쇠가 되므로 || 0으로 −0을 0으로)
  const q = (v: number) => Math.round(v * 1e5) || 0
  const key = (attr: BufferAttribute, i: number) =>
    `${q(attr.getX(i))},${q(attr.getY(i))},${q(attr.getZ(i))}`
  const mp = merged.getAttribute('position') as BufferAttribute
  const mn = merged.getAttribute('normal') as BufferAttribute
  const byPlace = new Map<string, number>()
  for (let i = 0; i < mp.count; i++) byPlace.set(key(mp, i), i)
  const normal = new Float32Array(position.count * 3)
  for (let i = 0; i < position.count; i++) {
    const j = byPlace.get(key(position, i)) ?? 0
    normal.set([mn.getX(j), mn.getY(j), mn.getZ(j)], 3 * i)
  }
  geometry.setAttribute('normal', new BufferAttribute(normal, 3))
}

/**
 * 받은 glTF 장면 → 천체 메시 하나: 메시들을 세계 좌표로 합치고, 가운데를 원점·가장 먼 점을 반지름 1로 맞춘 뒤
 * 돌려 놓기(turn: 세로축, tilt: 가로축, 도)를 하고, 효과 지도용 경위도 UV를 만듭니다
 */
export function prepareBodyGeometry(
  scene: Object3D,
  spec: BodyFit,
): BufferGeometry {
  scene.updateMatrixWorld(true)
  const parts: BufferGeometry[] = []
  scene.traverse((object) => {
    const mesh = object as Mesh
    if (!mesh.isMesh) return
    // 모양·법선·UV만 남기고 세계 좌표로 (합치려면 속성이 같아야 해서 없는 UV는 0으로 채움)
    const source = mesh.geometry.index
      ? mesh.geometry.toNonIndexed()
      : mesh.geometry.clone()
    const part = new BufferGeometry()
    part.setAttribute('position', toFloat(source.getAttribute('position')))
    const uv = source.getAttribute('uv') && toFloat(source.getAttribute('uv'))
    part.setAttribute(
      'aModelUv',
      uv ??
        new BufferAttribute(
          new Float32Array(source.getAttribute('position').count * 2),
          2,
        ),
    )
    part.applyMatrix4(mesh.matrixWorld)
    parts.push(part)
  })
  // 장면이 고리를 따로 그리므로 고리처럼 납작한 덩어리는 뺌 (모두 납작하면 그대로)
  const solid = spec.keepRings ? parts : parts.filter((part) => !isFlat(part))
  const kept = solid.length ? solid : parts
  if (!kept.length) throw new Error('모델에 메시가 없습니다')
  const geometry = kept.length > 1 ? mergeGeometries(kept)! : kept[0]!
  geometry.computeBoundingBox()
  const center = geometry.boundingBox!.getCenter(new Vector3())
  geometry.translate(-center.x, -center.y, -center.z)
  // 가장 먼 점까지의 거리로 나눠 반지름 1 (울퉁불퉁한 소천체도 감싸는 공에 맞춤)
  const position = geometry.getAttribute('position') as BufferAttribute
  let far = 0
  for (let i = 0; i < position.count; i++)
    far = Math.max(
      far,
      Math.hypot(position.getX(i), position.getY(i), position.getZ(i)),
    )
  geometry.scale(1 / (far || 1), 1 / (far || 1), 1 / (far || 1))
  geometry.applyMatrix4(
    new Matrix4().makeRotationFromEuler(
      new Euler((spec.tilt * Math.PI) / 180, (spec.turn * Math.PI) / 180, 0),
    ),
  )
  geometry.setAttribute(
    'uv',
    new BufferAttribute(
      directionUv(geometry.getAttribute('position') as BufferAttribute),
      2,
    ),
  )
  smoothNormals(geometry)
  geometry.computeBoundingSphere()
  return geometry
}

// 폴더에서 찾은 천체·효과 모델 주소와 .gltf가 부르는 자원 (모듈을 처음 읽을 때 한 번)
const FOUND = findBodyModels(BODY_FILES, [...BODY_IDS, ...EXTRA_MODEL_IDS])
if (FOUND.ignored.length)
  console.warn(
    `models/bodies: 이름이 천체 id와 다른 파일은 쓰지 않습니다 (${FOUND.ignored.join(', ')})`,
  )

/** 이 천체에 넣은 모델이 있는지 (받기 전에 확인) */
export const hasBodyModel = (id: BodyId) => Boolean(FOUND.models[id])

// GLTFLoader 묶음은 모델이 있을 때만 받음. .gltf가 부르는 .bin·이미지는 파일 이름으로 해시 붙은 주소를 찾아 줌
interface Gltf {
  scene: Object3D
  animations: AnimationClip[]
}
let loader: Promise<{ loadAsync(url: string): Promise<Gltf> }> | undefined
function getLoader() {
  loader ??= Promise.all([
    import('three/examples/jsm/loaders/GLTFLoader.js'),
    import('three/examples/jsm/libs/meshopt_decoder.module.js'),
  ]).then(([{ GLTFLoader }, { MeshoptDecoder }]) => {
    const manager = new LoadingManager()
    manager.setURLModifier((url) => {
      const name = decodeURIComponent(url.slice(url.lastIndexOf('/') + 1))
      return FOUND.resources[name] ?? url
    })
    return new GLTFLoader(manager).setMeshoptDecoder(MeshoptDecoder)
  })
  return loader
}

/** 폴더에 이 이름의 모델이 있으면 받은 glTF 그대로 (없으면 null). 효과 모델(blackHoleModel.ts)이 씀 */
export async function loadModelFile(
  id: BodyId | (typeof EXTRA_MODEL_IDS)[number],
): Promise<Gltf | null> {
  const url = FOUND.models[id]
  return url ? (await getLoader()).loadAsync(url) : null
}

/** 모델 재질의 기본 색 지도 (있으면 처음 것) */
function modelTexture(scene: Object3D): Texture | null {
  let map: Texture | null = null
  scene.traverse((object) => {
    const mesh = object as Mesh
    const material = mesh.isMesh
      ? (mesh.material as MeshStandardMaterial)
      : null
    if (!map && material?.map) map = material.map
  })
  return map
}

/** 이 천체에 넣은 모델이 있으면 받아 메시로 (없으면 null) */
export async function loadBodyModel(
  id: BodyId,
): Promise<{ geometry: BufferGeometry; texture: Texture | null } | null> {
  const gltf = await loadModelFile(id)
  if (!gltf) return null
  const source = BODY_SOURCES.find((s) => s.id === id)
  return {
    geometry: prepareBodyGeometry(gltf.scene, {
      turn: source?.turn ?? 0,
      tilt: source?.tilt ?? 0,
      keepRings: source?.keepRings ?? false,
    }),
    texture: modelTexture(gltf.scene),
  }
}
