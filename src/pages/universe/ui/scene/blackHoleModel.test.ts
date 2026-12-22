/**
 * 테스트: 블랙홀 3D 모델을 장면에 맞게 다듬기 (크기·가운데 맞추기, 빛 없이 보이는 재질로 바꾸기)
 */
import {
  Box3,
  Color,
  Group,
  Mesh,
  MeshBasicMaterial,
  MeshStandardMaterial,
  SphereGeometry,
  Texture,
  Vector3,
} from 'three'
import { describe, expect, it } from 'vitest'
import { prepareEffectModel } from './blackHoleModel'

describe('블랙홀 3D 모델 다듬기', () => {
  it('가운데를 원점에, 가장 긴 쪽의 절반을 1로 맞춘다', () => {
    const scene = new Group()
    const disk = new Mesh(new SphereGeometry(5), new MeshStandardMaterial())
    disk.position.set(40, 0, 0)
    disk.scale.set(1, 0.2, 1)
    scene.add(disk)
    const object = prepareEffectModel(scene)
    object.updateMatrixWorld(true)
    const box = new Box3().setFromObject(object)
    const size = box.getSize(new Vector3())
    const center = box.getCenter(new Vector3())
    expect(size.x).toBeCloseTo(2, 2)
    expect(size.y).toBeCloseTo(0.4, 2)
    expect(center.length()).toBeCloseTo(0, 3)
  })

  it('스스로 빛나는 재질은 그 빛과 지도를 색으로 쓰는 재질로 바꾼다 (장면에 조명이 없음)', () => {
    const glow = new Texture()
    const scene = new Group()
    scene.add(
      new Mesh(
        new SphereGeometry(1),
        new MeshStandardMaterial({
          color: '#000000',
          emissive: '#ff8000',
          emissiveIntensity: 2,
          emissiveMap: glow,
          transparent: true,
          opacity: 0.5,
        }),
      ),
    )
    const object = prepareEffectModel(scene)
    const materials: unknown[] = []
    object.traverse((child) => {
      if (child instanceof Mesh) materials.push(child.material)
    })
    const material = materials[0]
    expect(material).toBeInstanceOf(MeshBasicMaterial)
    if (!(material instanceof MeshBasicMaterial)) return
    expect(material.map).toBe(glow)
    expect(material.color.r).toBeCloseTo(new Color('#ff8000').r * 2, 3)
    expect(material.transparent).toBe(true)
    expect(material.opacity).toBe(0.5)
  })

  it('빛나지 않는 재질은 기본 색 그대로 (검은 사건의 지평선은 검게)', () => {
    const scene = new Group()
    scene.add(
      new Mesh(
        new SphereGeometry(1),
        new MeshStandardMaterial({ color: '#000000' }),
      ),
    )
    const object = prepareEffectModel(scene)
    let color: Color | undefined
    object.traverse((child) => {
      if (child instanceof Mesh && child.material instanceof MeshBasicMaterial)
        color = child.material.color
    })
    expect(color?.getHex()).toBe(0x000000)
  })
})
