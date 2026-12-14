/**
 * 테스트: 이웃 별 장면이 별 수만큼 따로 그리지 않고 묶어 그리는지, 묶은 뒤에도 폭발·다이슨 구 표시가 맞는지
 */
import { InstancedMesh, Matrix4, PerspectiveCamera, Vector3 } from 'three'
import type { Object3D } from 'three'
import { STARS } from '../../../model/stars/catalog'
import { initialWorld } from '../../../model/world/engine'
import { makeBlast } from '../../../model/world/factory'
import type { WorldState } from '../../../model/world/types'
import type { FrameContext } from '../types'
import { createStarsScene } from './StarsScene'

// 한 프레임을 그릴 때 넘기는 값
const frame = (world: WorldState): FrameContext => ({
  world,
  selected: null,
  focus: null,
  options: {
    orbits: true,
    labels: true,
    habitableZone: false,
    autoRotate: null,
    distanceMode: 'compressed',
    meteorStreams: true,
  },
  cosmicAge: null,
  camera: new PerspectiveCamera(),
  elapsed: 0,
  dt: 0.016,
  reducedMotion: false,
  pixelRatio: 1,
  height: 900,
  reportCollision: () => {},
})

// 화면에 그려지는 물체 수 (보이는 메시·선·점). draw call 수와 같습니다
function drawn(root: Object3D) {
  let count = 0
  root.traverseVisible((object) => {
    const item = object as Object3D & {
      isMesh?: boolean
      isLine?: boolean
      isPoints?: boolean
      material?: { visible?: boolean }
    }
    if (!(item.isMesh || item.isLine || item.isPoints)) return
    if (item.material?.visible === false) return
    count += 1
  })
  return count
}

// 별 핵을 묶어 그리는 인스턴스 메시
function cores(root: Object3D) {
  let found: InstancedMesh | undefined
  root.traverse((object) => {
    if (object instanceof InstancedMesh) found = object
  })
  if (!found) throw new Error('별 핵 인스턴스 메시가 없음')
  return found
}

// 인스턴스 하나의 크기 (0이면 감춘 것)
function coreScale(mesh: InstancedMesh, index: number) {
  const matrix = new Matrix4()
  mesh.getMatrixAt(index, matrix)
  return new Vector3().setFromMatrixScale(matrix).x
}

describe('이웃 별 장면', () => {
  it('별 핵과 줄기를 묶어 그려 그리는 물체가 별 수의 두 배보다 적다', () => {
    const stars = createStarsScene()
    stars.update(frame(initialWorld(2026)))
    // 묶기 전에는 별마다 빛 번짐·핵·줄기 세 개씩이라 별 수의 세 배를 넘었음
    expect(drawn(stars.scene)).toBeLessThan(STARS.length * 2)
    stars.dispose()
  })

  it('별마다 핵이 하나씩 보이고, 초신성이 되면 그 별의 핵만 감춘다', () => {
    const stars = createStarsScene()
    const world = initialWorld(2026)
    stars.update(frame(world))
    const mesh = cores(stars.scene)
    expect(mesh.count).toBe(STARS.length)
    const index = STARS.findIndex((star) => star.blastId === 'betelgeuse')
    expect(coreScale(mesh, index)).toBeGreaterThan(0)

    const blast = makeBlast(world, 'betelgeuse')
    if (!blast) throw new Error('폭발을 만들지 못함')
    stars.update(frame({ ...world, blasts: [blast] }))
    expect(coreScale(mesh, index)).toBe(0)
    expect(coreScale(mesh, index === 0 ? 1 : 0)).toBeGreaterThan(0)

    // 폭발 기록이 없는 세계로 돌아가면 다시 보임
    stars.update(frame(world))
    expect(coreScale(mesh, index)).toBeGreaterThan(0)
    stars.dispose()
  })

  it('Ⅲ단계 문명이면 모든 별의 핵을 감춘다(다이슨 구가 감쌈)', () => {
    const stars = createStarsScene()
    const world = initialWorld(2026)
    stars.update(frame({ ...world, civ: { ...world.civ, level: 'type3' } }))
    const mesh = cores(stars.scene)
    for (let index = 0; index < STARS.length; index++)
      expect(coreScale(mesh, index)).toBe(0)
    stars.dispose()
  })
})
