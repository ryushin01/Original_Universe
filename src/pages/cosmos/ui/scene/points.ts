/** 점으로 그리는 층: 별 10만 개, 은하 21만 개, 퀘이사. 먼 것은 그 거리에 다가갈 때 받습니다 */
import {
  AdditiveBlending,
  BufferAttribute,
  BufferGeometry,
  Points,
  ShaderMaterial,
  Vector3,
} from 'three'
import type { Group, IUniform } from 'three'
import { smoothstep } from '@/shared/lib'
import type { Vec3 } from '@/shared/lib'
import { buffer, loadStarNames } from '../../model/data'
import { starColor } from '../../model/stars'
import { STAR_NAMES } from '../../model/starNames'
import type { Thing } from '../../model/things'
import { apparentMagnitude } from '../../model/units'
import {
  DWARF_VERTEX,
  GALAXY_VERTEX,
  QUASAR_VERTEX,
  SOFT_FRAGMENT,
  STAR_FRAGMENT,
  STAR_VERTEX,
} from './shaders'

/** 모든 층이 함께 받는 한 장면의 값. 카메라는 늘 원점에 있고 대상이 반대로 움직임 */
export interface Frame {
  /** 카메라 자리(파섹, 태양 기준) */
  camera: Vec3
  /** 태양에서 카메라까지 */
  fromSun: number
  /** 거리 1에서 크기 1인 것이 차지하는 픽셀 수 */
  scale: number
  pixel: number
  time: number
  /** 희미한 별을 어디까지 보일지(등급) */
  limit: number
}

/** 두 거리 사이를 로그로 부드럽게 (0 → 1) */
export const fade = (from: number, to: number, distance: number) =>
  smoothstep(Math.log(from), Math.log(to), Math.log(Math.max(distance, 1e-12)))

/** 더하기 합성, 앞뒤 가리기 없음 */
export function glow(
  vertexShader: string,
  fragmentShader: string,
  uniforms: Record<string, IUniform>,
) {
  return new ShaderMaterial({
    vertexShader,
    fragmentShader,
    uniforms,
    transparent: true,
    depthTest: false,
    depthWrite: false,
    blending: AdditiveBlending,
  })
}

const STAR_BYTES = 20
/** 먼저 받는 가장 밝은 별의 수 */
export const STAR_TILE = 4096

/** 16비트로 눌러 둔 좌표를 되돌림 */
function unpack(data: ArrayBuffer, reach: number, count: number) {
  const view = new DataView(data)
  const position = new Float32Array(count * 3)
  for (let i = 0; i < count; i++)
    for (let k = 0; k < 3; k++)
      position[i * 3 + k] = (view.getInt16(i * 8 + k * 2, true) / 32767) * reach
  return { view, position }
}

function addPoints(
  group: Group,
  material: ShaderMaterial,
  attributes: Record<string, BufferAttribute>,
  order: number,
) {
  const geometry = new BufferGeometry()
  for (const [name, attribute] of Object.entries(attributes))
    geometry.setAttribute(name, attribute)
  const points = new Points(geometry, material)
  // 카메라를 원점에 두고 옮기므로 three.js의 화면 밖 판정은 쓰지 않음
  points.frustumCulled = false
  points.renderOrder = order
  group.add(points)
  return points
}

export class StarField {
  /** 화면에 올라온 별 수와 묶음 수 */
  count = 0
  tiles = 0
  private position = new Float32Array()
  private mag = new Float32Array()
  private ci = new Float32Array()
  private hip = new Uint32Array()
  private points?: Points
  private geometry?: BufferGeometry
  private total = 0
  private names = new Map<number, Thing>()
  readonly named: Thing[] = []
  /** 목록 밖의 별. 지도를 연 뒤에 더해짐 */
  readonly hosts: Thing[] = []
  private extra?: Points
  private readonly skip = new Vector3(1e9, 0, 0)
  private readonly material: ShaderMaterial

  constructor(private readonly group: Group) {
    this.material = glow(STAR_VERTEX, STAR_FRAGMENT, {
      uLimit: { value: 11 },
      uPixel: { value: 1 },
      uSkip: { value: this.skip },
    })
  }

  async load() {
    const [data, rows] = await Promise.all([
      buffer('stars.bin'),
      loadStarNames(),
    ])
    const view = new DataView(data)
    const n = data.byteLength / STAR_BYTES
    this.total = n
    this.position = new Float32Array(n * 3)
    this.mag = new Float32Array(n)
    this.ci = new Float32Array(n)
    this.hip = new Uint32Array(n)
    const tint = new Float32Array(n * 3)
    for (let i = 0; i < n; i++) {
      const at = i * STAR_BYTES
      for (let k = 0; k < 3; k++)
        this.position[i * 3 + k] = view.getFloat32(at + k * 4, true)
      this.mag[i] = view.getInt16(at + 12, true) / 100
      this.ci[i] = view.getInt16(at + 14, true) / 1000
      this.hip[i] = view.getUint32(at + 16, true)
      tint.set(starColor(this.ci[i]), i * 3)
    }
    for (const [i, name, spectrum, mag, planets] of rows) {
      const thing = this.thing(i, name, spectrum, mag, planets)
      this.names.set(i, thing)
      this.named.push(thing)
    }
    this.points = addPoints(
      this.group,
      this.material,
      {
        position: new BufferAttribute(this.position, 3),
        mag: new BufferAttribute(this.mag, 1),
        tint: new BufferAttribute(tint, 3),
      },
      10,
    )
    this.geometry = this.points.geometry
    this.show(1)
  }

  private show(tiles: number) {
    this.tiles = Math.min(tiles, Math.ceil(this.total / STAR_TILE))
    // 태양을 더해 셈 (별 자료에는 태양이 따로 없음)
    this.count = Math.min(this.total, this.tiles * STAR_TILE) + 1
    this.geometry?.setDrawRange(0, this.count - 1)
  }

  private thing(
    i: number,
    name: string,
    spectrum: string,
    mag: number,
    planets?: number,
  ): Thing {
    const p: Vec3 = [
      this.position[i * 3],
      this.position[i * 3 + 1],
      this.position[i * 3 + 2],
    ]
    return {
      key: `star:${i}`,
      id: `${i}`,
      kind: 'star',
      name: { ko: STAR_NAMES[name] ?? name, en: name },
      at: () => p,
      r: 2.2545e-8,
      M: this.mag[i],
      ci: this.ci[i],
      hip: this.hip[i],
      spectrum,
      mag,
      planets,
    }
  }

  /** 히파르코스 목록에 없는, 행성을 거느린 별(트라피스트-1 등)을 더함 */
  add(hosts: Thing[]) {
    const n = hosts.length
    const position = new Float32Array(hosts.flatMap((star) => star.at()))
    const tint = new Float32Array(n * 3)
    hosts.forEach((star, i) => tint.set(starColor(star.ci ?? 1), i * 3))
    this.extra = addPoints(
      this.group,
      this.material,
      {
        position: new BufferAttribute(position, 3),
        mag: new BufferAttribute(
          new Float32Array(hosts.map((star) => star.M ?? 9)),
          1,
        ),
        tint: new BufferAttribute(tint, 3),
      },
      10,
    )
    this.hosts.push(...hosts)
  }

  /** 번호로 별을 얻음. 따로 적힌 이름이 없으면 히파르코스 번호로 */
  get(i: number): Thing {
    const known = this.names.get(i)
    if (known) return known
    const d = Math.hypot(
      this.position[i * 3],
      this.position[i * 3 + 1],
      this.position[i * 3 + 2],
    )
    const name = this.hip[i] ? `HIP ${this.hip[i]}` : `HYG ${i + 1}`
    return this.thing(i, name, '', apparentMagnitude(this.mag[i], d))
  }

  /** 가까이 찾아간 별은 원반으로 따로 그리므로 점에서 뺌 */
  hide(at: Vec3 | undefined, camera: Vec3) {
    if (at)
      this.skip.set(at[0] - camera[0], at[1] - camera[1], at[2] - camera[2])
    else this.skip.set(1e9, 0, 0)
  }

  update(frame: Frame) {
    if (!this.points) return
    this.points.visible = frame.fromSun < 3e5
    this.points.position.set(
      -frame.camera[0],
      -frame.camera[1],
      -frame.camera[2],
    )
    if (this.extra) {
      this.extra.visible = this.points.visible
      this.extra.position.copy(this.points.position)
    }
    this.material.uniforms.uLimit.value = frame.limit
    this.material.uniforms.uPixel.value = frame.pixel
    // 가까이 올수록 더 희미한 별 묶음까지 차례로 켬
    const want = frame.fromSun > 2e5 ? 1 : Infinity
    if (this.tiles < want && this.tiles * STAR_TILE < this.total)
      this.show(this.tiles + 1)
  }

  /** 누른 자리에서 가장 가까운(밝은 쪽 우선) 별 */
  pick(
    toScreen: (x: number, y: number, z: number) => [number, number] | null,
    at: [number, number],
    camera: Vec3,
    limit: number,
    reach = 12,
  ): Thing | undefined {
    let best = -1
    let score = Infinity
    let host: Thing | undefined
    for (let i = 0; i < this.count - 1; i++) {
      const x = this.position[i * 3] - camera[0]
      const y = this.position[i * 3 + 1] - camera[1]
      const z = this.position[i * 3 + 2] - camera[2]
      const seen = apparentMagnitude(this.mag[i], Math.hypot(x, y, z))
      if (seen > limit) continue
      const s = toScreen(x, y, z)
      if (!s) continue
      const gap = (s[0] - at[0]) ** 2 + (s[1] - at[1]) ** 2
      if (gap > reach * reach || gap + 20 * seen >= score) continue
      score = gap + 20 * seen
      best = i
    }
    for (const star of this.hosts) {
      const p = star.at()
      const [x, y, z] = [p[0] - camera[0], p[1] - camera[1], p[2] - camera[2]]
      const seen = apparentMagnitude(star.M ?? 9, Math.hypot(x, y, z))
      if (seen > limit) continue
      const s = toScreen(x, y, z)
      if (!s) continue
      const gap = (s[0] - at[0]) ** 2 + (s[1] - at[1]) ** 2
      if (gap > reach * reach || gap + 20 * seen >= score) continue
      score = gap + 20 * seen
      host = star
    }
    return host ?? (best < 0 ? undefined : this.get(best))
  }
}

/** 은하 21만 개와 퀘이사 6만 개. 휴대폰은 먼 것을 절반만 */
export class DeepField {
  private near?: Points
  private dwarfs?: Points
  private far?: Points
  private quasars?: Points
  private started = new Set<string>()
  private readonly nearMaterial = this.galaxies(2.6e7)
  private readonly farMaterial = this.galaxies(1.6e8)
  private readonly dwarfMaterial = glow(DWARF_VERTEX, SOFT_FRAGMENT, {
    uPixel: { value: 1 },
    uAlpha: { value: 0 },
    uScale: { value: 1 },
  })
  private readonly quasarMaterial = glow(QUASAR_VERTEX, SOFT_FRAGMENT, {
    uPixel: { value: 1 },
    uAlpha: { value: 0 },
  })

  constructor(
    private readonly group: Group,
    private readonly small: boolean,
  ) {}

  private galaxies(reach: number) {
    return glow(GALAXY_VERTEX, SOFT_FRAGMENT, {
      uPixel: { value: 1 },
      uAlpha: { value: 0 },
      uReach: { value: reach },
    })
  }

  /** 한 번만 받음. 실패하면 다음에 다시 시도할 수 있게 표시를 지움 */
  private once(name: string, job: () => Promise<void>) {
    if (this.started.has(name)) return
    this.started.add(name)
    job().catch(() => setTimeout(() => this.started.delete(name), 4000))
  }

  private async loadGalaxies(
    name: string,
    reach: number,
    material: ShaderMaterial,
    share = 1,
  ) {
    const data = await buffer(name)
    const n = Math.floor((data.byteLength / 8) * share)
    const { view, position } = unpack(data, reach, n)
    const info = new Uint8Array(n * 2)
    for (let i = 0; i < n; i++) {
      info[i * 2] = view.getUint8(i * 8 + 6)
      info[i * 2 + 1] = view.getUint8(i * 8 + 7)
    }
    return addPoints(
      this.group,
      material,
      {
        position: new BufferAttribute(position, 3),
        data: new BufferAttribute(info, 2, true),
      },
      2,
    )
  }

  /** 가까운 왜소은하를 옅은 빛 뭉치로 더함 */
  add(dwarfs: Thing[]) {
    this.dwarfs = addPoints(
      this.group,
      this.dwarfMaterial,
      {
        position: new BufferAttribute(
          new Float32Array(dwarfs.flatMap((dwarf) => dwarf.at())),
          3,
        ),
        size: new BufferAttribute(
          new Float32Array(dwarfs.map((dwarf) => dwarf.r)),
          1,
        ),
      },
      2,
    )
  }

  private async loadQuasars() {
    const data = await buffer('quasars.bin')
    const n = Math.floor((data.byteLength / 8) * (this.small ? 0.5 : 1))
    const { view, position } = unpack(data, 9.5e9, n)
    const z = new Float32Array(n)
    for (let i = 0; i < n; i++) z[i] = view.getUint16(i * 8 + 6, true) / 1000
    this.quasars = addPoints(
      this.group,
      this.quasarMaterial,
      {
        position: new BufferAttribute(position, 3),
        z: new BufferAttribute(z, 1),
      },
      3,
    )
  }

  update(frame: Frame) {
    const d = frame.fromSun
    if (d > 1e5)
      this.once('near', async () => {
        this.near = await this.loadGalaxies(
          'galaxies-near.bin',
          3.2e8,
          this.nearMaterial,
        )
      })
    if (d > 2e7)
      this.once('far', async () => {
        this.far = await this.loadGalaxies(
          'galaxies-far.bin',
          1.1e9,
          this.farMaterial,
          this.small ? 0.5 : 1,
        )
      })
    if (d > 6e8) this.once('quasars', () => this.loadQuasars())
    const quiet = 1 - 0.75 * fade(1.5e9, 8e9, d)
    const shown: [Points | undefined, ShaderMaterial, number][] = [
      [this.near, this.nearMaterial, fade(1.5e5, 2e6, d) * quiet],
      [this.dwarfs, this.dwarfMaterial, fade(1.2e4, 5e4, d) * quiet],
      [this.far, this.farMaterial, fade(3e7, 3e8, d) * quiet],
      [
        this.quasars,
        this.quasarMaterial,
        fade(1.2e9, 5e9, d) *
          (this.small ? 0.8 : 0.55) *
          (1 - 0.5 * fade(1.5e10, 5e10, d)),
      ],
    ]
    this.dwarfMaterial.uniforms.uScale.value = frame.scale
    for (const [points, material, alpha] of shown) {
      if (!points) continue
      points.visible = alpha > 0.004
      points.position.set(-frame.camera[0], -frame.camera[1], -frame.camera[2])
      material.uniforms.uAlpha.value = alpha
      material.uniforms.uPixel.value = frame.pixel
    }
  }

  /** 누른 자리의 은하 점. 이름이 없으면 목록 번호로 부름 */
  pick(
    toScreen: (x: number, y: number, z: number) => [number, number] | null,
    at: [number, number],
    camera: Vec3,
    reach = 12,
  ): Thing | undefined {
    let found: Thing | undefined
    let least = reach
    for (const [points, label, name] of [
      [this.near, '2MRS', '2MASS'],
      [this.far, 'SDSS', 'Sloan'],
    ] as const) {
      if (!points?.visible) continue
      const position = points.geometry.getAttribute('position')
      const data = points.geometry.getAttribute('data')
      for (let i = 0; i < position.count; i++) {
        const p: Vec3 = [position.getX(i), position.getY(i), position.getZ(i)]
        const screen = toScreen(
          p[0] - camera[0],
          p[1] - camera[1],
          p[2] - camera[2],
        )
        if (!screen) continue
        const gap = Math.hypot(screen[0] - at[0], screen[1] - at[1])
        if (gap >= least) continue
        least = gap
        found = {
          key: `galaxy:${label}-${i}`,
          id: `${label}-${i}`,
          kind: 'galaxy',
          name: { ko: `${label} 은하 ${i + 1}`, en: `${name} galaxy ${i + 1}` },
          at: () => p,
          r: 15000,
          M: -15 - data.getX(i) * 10.2,
        }
      }
    }
    return found
  }
}
