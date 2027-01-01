/** 사진으로 그리는 층: 온 하늘, 우리 은하, 이름난 은하·성운, 우주 배경 복사 */
import {
  BackSide,
  BufferAttribute,
  BufferGeometry,
  DoubleSide,
  FrontSide,
  LinearFilter,
  Mesh,
  MeshBasicMaterial,
  Points,
  SRGBColorSpace,
  SphereGeometry,
  Texture,
  TextureLoader,
} from 'three'
import type { Group, PerspectiveCamera, ShaderMaterial } from 'three'
import {
  add,
  cross,
  dot,
  gaussian,
  length,
  normalize,
  scale,
  seededRandom,
  smoothstep,
  sub,
} from '@/shared/lib'
import type { Vec3 } from '@/shared/lib'
import { EDGE_RADIUS, pictureUrl } from '../../model/data'
import type { Catalog } from '../../model/data'
import type { Thing } from '../../model/things'
import { GALAXY_CENTER, GALAXY_UP, GALAXY_X, GALAXY_Y } from '../../model/units'
import { fade, glow } from './points'
import type { Frame } from './points'
import {
  DUST_VERTEX,
  PICTURE_FRAGMENT,
  PICTURE_VERTEX,
  SKY_FRAGMENT,
  SKY_VERTEX,
  SOFT_FRAGMENT,
} from './shaders'

/** 아직 그림이 오기 전에 쓰는 검은 한 점 */
const BLANK = new Texture()
const loader = new TextureLoader()

/** 그림 한 장. 화면 공간 셰이더가 밝기를 그대로 쓰므로 색 변환은 하지 않음 */
async function picture(name: string, mipmaps = true): Promise<Texture> {
  const texture = await loader.loadAsync(pictureUrl(name))
  texture.anisotropy = 8
  if (!mipmaps) {
    texture.generateMipmaps = false
    texture.minFilter = LinearFilter
    texture.anisotropy = 1
  }
  return texture
}

function pictureMaterial(near: number) {
  const material = glow(PICTURE_VERTEX, PICTURE_FRAGMENT, {
    uMap: { value: BLANK },
    uAlpha: { value: 0 },
    uNear: { value: near },
    uGamma: { value: 1 },
    uDeep: { value: 0 },
    uEdge: { value: 0 },
  })
  material.side = DoubleSide
  return material
}

/** 그림을 작게 읽어 픽셀 값을 얻음 */
function pixels(texture: Texture, size: number): Uint8ClampedArray {
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = size
  const context = canvas.getContext('2d', { willReadFrequently: true })
  if (!context) return new Uint8ClampedArray(size * size * 4)
  const image: unknown = texture.image
  if (image instanceof HTMLImageElement)
    context.drawImage(image, 0, 0, size, size)
  return context.getImageData(0, 0, size, size).data
}

/**
 * 그림의 밝은 곳에서 알갱이를 뽑아 두께를 줌. 옆에서 보아도 얇은 종이로 보이지 않게 함.
 * place는 그림 위치(0~1)와 난수·밝기를 받아 3차원 자리를 돌려줌
 */
function dust(
  texture: Texture,
  count: number,
  grain: number,
  place: (u: number, v: number, random: number, light: number) => Vec3 | null,
): Points<BufferGeometry, ShaderMaterial> {
  const size = 256
  const data = pixels(texture, size)
  const sum = new Float32Array(size * size)
  let total = 0
  for (let i = 0; i < size * size; i++) {
    const light = Math.max(data[i * 4], data[i * 4 + 1], data[i * 4 + 2]) / 255
    total += light < 0.05 ? 0 : light ** 1.6
    sum[i] = total
  }
  const random = seededRandom(7654321)
  const position: number[] = []
  const tint: number[] = []
  const sizes: number[] = []
  for (let n = 0; n < count; n++) {
    const want = random() * total
    // 밝기 누적표에서 이분 탐색
    let low = 0
    let high = size * size - 1
    while (low < high) {
      const middle = (low + high) >> 1
      if (sum[middle] < want) low = middle + 1
      else high = middle
    }
    const light = Math.max(
      data[low * 4],
      data[low * 4 + 1],
      data[low * 4 + 2],
      1,
    )
    const at = place(
      ((low % size) + random()) / size,
      1 - (Math.floor(low / size) + random()) / size,
      gaussian(random),
      light / 255,
    )
    if (!at) continue
    position.push(...at)
    for (let k = 0; k < 3; k++) tint.push((data[low * 4 + k] / light) ** 1.25)
    sizes.push(grain * (0.6 + 0.9 * random()))
  }
  const geometry = new BufferGeometry()
  geometry.setAttribute(
    'position',
    new BufferAttribute(new Float32Array(position), 3),
  )
  geometry.setAttribute('tint', new BufferAttribute(new Float32Array(tint), 3))
  geometry.setAttribute('size', new BufferAttribute(new Float32Array(sizes), 1))
  const points = new Points(
    geometry,
    glow(DUST_VERTEX, SOFT_FRAGMENT, {
      uScale: { value: 800 },
      uPixel: { value: 1 },
      uGain: { value: 0 },
    }),
  )
  points.frustumCulled = false
  return points
}

/** 두 축으로 펼친 사각형 (가운데가 원점). depth를 주면 그만큼 앞뒤로 민 격자 */
function sheet(
  right: Vec3,
  up: Vec3,
  half: number,
  out?: Vec3,
  depth?: (u: number, v: number) => number,
) {
  const steps = depth ? 96 : 1
  const position: number[] = []
  const uv: number[] = []
  const index: number[] = []
  for (let j = 0; j <= steps; j++)
    for (let i = 0; i <= steps; i++) {
      const u = i / steps
      const v = j / steps
      const push =
        depth && out ? scale(out, depth(u, v)) : ([0, 0, 0] satisfies Vec3)
      position.push(
        ...add(
          add(
            scale(right, (u - 0.5) * 2 * half),
            scale(up, (v - 0.5) * 2 * half),
          ),
          push,
        ),
      )
      uv.push(u, v)
      if (i < steps && j < steps) {
        const a = j * (steps + 1) + i
        index.push(a, a + 1, a + steps + 1, a + 1, a + steps + 2, a + steps + 1)
      }
    }
  const geometry = new BufferGeometry()
  geometry.setAttribute(
    'position',
    new BufferAttribute(new Float32Array(position), 3),
  )
  geometry.setAttribute('uv', new BufferAttribute(new Float32Array(uv), 2))
  geometry.setIndex(index)
  return geometry
}

/** 하늘에서 그 방향을 볼 때의 오른쪽(서쪽)·위쪽(북쪽) 축 */
function skyAxes(at: Vec3): { way: Vec3; west: Vec3; north: Vec3 } {
  const way = normalize(at)
  const flat = Math.hypot(way[0], way[1])
  // 사진은 동쪽이 왼쪽이므로 오른쪽은 서쪽(적경이 줄어드는 쪽)
  const west: Vec3 = [way[1] / flat, -way[0] / flat, 0]
  return { way, west, north: normalize(cross(west, way)) }
}

interface Shot {
  thing: Thing
  at: Vec3
  mesh: Mesh<BufferGeometry, ShaderMaterial>
  /** 0 아직 · 1 받는 중 · 2 작은 그림 · 3 큰 그림 받는 중 · 4 큰 그림 */
  level: number
  /** 원반의 면 방향. 없으면 늘 카메라를 보는 사진 */
  normal?: Vec3
  flatness: number
  grains?: Points<BufferGeometry, ShaderMaterial>
  deep: boolean
  way: Vec3
  north: Vec3
  west: Vec3
}

export interface Credit {
  what: Thing['name']
  credit: string
  src: string
}

export const CREDITS = {
  sky: {
    what: { ko: '하늘', en: 'The sky' },
    credit: 'NASA/Goddard SVS, ESA Gaia DR2',
    src: 'https://svs.gsfc.nasa.gov/4851',
  },
  milkyWay: {
    what: { ko: '우리 은하 상상도', en: 'Milky Way, artist’s impression' },
    credit: 'NASA/JPL-Caltech/R. Hurt',
    src: 'https://images.nasa.gov/details/PIA10748',
  },
  near: {
    what: { ko: '은하', en: 'Galaxies' },
    credit: '2MASS Redshift Survey (Huchra et al. 2012)',
    src: 'http://tdc-www.harvard.edu/2mrs/',
  },
  far: {
    what: { ko: '은하 지도', en: 'Galaxy map' },
    credit: 'Sloan Digital Sky Survey, DR18',
    src: 'https://www.sdss.org/dr18/',
  },
  quasars: {
    what: { ko: '퀘이사', en: 'Quasars' },
    credit: 'Milliquas v8 (Flesch 2023)',
    src: 'https://quasars.org/milliquas.htm',
  },
  edge: {
    what: { ko: '빅뱅의 잔광', en: 'The Big Bang’s afterglow' },
    credit: 'ESA · Planck Collaboration',
    src: 'https://pla.esac.esa.int/',
  },
} satisfies Record<string, Credit>

export class Pictures {
  credits: Credit[] = []
  private readonly sky: Mesh<SphereGeometry, ShaderMaterial>
  private readonly milkyWay: Mesh<BufferGeometry, ShaderMaterial>
  private milkyDust?: Points<BufferGeometry, ShaderMaterial>
  private milkyLevel = 0
  private readonly shots: Shot[] = []
  private edge?: Mesh<SphereGeometry, MeshBasicMaterial>
  private edgeAsked = false
  private stopped = false

  constructor(
    private readonly group: Group,
    private readonly small: boolean,
  ) {
    this.sky = new Mesh(
      new SphereGeometry(1, 48, 32),
      glow(SKY_VERTEX, SKY_FRAGMENT, {
        uMap: { value: BLANK },
        uAlpha: { value: 0 },
      }),
    )
    this.sky.material.side = BackSide
    this.put(this.sky, -10)
    this.load('sky-1024', false, (texture) =>
      this.swap(this.sky.material, texture),
    )
    if (!small)
      this.load('sky-4096', false, (texture) =>
        this.swap(this.sky.material, texture),
      )

    // 상상도에서 태양은 은하 가운데 바로 아래, 반쪽 폭의 0.47 자리에 있음
    const half = length(GALAXY_CENTER) / 0.47
    this.milkyWay = new Mesh(
      sheet(scale(GALAXY_Y, -1), GALAXY_X, half),
      pictureMaterial(half * 0.1),
    )
    this.put(this.milkyWay, -5)
    this.load('milkyway-512', true, (texture) => {
      this.swap(this.milkyWay.material, texture)
      this.milkyLevel = 1
      this.milkyDust = dust(
        texture,
        small ? 45000 : 130000,
        150,
        (u, v, random) => {
          const x = (2 * u - 1) * half
          const y = (2 * v - 1) * half
          const r = Math.hypot(x, y)
          // 가운데는 두툼하고 바깥으로 갈수록 얇은 원반
          const thick =
            r < 3200
              ? 620 * Math.exp(-((r / 2000) ** 2)) + 170
              : 130 + 0.008 * r
          return add(
            add(scale(GALAXY_Y, -x), scale(GALAXY_X, y)),
            scale(GALAXY_UP, random * thick),
          )
        },
      )
      this.put(this.milkyDust, -4)
    })
  }

  private put(object: Mesh | Points, order: number) {
    object.frustumCulled = false
    object.renderOrder = order
    object.visible = false
    this.group.add(object)
  }

  private load(
    name: string,
    mipmaps: boolean,
    done: (texture: Texture) => void,
    failed?: () => void,
  ) {
    picture(name, mipmaps)
      .then((texture) => (this.stopped ? texture.dispose() : done(texture)))
      .catch(() => failed?.())
  }

  private swap(material: ShaderMaterial, texture: Texture) {
    const before = material.uniforms.uMap.value
    material.uniforms.uMap.value = texture
    if (before instanceof Texture && before !== BLANK) before.dispose()
  }

  /** 이름난 은하와 성운의 사진을 제자리에 세움 */
  place(catalog: Catalog) {
    for (const thing of [...catalog.galaxies, ...catalog.nebulae]) {
      if (!thing.file || !thing.half) continue
      const at = thing.at()
      const { way, west, north } = skyAxes(at)
      const tilt = thing.tilt?.flat ? thing.tilt : undefined
      let right = west
      let up = north
      let normal: Vec3 | undefined
      let flatness = 1
      const material = pictureMaterial(thing.r * (tilt ? 0.25 : 0.5))
      let geometry: BufferGeometry
      if (tilt) {
        // 비스듬한 원반: 긴 축(방향각)은 하늘에 두고 짧은 축을 시선 쪽으로 기울여 원래의 둥근 원반으로 폄
        const angle = (tilt.pa * Math.PI) / 180
        const long = normalize(
          sub(scale(north, Math.cos(angle)), scale(west, Math.sin(angle))),
        )
        const short = normalize(cross(way, long))
        flatness = Math.max(0.2, 1 - tilt.e)
        const lean = Math.sqrt(1 - flatness * flatness)
        const inward = normalize(add(scale(short, flatness), scale(way, lean)))
        normal = normalize(cross(long, inward))
        const reach = thing.half
        geometry = sheet(long, inward, reach)
        // 펴진 원반의 점이 사진의 어느 곳인지 되짚어 그림 좌표를 정함
        const uv = geometry.getAttribute('uv')
        const wide = Math.min(1 / flatness, (thing.r * 1.5) / reach)
        geometry.dispose()
        geometry = new BufferGeometry()
        const position: number[] = []
        const coords: number[] = []
        for (let i = 0; i < uv.count; i++) {
          const a = (uv.getX(i) * 2 - 1) * reach
          const b = (uv.getY(i) * 2 - 1) * reach * wide
          position.push(...add(scale(long, a), scale(inward, b)))
          const onSky = add(scale(long, a), scale(short, b * flatness))
          coords.push(
            0.5 + dot(onSky, west) / (2 * thing.half),
            0.5 + dot(onSky, north) / (2 * thing.half),
          )
        }
        geometry.setAttribute(
          'position',
          new BufferAttribute(new Float32Array(position), 3),
        )
        geometry.setAttribute(
          'uv',
          new BufferAttribute(new Float32Array(coords), 2),
        )
        geometry.setIndex([0, 1, 2, 1, 3, 2])
        right = long
        up = inward
        material.uniforms.uGamma.value = 0.95
        // 편 원반의 둥근 가장자리에서 옅어지게 (사진의 네모 테두리를 숨김)
        material.uniforms.uEdge.value = Math.min(thing.half, thing.r * 1.45)
      } else {
        geometry = sheet(west, north, thing.half)
        // 가까운 마젤란은하는 별이 촘촘해 하얗게 뭉치므로 어둡게 눌러 그림
        if (thing.kind === 'galaxy')
          material.uniforms.uGamma.value = ['lmc', 'smc'].includes(thing.id)
            ? 1.7
            : 1.1
      }
      const mesh = new Mesh(geometry, material)
      this.put(mesh, thing.kind === 'nebula' ? -3 : -4)
      this.shots.push({
        thing,
        at,
        mesh,
        level: 0,
        normal,
        flatness,
        deep: false,
        way,
        west: right,
        north: up,
      })
    }
  }

  /** 성운에 두께를 줌: 어두운 먼지는 앞으로, 밝은 곳은 뒤로 밀어 비스듬히 보아도 입체로 보이게 */
  private emboss(shot: Shot, texture: Texture) {
    const n = 40
    const data = pixels(texture, n)
    let light = Float32Array.from(
      { length: n * n },
      (_, i) =>
        (0.35 * data[i * 4] + 0.4 * data[i * 4 + 1] + 0.25 * data[i * 4 + 2]) /
        255,
    )
    const read = (x: number, y: number) =>
      light[
        Math.max(0, Math.min(n - 1, y)) * n + Math.max(0, Math.min(n - 1, x))
      ]
    for (let pass = 0; pass < 4; pass++)
      light = light.map((_, i) => {
        let sum = 0
        for (let a = -1; a < 2; a++)
          for (let b = -1; b < 2; b++)
            sum += read((i % n) + a, Math.floor(i / n) + b)
        return sum / 9
      })
    const half = shot.thing.half ?? 1
    const r = shot.thing.r
    const depth = (u: number, v: number) => {
      const x = u * n - 0.5
      const y = (1 - v) * n - 0.5
      const i = Math.floor(x)
      const j = Math.floor(y)
      const a = x - i
      const b = y - j
      const value =
        (read(i, j) * (1 - a) + read(i + 1, j) * a) * (1 - b) +
        (read(i, j + 1) * (1 - a) + read(i + 1, j + 1) * a) * b
      const out = (2 * Math.hypot(u - 0.5, v - 0.5) * half) / r
      return r * (0.42 * Math.max(0, 1 - out * out) - 0.4 * value)
    }
    shot.mesh.geometry.dispose()
    shot.mesh.geometry = sheet(shot.west, shot.north, half, shot.way, depth)
    shot.mesh.material.uniforms.uDeep.value = 1
    shot.deep = true
    return depth
  }

  private arrive(shot: Shot, texture: Texture) {
    this.swap(shot.mesh.material, texture)
    shot.level = 2
    const { thing } = shot
    const half = thing.half ?? 1
    if (thing.kind === 'nebula') {
      // 껍질 모양(죽은 별·별 바람)은 공처럼, 나머지는 그림의 높낮이를 따라 알갱이를 놓음
      const shell = thing.type === 'dying' || thing.type === 'wind'
      const depth = shell ? undefined : this.emboss(shot, texture)
      shot.grains = dust(
        texture,
        this.small ? 2200 : 6000,
        half * 0.045,
        (u, v, random, light) => {
          if (light < 0.06) return null
          const x = (u - 0.5) * 2 * half
          const y = (v - 0.5) * 2 * half
          const out = Math.hypot(x, y) / thing.r
          const z = depth
            ? depth(u, v) + random * thing.r * 0.15 * (0.45 + 0.6 * light)
            : (Math.sign(random) * Math.sqrt(Math.max(0, 1 - out * out)) +
                0.07 * random) *
              thing.r
          return add(
            add(scale(shot.west, x), scale(shot.north, y)),
            scale(shot.way, z),
          )
        },
      )
    } else if (shot.normal) {
      const normal = shot.normal
      const axes = skyAxes(shot.at)
      shot.grains = dust(
        texture,
        this.small ? 1800 : 5000,
        thing.r * 0.02,
        (u, v, random, light) => {
          if (light < 0.02) return null
          // 사진 위의 자리를 펴진 원반 위로 옮김
          const onSky = add(
            scale(axes.west, (u - 0.5) * 2 * half),
            scale(axes.north, (v - 0.5) * 2 * half),
          )
          const a = dot(onSky, shot.west)
          const b =
            dot(onSky, normalize(cross(shot.way, shot.west))) / shot.flatness
          const out = Math.hypot(a, b) / thing.r
          if (out > 1.3) return null
          const z =
            thing.r * (0.1 * Math.exp(-((out / 0.22) ** 2)) + 0.018) * random
          return add(
            add(scale(shot.west, a), scale(shot.north, b)),
            scale(normal, z),
          )
        },
      )
    }
    if (shot.grains) this.put(shot.grains, -2)
  }

  /** 멀어진 성운의 그림을 내려 그래픽 메모리를 비움 */
  private release(shot: Shot) {
    shot.level = 0
    this.swap(shot.mesh.material, BLANK)
    shot.mesh.visible = false
    if (shot.grains) {
      this.group.remove(shot.grains)
      shot.grains.geometry.dispose()
      shot.grains.material.dispose()
      shot.grains = undefined
    }
  }

  private updateShots(
    frame: Frame,
    camera: PerspectiveCamera,
    sky: number,
    credits: [number, Credit][],
  ) {
    for (const shot of this.shots) {
      const { thing, mesh } = shot
      const nebula = thing.kind === 'nebula'
      const gap = sub(shot.at, frame.camera)
      const range = Math.max(length(gap), 1e-9)
      const half = thing.half ?? 1
      const px = ((nebula ? half : thing.r) / range) * frame.scale
      // 성운은 은하수 그림에 이미 들어 있으므로, 하늘이 보일 때는 꽤 커져야 나타남
      const alpha = nebula
        ? Math.max(smoothstep(2, 12, px) * (1 - sky), smoothstep(16, 60, px))
        : smoothstep(1.5, 9, px) * (1 - 0.35 * sky)
      if (px < 1.2) {
        if (shot.level === 2 || shot.level === 4) this.release(shot)
        mesh.visible = false
        continue
      }
      if (shot.level === 0 && alpha > 0.01) {
        shot.level = 1
        this.load(
          `${thing.file}-256`,
          true,
          (texture) => this.arrive(shot, texture),
          () => (shot.level = 0),
        )
      }
      if (shot.level === 2 && px > (nebula ? 110 : 90)) {
        shot.level = 3
        this.load(
          `${thing.file}-1024`,
          true,
          (texture) => {
            this.swap(mesh.material, texture)
            shot.level = 4
          },
          () => (shot.level = 2),
        )
      }
      mesh.position.set(gap[0], gap[1], gap[2])
      let facing = 1
      if (shot.normal)
        facing = smoothstep(
          0,
          0.85 * shot.flatness,
          Math.abs(dot(gap, shot.normal)) / range,
        )
      else if (nebula)
        facing = smoothstep(
          shot.deep ? 0.08 : 0.2,
          shot.deep ? 0.62 : 0.85,
          Math.abs(dot(gap, shot.way)) / range,
        )
      else this.face(shot, gap, camera)
      mesh.visible = shot.level > 1 && alpha * facing > 0.004
      mesh.material.uniforms.uAlpha.value = nebula
        ? alpha * facing
        : 1.15 * alpha * (0.15 + 0.85 * facing)
      if (shot.grains) {
        const gain = nebula
          ? 0.34 * alpha * smoothstep(40, 160, px) * (0.1 + 0.9 * (1 - facing))
          : (smoothstep(14, 70, px) *
              (0.08 + 0.5 * (1 - facing)) *
              Math.min(1, px / 160 + 0.15)) /
            (1 + (px / 220) ** 1.5)
        this.updateGrains(shot.grains, gap, gain, frame)
      }
      if (px > 60 && alpha > 0.5 && thing.credit && thing.src)
        credits.push([
          px,
          { what: thing.name, credit: thing.credit, src: thing.src },
        ])
    }
  }

  private updateGrains(
    grains: Points<BufferGeometry, ShaderMaterial>,
    at: Vec3,
    gain: number,
    frame: Frame,
  ) {
    grains.visible = gain > 0.003
    grains.position.set(at[0], at[1], at[2])
    grains.material.uniforms.uGain.value = gain
    grains.material.uniforms.uScale.value = frame.scale
    grains.material.uniforms.uPixel.value = frame.pixel
  }

  /** 원반이 아닌 은하 사진은 늘 카메라를 보게 세움 */
  private face(shot: Shot, gap: Vec3, camera: PerspectiveCamera) {
    shot.mesh.up.copy(camera.up)
    shot.mesh.position.set(gap[0], gap[1], gap[2])
    // 기본 방향(서쪽·북쪽 축)에서 카메라 쪽으로 돌린 만큼을 셈
    const axes = skyAxes(shot.at)
    const way = normalize(gap)
    let north = sub(axes.north, scale(way, dot(axes.north, way)))
    if (length(north) < 0.01) north = [camera.up.x, camera.up.y, camera.up.z]
    north = normalize(north)
    const west = normalize(cross(way, north))
    // 새 축 세 개를 옛 축 세 개로 나누면 회전 행렬
    const from = [axes.west, axes.north, axes.way]
    const to = [west, north, way]
    const cell = (r: number, c: number) =>
      from.reduce((sum, f, i) => sum + to[i][r] * f[c], 0)
    shot.mesh.matrixAutoUpdate = false
    shot.mesh.matrix.set(
      cell(0, 0),
      cell(0, 1),
      cell(0, 2),
      gap[0],
      cell(1, 0),
      cell(1, 1),
      cell(1, 2),
      gap[1],
      cell(2, 0),
      cell(2, 1),
      cell(2, 2),
      gap[2],
      0,
      0,
      0,
      1,
    )
  }

  private updateMilkyWay(frame: Frame, credits: [number, Credit][]) {
    const gap = sub(GALAXY_CENTER, frame.camera)
    const range = length(gap)
    const height = Math.abs(dot(gap, GALAXY_UP))
    const facing = height / range
    const out = fade(250, 6000, frame.fromSun)
    const far = 1 - 0.85 * fade(6e5, 8e6, range)
    const uniforms = this.milkyWay.material.uniforms
    uniforms.uAlpha.value = this.milkyLevel
      ? 0.92 *
        out *
        smoothstep(0.02, 0.4, facing) *
        smoothstep(200, 5000, height) *
        Math.max(0.25, far)
      : 0
    this.milkyWay.visible = uniforms.uAlpha.value > 0.004
    this.milkyWay.position.set(gap[0], gap[1], gap[2])
    if (this.milkyDust) {
      const inside = 0.35 + 0.65 * smoothstep(15000, 45000, range)
      const gain =
        (0.016 + 0.022 * (1 - smoothstep(0.05, 0.5, facing))) *
        out *
        inside *
        Math.max(0.35, 1 - 0.6 * fade(6e4, 4e5, range))
      this.updateGrains(this.milkyDust, gap, range < 2e7 ? gain : 0, frame)
    }
    if (frame.fromSun > 60 && this.milkyLevel === 1 && !this.small) {
      this.milkyLevel = 2
      this.load(
        'milkyway-2048',
        true,
        (texture) => this.swap(this.milkyWay.material, texture),
        () => (this.milkyLevel = 1),
      )
    }
    if (out > 0.4 && range < 6e5) credits.push([50, CREDITS.milkyWay])
  }

  /** 우주 배경 복사: 안에서는 먼 벽처럼 옅게, 밖에서는 또렷한 구로 */
  private updateEdge(frame: Frame) {
    const d = frame.fromSun
    if (d > 6e8 && !this.edgeAsked) {
      this.edgeAsked = true
      this.load(
        this.small ? 'cmb-1536' : 'cmb-3072',
        true,
        (texture) => {
          texture.colorSpace = SRGBColorSpace
          const geometry = new SphereGeometry(1, 160, 80)
          this.edge = new Mesh(
            geometry,
            new MeshBasicMaterial({
              map: texture,
              transparent: true,
              opacity: 0,
              depthTest: false,
              depthWrite: false,
            }),
          )
          this.put(this.edge, -100)
          // 그림은 은하 좌표(가운데가 은하 중심, 왼쪽으로 은경이 커짐)라 구의 꼭짓점을 그 축으로 다시 놓음
          const position = geometry.getAttribute('position')
          const uv = geometry.getAttribute('uv')
          for (let i = 0; i < position.count; i++) {
            const l = Math.PI - uv.getX(i) * 2 * Math.PI
            const b = (uv.getY(i) - 0.5) * Math.PI
            const p = add(
              add(
                scale(GALAXY_X, Math.cos(b) * Math.cos(l)),
                scale(GALAXY_Y, Math.cos(b) * Math.sin(l)),
              ),
              scale(GALAXY_UP, Math.sin(b)),
            )
            position.setXYZ(i, p[0], p[1], p[2])
          }
          this.edge.scale.setScalar(EDGE_RADIUS)
        },
        () => (this.edgeAsked = false),
      )
    }
    if (!this.edge) return
    const inside = d < EDGE_RADIUS
    this.edge.material.opacity = inside ? 0.45 * fade(3e9, 1.3e10, d) : 0.96
    // 은경이 왼쪽으로 커지게 놓아 면의 앞뒤가 뒤집혀 있음
    this.edge.material.side = inside ? FrontSide : BackSide
    this.edge.renderOrder = inside ? -100 : 100
    this.edge.visible = this.edge.material.opacity > 0.003
    this.edge.position.set(-frame.camera[0], -frame.camera[1], -frame.camera[2])
  }

  update(frame: Frame, camera: PerspectiveCamera) {
    const sky = 1 - fade(40, 1500, frame.fromSun)
    this.sky.material.uniforms.uAlpha.value = sky
    this.sky.visible = sky > 0.01
    const credits: [number, Credit][] = []
    if (sky > 0.3) credits.push([1000, CREDITS.sky])
    this.updateMilkyWay(frame, credits)
    this.updateShots(frame, camera, sky, credits)
    this.updateEdge(frame)
    const d = frame.fromSun
    if (d > 1.2e9) credits.push([2000, CREDITS.quasars], [1900, CREDITS.edge])
    else if (d > 5e8) credits.push([900, CREDITS.far])
    else if (d > 6e5) credits.push([900, CREDITS.near])
    this.credits = credits
      .sort((a, b) => b[0] - a[0])
      .slice(0, 2)
      .map(([, credit]) => credit)
  }

  stop() {
    this.stopped = true
  }
}
