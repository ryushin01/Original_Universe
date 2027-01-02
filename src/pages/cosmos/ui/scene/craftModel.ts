/** 우주선의 3D 모형. 종류별로 저폴리 도형을 조립하며, 실제보다 훨씬 크게 그립니다(실제 크기로는 보이지 않음) */
import {
  AmbientLight,
  BoxGeometry,
  Color,
  CylinderGeometry,
  DirectionalLight,
  DoubleSide,
  Group,
  IcosahedronGeometry,
  LatheGeometry,
  Mesh,
  MeshStandardMaterial,
  Scene,
  SphereGeometry,
  Vector2,
  Vector3,
} from 'three'
import type { BufferGeometry } from 'three'
import type { Vec3 } from '@/shared/lib'
import type { CraftInfo } from '../../model/things'

const paint = (color: string, metalness = 0.5, roughness = 0.45) =>
  new MeshStandardMaterial({ color, metalness, roughness, side: DoubleSide })
const GOLD = paint('#d9a441', 0.8, 0.35)
const WHITE = paint('#e9edf2', 0.1, 0.6)
const PANEL = paint('#22408a', 0.4, 0.3)
const DARK = paint('#4a4f59', 0.6, 0.5)
const SILVER = paint('#b8c0cc', 0.9, 0.25)

const ROCK = new MeshStandardMaterial({
  color: '#8d8378',
  metalness: 0,
  roughness: 1,
  flatShading: true,
})
/** 감자 모양의 소행성: 공의 면을 물결 몇 겹과 구덩이로 눌러 만듦 */
function boulder(): BufferGeometry {
  const geometry = new IcosahedronGeometry(0.82, 44)
  const at = geometry.getAttribute('position')
  const v = new Vector3()
  const pits = Array.from({ length: 26 }, (_, i) => {
    // 고르게 흩어진 자리에 크기가 다른 구덩이
    const y = 1 - (2 * (i + 0.5)) / 26
    const turn = i * 2.39996
    const r = Math.sqrt(1 - y * y)
    return {
      way: new Vector3(Math.cos(turn) * r, y, Math.sin(turn) * r),
      wide: 0.1 + 0.2 * ((i * 0.618034) % 1),
    }
  })
  for (let i = 0; i < at.count; i++) {
    v.fromBufferAttribute(at, i).normalize()
    let high =
      1 +
      0.1 * Math.sin(2.3 * v.x + 1.1) * Math.cos(1.9 * v.z) +
      0.05 * Math.sin(5.7 * v.y + 3.1 * v.x) +
      0.018 * Math.sin(17 * v.z + 13 * v.x) * Math.sin(15 * v.y)
    for (const { way, wide } of pits) {
      const gap = v.angleTo(way) / wide
      if (gap < 1.25)
        high += wide * (gap < 1 ? 0.28 * (gap * gap - 1) : 0.12 * (1.25 - gap))
    }
    v.multiplyScalar(0.82 * high)
    at.setXYZ(i, v.x * 1.2, v.y * 0.86, v.z * 0.94)
  }
  geometry.computeVertexNormals()
  return geometry
}

const box = (w: number, h: number, d: number) => new BoxGeometry(w, h, d)
const rod = (r: number, h: number) => new CylinderGeometry(r, r, h, 12)
/** 접시 안테나: 포물선을 돌린 얇은 면 */
const bowl = (r: number) =>
  new LatheGeometry(
    Array.from(
      { length: 12 },
      (_, i) => new Vector2((r * i) / 11, 0.3 * r * (i / 11) ** 2),
    ),
    40,
  )

function part(
  group: Group,
  geometry: BufferGeometry,
  material: MeshStandardMaterial,
  at: Vec3,
  turn: Vec3 = [0, 0, 0],
) {
  const mesh = new Mesh(geometry, material)
  mesh.position.set(...at)
  mesh.rotation.set(...turn)
  group.add(mesh)
}

const QUARTER = Math.PI / 2
/** 반지름 1 안에 드는 크기로 만듦 */
function build(shape: CraftInfo['shape']): Group {
  const g = new Group()
  if (shape === 'rock') {
    part(g, boulder(), ROCK, [0, 0, 0])
  } else if (shape === 'dish') {
    part(g, bowl(0.52), WHITE, [0, 0.14, 0])
    part(g, rod(0.02, 0.3), SILVER, [0, 0.36, 0])
    part(g, new SphereGeometry(0.05, 16, 12), SILVER, [0, 0.52, 0])
    part(g, new CylinderGeometry(0.24, 0.24, 0.16, 10), GOLD, [0, 0.02, 0])
    part(g, rod(0.014, 1.1), SILVER, [0.62, -0.02, 0], [0, 0, QUARTER])
    part(g, rod(0.014, 0.8), SILVER, [-0.5, -0.08, 0.12], [0, 0.3, QUARTER])
    for (let i = 0; i < 3; i++)
      part(
        g,
        rod(0.055, 0.17),
        DARK,
        [-0.62 - i * 0.12, -0.1, 0.16],
        [0, 0.3, QUARTER],
      )
    part(g, box(0.1, 0.1, 0.16), WHITE, [1, 0, 0])
  } else if (shape === 'scope') {
    part(g, rod(0.24, 0.95), SILVER, [0, 0.1, 0])
    part(g, rod(0.215, 0.02), DARK, [0, 0.582, 0])
    part(g, rod(0.27, 0.34), WHITE, [0, -0.44, 0])
    part(g, box(0.86, 0.42, 0.015), PANEL, [0.7, 0, 0])
    part(g, box(0.86, 0.42, 0.015), PANEL, [-0.7, 0, 0])
    part(g, rod(0.25, 0.02), SILVER, [0, 0.68, -0.25], [-0.9, 0, 0])
  } else if (shape === 'shield') {
    part(g, new CylinderGeometry(0.62, 0.58, 0.1, 6), WHITE, [0, 0.5, 0])
    part(g, new CylinderGeometry(0.1, 0.22, 0.5, 6), DARK, [0, 0.18, 0])
    part(g, box(0.3, 0.34, 0.3), GOLD, [0, -0.2, 0])
    part(g, box(0.4, 0.14, 0.015), PANEL, [0.4, -0.05, 0], [0, 0, 0.5])
    part(g, box(0.4, 0.14, 0.015), PANEL, [-0.4, -0.05, 0], [0, 0, -0.5])
  } else if (shape === 'lander') {
    part(g, new CylinderGeometry(0.42, 0.46, 0.26, 8), GOLD, [0, 0.02, 0])
    part(g, box(0.42, 0.34, 0.42), SILVER, [0, 0.3, 0])
    part(g, bowl(0.18), WHITE, [0.2, 0.55, 0], [0.5, 0, -0.5])
    for (let i = 0; i < 4; i++) {
      const a = (i + 0.5) * QUARTER
      part(
        g,
        rod(0.025, 0.62),
        SILVER,
        [Math.cos(a) * 0.55, -0.2, Math.sin(a) * 0.55],
        [Math.sin(a) * 0.6, 0, -Math.cos(a) * -0.6],
      )
      part(g, rod(0.1, 0.03), SILVER, [
        Math.cos(a) * 0.72,
        -0.46,
        Math.sin(a) * 0.72,
      ])
    }
  } else if (shape === 'rover') {
    part(g, box(0.86, 0.14, 0.56), WHITE, [0, 0, 0])
    part(g, box(1, 0.02, 0.7), PANEL, [0, 0.09, 0])
    part(g, rod(0.03, 0.5), SILVER, [0.32, 0.34, 0.1])
    part(g, box(0.22, 0.1, 0.1), WHITE, [0.32, 0.62, 0.1])
    for (const x of [-0.38, 0, 0.38])
      for (const z of [-0.38, 0.38])
        part(g, rod(0.14, 0.11), DARK, [x, -0.2, z], [QUARTER, 0, 0])
  } else {
    part(g, box(0.42, 0.5, 0.42), GOLD, [0, 0, 0])
    part(g, box(0.72, 0.36, 0.015), PANEL, [0.66, 0, 0])
    part(g, box(0.72, 0.36, 0.015), PANEL, [-0.66, 0, 0])
    part(g, bowl(0.26), WHITE, [0, 0.3, 0])
    part(g, rod(0.016, 0.16), SILVER, [0, 0.42, 0])
    part(g, rod(0.06, 0.14), DARK, [0.1, -0.3, 0.1])
  }
  return g
}

/** 모형 하나를 따로 둔 장면. 앞뒤를 가려야 해서 본 장면 위에 깊이를 비우고 그림 */
export class CraftModel {
  readonly scene = new Scene()
  private readonly holder = new Group()
  private readonly sun = new DirectionalLight(new Color('#fff6e4'), 3.4)
  private shape?: string

  constructor() {
    this.scene.add(
      new AmbientLight('#8fb2ff', 0.7),
      this.sun,
      this.sun.target,
      this.holder,
    )
  }

  /** at은 카메라에서 본 자리를 모형 크기로 나눈 값, sun은 해의 방향 */
  pose(
    shape: CraftInfo['shape'],
    at: Vec3,
    sun: Vec3,
    up: Vec3 | undefined,
    time: number,
  ) {
    if (this.shape !== shape) {
      this.holder.clear()
      this.holder.add(build(shape))
      this.shape = shape
    }
    this.holder.position.set(...at)
    this.sun.position.set(
      at[0] + sun[0] * 10,
      at[1] + sun[1] * 10,
      at[2] + sun[2] * 10,
    )
    this.sun.target.position.set(...at)
    if (up) {
      // 내려앉은 것은 땅에 바로 세움
      this.holder.up.set(0, 1, 0)
      this.holder.quaternion.setFromUnitVectors(
        this.holder.up,
        this.holder.position.clone().set(...up),
      )
    } else this.holder.rotation.set(0.5, time * 0.12, 0.25)
  }
}
