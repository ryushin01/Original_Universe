/**
 * 떼 지어 맴도는 몸입니다: 같은 모델 여럿을 한 번에 그림(인스턴싱).
 * 파리 떼(벨제붑)·메뚜기 떼(아바돈)·자기 복제 탐사선 무리. 하나하나는 제 궤도를 따라 날며 나아가는 쪽을 봅니다.
 */
import {
  BufferAttribute,
  BufferGeometry,
  Group,
  InstancedMesh,
  Matrix4,
  Quaternion,
  Vector3,
} from 'three'
import type { Mesh, SkinnedMesh } from 'three'
import { seededRandom } from '@/shared/lib'
import { Constellation } from './body'
import type { Body3D, BodyFrame } from './body'
import { setMaterials } from './extras'
import { makeBodyMaterial, makeWireMaterial } from './hologram'
import type { ModelTemplate } from './models'

// 계산에 다시 쓰는 임시 값들
const p = new Vector3()
const next = new Vector3()
const up = new Vector3(0, 1, 0)
const look = new Matrix4()
const q = new Quaternion()
const size = new Vector3()
const place = new Matrix4()

/** 하나의 궤도 위치 (떼 전체가 저마다 다른 리사주 곡선을 그림: 두 방향의 sin·cos 빠르기가 달라 엉킨 고리가 됨) */
function orbit(
  seed: { u: number; s: number; speed: number },
  t: number,
  out: Vector3,
) {
  const a = seed.u * 6.283 + t * (0.25 + seed.speed * 2)
  const b = seed.s * 6.283 + t * (0.2 + seed.speed * 1.5)
  const r = 0.85 * (0.3 + 0.7 * Math.sqrt(seed.s))
  return out.set(
    Math.sin(a) * r,
    Math.cos(b) * r * 0.7,
    Math.sin(a + b) * r * 0.55,
  )
}

// 무리 몸을 만듦 (모델 틀, 마리 수, 색, 시드)
export function createSwarmBody(
  template: ModelTemplate,
  count: number,
  color: string,
  seed: number,
): Body3D {
  const object = new Group()
  // 몸 전체를 흔드는 묶음 (덮치기·흩어지기)
  const pose = new Group()
  object.add(pose)
  const body = makeBodyMaterial(color)
  const wire = makeWireMaterial(color)
  // 모델의 첫 메시 (뼈대 모델은 기본 자세)
  let mesh: Mesh | undefined
  template.scene.traverse((o) => {
    if (!mesh && (o as Mesh).isMesh) mesh = o as Mesh
  })
  // 뼈대 모델은 정점이 묶기 자세 공간에 있어(크기가 다를 수 있음) 쉬는 자세를 정점에 구워 씀
  const skinned = (mesh as SkinnedMesh).isSkinnedMesh
  let geometry = mesh!.geometry as BufferGeometry
  if (skinned) {
    const source = geometry.attributes.position
    const baked = new Float32Array(source.count * 3)
    for (let i = 0; i < source.count; i++)
      (mesh as SkinnedMesh)
        .getVertexPosition(i, p)
        .applyMatrix4(mesh!.matrixWorld)
        .toArray(baked, i * 3)
    geometry = new BufferGeometry()
    geometry.setAttribute('position', new BufferAttribute(baked, 3))
    geometry.setIndex(mesh!.geometry.index)
  }
  // 한 마리를 맞춘 공간(반지름 1, 앞 +Z)에 놓는 행렬
  const base =
    template.kind === 'static'
      ? new Matrix4()
      : skinned
        ? template.fit.clone()
        : new Matrix4().multiplyMatrices(template.fit, mesh!.matrixWorld)
  // 몸과 그물 선을 같은 행렬로 그림 (행렬 버퍼를 함께 씀)
  const fill = new InstancedMesh(geometry, body, count)
  const lines = new InstancedMesh(geometry, wire, count)
  lines.instanceMatrix = fill.instanceMatrix
  for (const o of [fill, lines]) o.frustumCulled = false
  // 몸 다음에 선을 그림
  fill.renderOrder = 7
  lines.renderOrder = 8
  const random = seededRandom(seed)
  // 마리마다 궤도 위상·빠르기·크기
  const seeds = Array.from({ length: count }, () => ({
    u: random(),
    s: random(),
    speed: 0.02 + random() * 0.08,
    size: 0.09 + random() * 0.06,
  }))
  // 앞의 18마리에 별을 붙임 (선은 잇지 않음)
  const starCount = Math.min(18, count)
  const stars = new Constellation(color, starCount, new Uint16Array(0), 0.05)
  stars.sparkle = 0.6
  pose.add(fill, lines, stars.lines, stars.stars)
  // 덮치기·흩어지기 진행 (−1이면 쉬는 중)
  let lunge = -1
  let falling = -1

  return {
    object,
    update(frame: BodyFrame) {
      setMaterials(body, wire, frame, 0.22)
      const t = frame.reducedMotion ? 0 : frame.time
      seeds.forEach((s, i) => {
        // 지금 자리와 조금 뒤 자리를 구해 나아가는 쪽을 봄 (+Z가 앞)
        orbit(s, t, p)
        orbit(s, t + 0.05, next)
        look.lookAt(next, p, up)
        q.setFromRotationMatrix(look)
        // 자리·방향·크기에 모델 맞춤 행렬을 곱함
        place.compose(p, q, size.setScalar(s.size)).multiply(base)
        fill.setMatrixAt(i, place)
        if (i < starCount) stars.set(i, p)
      })
      fill.instanceMatrix.needsUpdate = true
      // 공격: 0.7초 동안 앞으로 덮쳤다 돌아옴
      if (lunge >= 0) {
        lunge += frame.dt / 0.7
        pose.position.z = Math.sin(Math.min(lunge, 1) * Math.PI) * 0.3
        if (lunge >= 1) lunge = -1
      }
      // 쓰러짐: 흩어지며 사라짐
      if (falling >= 0) {
        falling += frame.dt
        pose.scale.setScalar(1 + falling * 0.6)
      }
      stars.commit(frame, object.getWorldScale(p).x)
    },
    strike() {
      lunge = 0
    },
    fall() {
      if (falling < 0) falling = 0
    },
    // 구운 도형은 이 몸만 쓰므로 정리, 모델 틀의 도형은 남김
    dispose() {
      fill.dispose()
      if (skinned) geometry.dispose()
      stars.dispose()
      body.dispose()
      wire.dispose()
    },
  }
}
