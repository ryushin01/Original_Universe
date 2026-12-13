/**
 * 테스트: 사용자가 넣은 천체 3D 모델을 천체 메시로 맞추기
 */
import { describe, expect, it } from 'vitest'
import {
  BufferAttribute,
  BufferGeometry,
  Group,
  Mesh,
  RingGeometry,
  SphereGeometry,
} from 'three'
import { directionUv, prepareBodyGeometry } from './bodyModel'

const radii = (geometry: BufferGeometry) => {
  const p = geometry.getAttribute('position')
  return Array.from({ length: p.count }, (_, i) =>
    Math.hypot(p.getX(i), p.getY(i), p.getZ(i)),
  )
}

describe('천체 3D 모델 맞추기', () => {
  it('어디에 있든 얼마나 크든 가운데를 원점으로, 가장 먼 점을 반지름 1로 맞춘다', () => {
    const scene = new Group()
    const mesh = new Mesh(new SphereGeometry(30, 16, 8))
    mesh.position.set(100, -20, 5)
    scene.add(mesh)
    const geometry = prepareBodyGeometry(scene, {
      turn: 0,
      tilt: 0,
      keepRings: false,
    })
    const r = radii(geometry)
    expect(Math.max(...r)).toBeCloseTo(1, 5)
    expect(Math.min(...r)).toBeGreaterThan(0.9)
  })

  it('압축(16비트 정규화)된 좌표도 깨지지 않고 맞춘다', () => {
    // 반지름 1 공을 −1~1 정수로 줄여 둔 것처럼 만들고, 노드 크기로 원래 크기(×5)를 되돌림
    const sphere = new SphereGeometry(1, 12, 6).toNonIndexed()
    const source = sphere.getAttribute('position')
    const packed = new Int16Array(source.count * 3)
    for (let i = 0; i < source.count * 3; i++)
      packed[i] = Math.round(source.array[i]! * 32767)
    const quantized = new BufferGeometry()
    quantized.setAttribute('position', new BufferAttribute(packed, 3, true))
    const mesh = new Mesh(quantized)
    mesh.scale.setScalar(5)
    mesh.position.set(40, 0, 0)
    const geometry = prepareBodyGeometry(mesh, {
      turn: 0,
      tilt: 0,
      keepRings: false,
    })
    const r = radii(geometry)
    expect(Math.max(...r)).toBeCloseTo(1, 3)
    expect(Math.min(...r)).toBeGreaterThan(0.9)
  })

  it('모델 UV는 aModelUv로 옮기고, 효과 지도용 경위도 UV와 법선을 만든다', () => {
    const geometry = prepareBodyGeometry(
      new Mesh(new SphereGeometry(2, 16, 8)),
      { turn: 0, tilt: 0, keepRings: false },
    )
    expect(geometry.getAttribute('aModelUv').count).toBe(
      geometry.getAttribute('position').count,
    )
    expect(geometry.getAttribute('uv').count).toBe(
      geometry.getAttribute('position').count,
    )
    // 공의 부드러운 법선은 바깥(꼭짓점 방향)을 봄
    const n = geometry.getAttribute('normal')
    const p = geometry.getAttribute('position')
    for (let i = 0; i < n.count; i += 7)
      expect(
        n.getX(i) * p.getX(i) + n.getY(i) * p.getY(i) + n.getZ(i) * p.getZ(i),
      ).toBeGreaterThan(0.95)
  })

  it('경위도 UV: 경도 0°는 u = 0.5, 북극은 v = 1, 이음매를 걸친 삼각형은 u를 이어 붙인다', () => {
    const toward = (x: number, y: number, z: number) =>
      directionUv(
        new BufferAttribute(new Float32Array([x, y, z, 0, 0, 0, 0, 0, 0]), 3),
      )
    expect(toward(1, 0, 0)[0]).toBeCloseTo(0.5, 6)
    expect(toward(0, 1, 0)[1]).toBeCloseTo(1, 6)
    // 경도 179°·−179° 근처 꼭짓점이 한 삼각형: u가 0 근처·1 근처로 갈라지지 않게
    const a = (179 * Math.PI) / 180
    const b = (-179 * Math.PI) / 180
    const uv = directionUv(
      new BufferAttribute(
        new Float32Array([
          Math.cos(a),
          0,
          -Math.sin(a),
          Math.cos(b),
          0,
          -Math.sin(b),
          Math.cos(a),
          0.1,
          -Math.sin(a),
        ]),
        3,
      ),
    )
    const us = [uv[0]!, uv[2]!, uv[4]!]
    expect(Math.max(...us) - Math.min(...us)).toBeLessThan(0.05)
  })

  it('고리처럼 납작한 덩어리는 빼고(keepRings면 남기고) 공만 반지름 1로 맞춘다', () => {
    const scene = new Group()
    scene.add(new Mesh(new SphereGeometry(1, 16, 8)))
    // 행성 반지름의 2배까지 뻗은 납작한 고리
    scene.add(new Mesh(new RingGeometry(1.3, 2, 32).rotateX(-Math.PI / 2)))
    const planet = prepareBodyGeometry(scene, {
      turn: 0,
      tilt: 0,
      keepRings: false,
    })
    expect(Math.min(...radii(planet))).toBeGreaterThan(0.95)
    const withRing = prepareBodyGeometry(scene, {
      turn: 0,
      tilt: 0,
      keepRings: true,
    })
    // 고리를 남기면 가장 먼 고리 끝이 반지름 1이 되어 공은 절반 크기
    expect(Math.min(...radii(withRing))).toBeLessThan(0.6)
  })
})
