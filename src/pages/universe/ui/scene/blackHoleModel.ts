/**
 * 블랙홀 3D 모델(저장소 맨 위 `models/bodies/blackhole.glb|.gltf`)을 받아 장면에 놓을 물체로 만듭니다.
 * 사용법은 docs/3d-models.md. 모델이 없거나 받지 못하면 null이라 장면은 셰이더로 그린 블랙홀 그림을 그대로 씁니다.
 *
 * 천체 모델(solar/bodyModel.ts)과 달리 모양·재질·애니메이션을 모델 그대로 씁니다.
 * 모델 파일과 GLTFLoader는 블랙홀이 처음 보일 때 받습니다(common.ts의 blackHoleSlot이 부름).
 */
import {
  AnimationMixer,
  Box3,
  Group,
  Mesh,
  MeshBasicMaterial,
  MeshStandardMaterial,
  Vector3,
} from 'three'
import type { AnimationClip, Object3D } from 'three'
import { loadModelFile } from './solar/bodyModel'

/**
 * 받은 glTF 장면 → 가운데가 원점이고 가장 긴 쪽의 절반이 1인 물체.
 * 장면에 조명이 없어 glTF 기본 재질(MeshStandardMaterial)은 스스로 내는 빛만 보이므로,
 * 그 빛(색·세기·지도)을 색으로 쓰는 빛 계산 없는 재질로 바꿉니다. 빛나지 않는 재질은 기본 색·지도를 씁니다
 */
export function prepareEffectModel(scene: Object3D): Object3D {
  scene.traverse((child) => {
    if (!(child instanceof Mesh)) return
    const from: unknown = child.material
    if (!(from instanceof MeshStandardMaterial)) return
    const glows = Boolean(from.emissiveMap) || from.emissive.getHex() !== 0
    child.material = new MeshBasicMaterial({
      name: from.name,
      // 세기가 1을 넘으면 색이 1을 넘어 하얗게 타는데, 빛 고리처럼 아주 밝은 부분의 의도된 모습임
      color: glows
        ? from.emissive.clone().multiplyScalar(from.emissiveIntensity)
        : from.color,
      map: glows ? from.emissiveMap : from.map,
      transparent: from.transparent,
      opacity: from.opacity,
      alphaTest: from.alphaTest,
      side: from.side,
      // 반투명 겹(원반 껍질)이 서로를 가리지 않게 glTF가 정한 값을 따름
      depthWrite: from.depthWrite,
    })
  })
  scene.updateMatrixWorld(true)
  const box = new Box3().setFromObject(scene)
  const size = box.getSize(new Vector3())
  const center = box.getCenter(new Vector3())
  scene.position.sub(center)
  // 크기를 줄이는 겹을 하나 두어, 쓰는 쪽은 바깥 물체의 scale만 바꾸면 됨
  const fit = new Group()
  fit.add(scene)
  fit.scale.setScalar(2 / (Math.max(size.x, size.y, size.z) || 1))
  const object = new Group()
  object.add(fit)
  return object
}

// 한 번 받아 다듬은 원본 (쓰는 곳마다 복제해 씀)
let template:
  Promise<{ object: Object3D; clips: AnimationClip[] } | null> | undefined

/** 블랙홀 모델 한 개: 장면에 넣을 물체와, 매 프레임 부를 애니메이션 갱신 (모델이 없으면 null) */
export async function loadBlackHoleModel(): Promise<{
  object: Object3D
  update: (elapsed: number) => void
} | null> {
  template ??= loadModelFile('blackhole').then(
    (gltf) =>
      gltf && {
        object: prepareEffectModel(gltf.scene),
        clips: gltf.animations,
      },
  )
  const found = await template
  if (!found) return null
  // 복제본마다 애니메이션 재생기를 따로 둠 (노드 이름으로 이어지므로 복제해도 그대로 돎)
  const object = found.object.clone()
  const mixer = new AnimationMixer(object)
  for (const clip of found.clips) mixer.clipAction(clip).play()
  return { object, update: (elapsed) => mixer.setTime(elapsed) }
}
