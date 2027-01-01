/** 태양계와 찾아간 별·지어낸 행성을 실제 크기로 그리는 층 */
import {
  BufferAttribute,
  BufferGeometry,
  Color,
  DoubleSide,
  Line,
  LineBasicMaterial,
  LineSegments,
  Matrix3,
  Mesh,
  PlaneGeometry,
  Points,
  Quaternion,
  RingGeometry,
  SRGBColorSpace,
  ShaderMaterial,
  SphereGeometry,
  Texture,
  TextureLoader,
  Vector3,
} from 'three'
import type { Group, PerspectiveCamera } from 'three'
import {
  length,
  normalize,
  smoothstep,
  sphericalToCartesian,
  sub,
} from '@/shared/lib'
import type { Vec3 } from '@/shared/lib'
import { MADE_RADIUS, textureUrl } from '../../model/data'
import type { Zodiac } from '../../model/data'
import { PLANETS, orbitLine, planetPosition } from '../../model/planets'
import type { Planet } from '../../model/planets'
import { starColor, starFacts } from '../../model/stars'
import type { Thing } from '../../model/things'
import { AU, KM } from '../../model/units'
import { fade, glow } from './points'
import type { Frame } from './points'
import {
  BEACON_FRAGMENT,
  BEACON_VERTEX,
  DISC_FRAGMENT,
  DISC_VERTEX,
  HALO_FRAGMENT,
  MADE_FRAGMENT,
  MADE_VERTEX,
  PLANET_FRAGMENT,
  PLANET_VERTEX,
  RIM_FRAGMENT,
  RING_FRAGMENT,
  RING_VERTEX,
} from './shaders'

const loader = new TextureLoader()
const BALL = new SphereGeometry(1, 96, 64)
/** 태양 반지름(파섹) */
export const SUN_RADIUS = 695700 * KM

const plain = (
  vertexShader: string,
  fragmentShader: string,
  uniforms: ShaderMaterial['uniforms'],
  sides = false,
) =>
  new ShaderMaterial({
    vertexShader,
    fragmentShader,
    uniforms,
    transparent: true,
    depthTest: false,
    depthWrite: false,
    ...(sides ? { side: DoubleSide } : {}),
  })

/** 별 하나의 원반. 태양과 지금 찾아간 별 둘만 씀 */
export class StarDisc {
  at?: Vec3
  radius = SUN_RADIUS
  /** 화면에서의 반지름(픽셀) */
  px = 0
  private readonly mesh: Mesh<PlaneGeometry, ShaderMaterial>
  private readonly spark: Points<BufferGeometry, ShaderMaterial>
  private absolute = 4.83

  constructor(group: Group, map?: string) {
    const view = new Matrix3()
    this.mesh = new Mesh(
      new PlaneGeometry(2, 2),
      glow(DISC_VERTEX, DISC_FRAGMENT, {
        uColor: { value: new Color() },
        uAlpha: { value: 0 },
        uTime: { value: 0 },
        uSun: { value: 0 },
        uMap: { value: null },
        uView: { value: view },
      }),
    )
    if (map)
      loader.load(textureUrl(map), (texture) => {
        this.mesh.material.uniforms.uMap.value = texture
        this.mesh.material.uniforms.uSun.value = 1
      })
    const dot = new BufferGeometry()
    dot.setAttribute('position', new BufferAttribute(new Float32Array(3), 3))
    dot.setAttribute('size', new BufferAttribute(new Float32Array([8]), 1))
    dot.setAttribute(
      'tint',
      new BufferAttribute(new Float32Array([1, 0.95, 0.85]), 3),
    )
    this.spark = new Points(
      dot,
      glow(BEACON_VERTEX, BEACON_FRAGMENT, {
        uPixel: { value: 1 },
        uAlpha: { value: 0 },
      }),
    )
    for (const object of [this.mesh, this.spark]) {
      object.frustumCulled = false
      object.visible = false
      object.renderOrder = 39
      group.add(object)
    }
  }

  show(thing: Thing) {
    this.at = thing.at()
    this.absolute = thing.M ?? 4.83
    const ci = thing.ci ?? 0.65
    const facts = starFacts(this.absolute, ci, thing.spectrum)
    this.radius =
      SUN_RADIUS *
      Math.min(1500, Math.max(0.08, thing.kind === 'sun' ? 1 : facts.radius))
    const [r, g, b] = starColor(ci)
    this.mesh.material.uniforms.uColor.value.setRGB(r, g, b)
    this.spark.geometry.getAttribute('tint').setXYZ(0, r, g, b)
    this.spark.geometry.getAttribute('tint').needsUpdate = true
  }

  clear() {
    this.at = undefined
    this.mesh.visible = this.spark.visible = false
    this.px = 0
  }

  update(frame: Frame, camera: PerspectiveCamera) {
    if (!this.at) return
    const gap = sub(this.at, frame.camera)
    const range = Math.max(length(gap), 1e-12)
    this.px = (this.radius / range) * frame.scale
    const close = smoothstep(0.6, 3, this.px)
    // 원반 그림은 반지름의 네 배까지 빛무리를 담음
    this.mesh.visible = close > 0
    this.mesh.position.set(gap[0], gap[1], gap[2])
    this.mesh.scale.setScalar(this.radius * 4)
    this.mesh.quaternion.copy(camera.quaternion)
    this.mesh.material.uniforms.uAlpha.value = close
    this.mesh.material.uniforms.uTime.value = frame.time
    this.mesh.material.uniforms.uView.value.setFromMatrix4(camera.matrixWorld)
    // 멀리서는 별 점과 같은 밝기의 불빛
    const seen = this.absolute + 5 * Math.log10(range / 10)
    const flux = 10 ** (-0.4 * (seen - frame.limit))
    this.spark.visible = close < 1 && flux > 0.02
    this.spark.position.copy(this.mesh.position)
    this.spark.material.uniforms.uPixel.value = frame.pixel
    this.spark.material.uniforms.uAlpha.value =
      (1 - close) * Math.min(1, 0.5 + (flux / 80) ** 0.4)
    this.spark.geometry
      .getAttribute('size')
      .setX(0, Math.min(26, 3 + 2.1 * Math.log(1 + flux / 8)))
    this.spark.geometry.getAttribute('size').needsUpdate = true
  }
}

interface Body {
  planet: Planet
  mesh: Mesh<SphereGeometry, ShaderMaterial>
  line: Line<BufferGeometry, LineBasicMaterial>
  ring?: Mesh<RingGeometry, ShaderMaterial>
  /** 지구의 푸른 공기 테두리 */
  rim?: Mesh<PlaneGeometry, ShaderMaterial>
  /** 자전축을 세우는 회전 */
  pole: Quaternion
  asked: boolean
}

/** 대기 빛 */
const AIR: Record<string, [number, number, number]> = {
  earth: [0.1, 0.24, 0.55],
  venus: [0.5, 0.42, 0.25],
  mars: [0.25, 0.14, 0.08],
  jupiter: [0.16, 0.12, 0.08],
  saturn: [0.2, 0.17, 0.1],
  uranus: [0.2, 0.4, 0.45],
  neptune: [0.2, 0.35, 0.6],
  titan: [0.4, 0.28, 0.1],
}

/** 이름표가 쓰는 행성의 화면 상태 */
export interface PlanetView {
  id: string
  px: number
  /** 이름표를 보일 만큼 궤도가 펼쳐졌는지(0~1) */
  shown: number
}

export class SolarSystem {
  views: PlanetView[] = []
  private readonly bodies: Body[]
  private readonly dots: Points<BufferGeometry, ShaderMaterial>

  constructor(group: Group) {
    const up = new Vector3(0, 1, 0)
    this.bodies = PLANETS.map((planet) => {
      const line = new Line(
        new BufferGeometry().setFromPoints(
          orbitLine(planet).map((p) => new Vector3(...p)),
        ),
        new LineBasicMaterial({
          color: planet.color,
          transparent: true,
          opacity: 0,
          depthTest: false,
          depthWrite: false,
        }),
      )
      const mesh = new Mesh(
        BALL,
        plain(PLANET_VERTEX, PLANET_FRAGMENT, {
          uMap: { value: null },
          uHasMap: { value: 0 },
          uNight: { value: null },
          uCloud: { value: null },
          uEarth: { value: 0 },
          uAlpha: { value: 0 },
          uColor: { value: new Color(planet.color) },
          uSun: { value: new Vector3() },
          uAir: { value: new Vector3(...(AIR[planet.id] ?? [0, 0, 0])) },
        }),
      )
      const host = PLANETS.find((other) => other.id === planet.around?.host)
      const [ra, dec] = planet.pole ??
        (planet.id === 'moon' ? [270, 66.5] : host?.pole) ?? [0, 90]
      const body: Body = {
        planet,
        line,
        mesh,
        pole: new Quaternion().setFromUnitVectors(
          up,
          new Vector3(...sphericalToCartesian(ra, dec)),
        ),
        asked: false,
      }
      if (planet.id === 'saturn') {
        body.ring = new Mesh(
          new RingGeometry(1.28, 2.41, 192, 1).rotateX(-Math.PI / 2),
          plain(
            RING_VERTEX,
            RING_FRAGMENT,
            {
              uMap: { value: null },
              uAlpha: { value: 0 },
              uCamera: { value: new Vector3() },
              uSun: { value: new Vector3() },
            },
            true,
          ),
        )
      }
      if (planet.id === 'earth')
        body.rim = new Mesh(
          new PlaneGeometry(2, 2),
          glow(DISC_VERTEX, RIM_FRAGMENT, {
            uAlpha: { value: 0 },
            uSun2: { value: new Vector3() },
          }),
        )
      for (const [object, order] of [
        [body.rim, 45],
        [line, 40],
        [mesh, 43],
        [body.ring, 44],
      ] as const) {
        if (!object) continue
        object.frustumCulled = false
        object.visible = false
        object.renderOrder = order
        group.add(object)
      }
      return body
    })
    const dots = new BufferGeometry()
    const n = PLANETS.length
    dots.setAttribute(
      'position',
      new BufferAttribute(new Float32Array(n * 3), 3),
    )
    dots.setAttribute('size', new BufferAttribute(new Float32Array(n), 1))
    dots.setAttribute(
      'tint',
      new BufferAttribute(
        new Float32Array(PLANETS.flatMap((p) => new Color(p.color).toArray())),
        3,
      ),
    )
    this.dots = new Points(
      dots,
      glow(BEACON_VERTEX, BEACON_FRAGMENT, {
        uPixel: { value: 1 },
        uAlpha: { value: 1 },
      }),
    )
    this.dots.frustumCulled = false
    this.dots.renderOrder = 42
    group.add(this.dots)
  }

  /** 가까이 간 행성의 표면 그림만 받음 */
  private dress(body: Body) {
    if (body.asked || !body.planet.map) return
    body.asked = true
    const wear = (texture: Texture, material: ShaderMaterial) => {
      texture.colorSpace = SRGBColorSpace
      texture.anisotropy = 8
      material.uniforms.uMap.value = texture
      if (material.uniforms.uHasMap) material.uniforms.uHasMap.value = 1
    }
    loader.load(textureUrl(body.planet.map), (texture) =>
      wear(texture, body.mesh.material),
    )
    if (body.planet.id === 'earth') {
      const { uniforms } = body.mesh.material
      // 밤 불빛과 구름이 다 와야 지구 전용 그리기를 켬
      Promise.all([
        loader.loadAsync(textureUrl('earth-lights')),
        loader.loadAsync(textureUrl('earth-clouds')),
      ])
        .then(([night, cloud]) => {
          night.colorSpace = SRGBColorSpace
          uniforms.uNight.value = night
          uniforms.uCloud.value = cloud
          uniforms.uEarth.value = 1
        })
        .catch(() => {})
    }
    const ring = body.ring
    if (ring)
      loader.load(textureUrl('saturn-ring'), (texture) =>
        wear(texture, ring.material),
      )
  }

  update(frame: Frame, jd: number, camera: PerspectiveCamera) {
    this.views = []
    const show = frame.fromSun < 0.02
    this.dots.visible = show
    if (!show) {
      for (const { mesh, line, ring, rim } of this.bodies) {
        mesh.visible = line.visible = false
        if (rim) rim.visible = false
        if (ring) ring.visible = false
      }
      return
    }
    const position = this.dots.geometry.getAttribute('position')
    const size = this.dots.geometry.getAttribute('size')
    this.bodies.forEach((body, i) => {
      const { planet, mesh, line, ring } = body
      const at = planetPosition(planet, jd)
      const gap = sub(at, frame.camera)
      const range = Math.max(length(gap), 1e-14)
      const px = ((planet.radiusKm * KM) / range) * frame.scale
      const wide = planet.orbit
        ? planet.orbit[0] * AU
        : (planet.around?.km ?? 0) * KM
      const spread =
        (wide / Math.max(planet.orbit ? frame.fromSun : range, 1e-14)) *
        frame.scale
      const shown = smoothstep(3, 26, spread)
      this.views.push({ id: planet.id, px, shown })

      // 궤도선: 위성은 모행성 자리를, 행성은 태양을 가운데로
      const host =
        planet.around &&
        PLANETS.find((other) => other.id === planet.around?.host)
      const center: Vec3 = host ? planetPosition(host, jd) : [0, 0, 0]
      line.visible = shown > 0.01
      line.position.set(
        center[0] - frame.camera[0],
        center[1] - frame.camera[1],
        center[2] - frame.camera[2],
      )
      // 아주 가까이에서는 궤도선이 화면을 가로지르지 않게 옅게
      line.material.opacity = shown * 0.5 * (1 - 0.75 * smoothstep(20, 200, px))

      position.setXYZ(i, gap[0], gap[1], gap[2])
      size.setX(i, shown > 0.01 && px < 3 ? 7 * shown : 0)
      mesh.visible = px > 0.7
      if (!mesh.visible) {
        if (ring) ring.visible = false
        if (body.rim) body.rim.visible = false
        return
      }
      this.dress(body)
      mesh.position.set(gap[0], gap[1], gap[2])
      mesh.scale.setScalar(planet.radiusKm * KM)
      // 자전: 본초 자오선을 평균 자전 주기로 어림해 돌림
      const days = planet.pole?.[2] ?? planet.around?.days ?? 1
      const turn = (((jd - 2451545) / days) % 1) * 2 * Math.PI
      mesh.quaternion
        .setFromAxisAngle(new Vector3(0, 1, 0), turn)
        .premultiply(body.pole)
      const sun = normalize([-at[0], -at[1], -at[2]])
      mesh.material.uniforms.uSun.value.set(...sun)
      mesh.material.uniforms.uAlpha.value = smoothstep(0.7, 2, px)
      if (body.rim) {
        const { uniforms } = body.rim.material
        body.rim.visible = true
        body.rim.position.copy(mesh.position)
        body.rim.quaternion.copy(camera.quaternion)
        body.rim.scale.setScalar(mesh.scale.x * 1.25)
        // 해의 방향을 화면 축으로 (x 오른쪽, y 위, z 카메라 쪽)
        uniforms.uSun2.value
          .set(...sun)
          .applyQuaternion(camera.quaternion.clone().invert())
        uniforms.uAlpha.value = smoothstep(4, 20, px)
      }
      if (ring) {
        ring.visible = true
        ring.position.copy(mesh.position)
        ring.scale.copy(mesh.scale)
        ring.quaternion.copy(body.pole)
        const back = body.pole.clone().invert()
        ring.material.uniforms.uCamera.value
          .copy(mesh.position)
          .multiplyScalar(-1 / mesh.scale.x)
          .applyQuaternion(back)
        ring.material.uniforms.uSun.value.set(...sun).applyQuaternion(back)
        ring.material.uniforms.uAlpha.value =
          mesh.material.uniforms.uAlpha.value
      }
    })
    position.needsUpdate = size.needsUpdate = true
    this.dots.material.uniforms.uPixel.value = frame.pixel
  }
}

/** 오리온 성운 옆의 지어낸 행성과 청록 고리 */
export class MadePlanet {
  px = 0
  private readonly ball: Mesh<SphereGeometry, ShaderMaterial>
  private readonly halo: Mesh<RingGeometry, ShaderMaterial>
  private readonly spark: Points<BufferGeometry, ShaderMaterial>
  private readonly tilt = new Quaternion(0.53, 0.14, 0.11, 0.83).normalize()

  constructor(
    group: Group,
    private readonly at: Vec3,
  ) {
    const sun = new Vector3(...normalize([-0.4, 0.75, 0.5]))
    this.ball = new Mesh(
      BALL,
      plain(MADE_VERTEX, MADE_FRAGMENT, {
        uAlpha: { value: 0 },
        uTime: { value: 0 },
        uSun: { value: sun },
      }),
    )
    this.halo = new Mesh(
      new RingGeometry(1.35, 3.3, 160, 1).rotateX(-Math.PI / 2),
      plain(
        RING_VERTEX,
        HALO_FRAGMENT,
        {
          uAlpha: { value: 0 },
          uTime: { value: 0 },
          uCamera: { value: new Vector3() },
        },
        true,
      ),
    )
    const dot = new BufferGeometry()
    dot.setAttribute('position', new BufferAttribute(new Float32Array(3), 3))
    dot.setAttribute('size', new BufferAttribute(new Float32Array([9]), 1))
    dot.setAttribute(
      'tint',
      new BufferAttribute(new Float32Array([0.5, 0.94, 0.9]), 3),
    )
    this.spark = new Points(
      dot,
      glow(BEACON_VERTEX, BEACON_FRAGMENT, {
        uPixel: { value: 1 },
        uAlpha: { value: 0 },
      }),
    )
    for (const [object, order] of [
      [this.ball, 43],
      [this.halo, 44],
      [this.spark, 42],
    ] as const) {
      object.frustumCulled = false
      object.visible = false
      object.renderOrder = order
      group.add(object)
    }
  }

  update(frame: Frame) {
    const gap = sub(this.at, frame.camera)
    const range = Math.max(length(gap), 1e-14)
    this.px = (MADE_RADIUS / range) * frame.scale
    const close = smoothstep(2, 6, this.px)
    this.spark.visible = close < 1 && range < 30
    this.spark.position.set(gap[0], gap[1], gap[2])
    this.spark.material.uniforms.uAlpha.value =
      (1 - close) * (1 - smoothstep(18, 30, range))
    this.spark.material.uniforms.uPixel.value = frame.pixel
    this.ball.visible = this.halo.visible = close > 0
    if (!close) return
    for (const mesh of [this.ball, this.halo]) {
      mesh.position.copy(this.spark.position)
      mesh.scale.setScalar(MADE_RADIUS)
      mesh.material.uniforms.uAlpha.value = close
      mesh.material.uniforms.uTime.value = frame.time
    }
    this.halo.quaternion.copy(this.tilt)
    this.ball.quaternion
      .setFromAxisAngle(new Vector3(0, 1, 0), 2.1 + frame.time * 0.012)
      .premultiply(this.tilt)
    this.halo.material.uniforms.uCamera.value
      .copy(this.spark.position)
      .multiplyScalar(-1 / MADE_RADIUS)
      .applyQuaternion(this.tilt.clone().invert())
  }
}

/** 황도 열두 별자리의 선. 선의 별을 실제 거리에 놓아, 태양을 떠나면 모양이 흐트러짐 */
export class ZodiacLines {
  private readonly lines: LineSegments<BufferGeometry, LineBasicMaterial>[] = []
  readonly anchors: Vec3[] = []
  selected = -1
  on = false
  private alpha = 0

  constructor(private readonly group: Group) {}

  build(signs: Zodiac[], starNear: (way: Vec3) => Vec3 | undefined) {
    for (const sign of signs) {
      const points: number[] = []
      const sum: Vec3 = [0, 0, 0]
      for (const line of sign.lines) {
        const at = line.map(([ra, dec]) => {
          const way = sphericalToCartesian(ra, dec)
          way.forEach((v, k) => (sum[k] += v))
          return starNear(way) ?? sphericalToCartesian(ra, dec, 60)
        })
        for (let i = 1; i < at.length; i++) points.push(...at[i - 1], ...at[i])
      }
      const geometry = new BufferGeometry()
      geometry.setAttribute(
        'position',
        new BufferAttribute(new Float32Array(points), 3),
      )
      const line = new LineSegments(
        geometry,
        new LineBasicMaterial({
          color: '#d9b873',
          transparent: true,
          opacity: 0,
          depthTest: false,
          depthWrite: false,
        }),
      )
      line.frustumCulled = false
      line.renderOrder = 20
      line.visible = false
      this.group.add(line)
      this.lines.push(line)
      // 이름표는 별자리 가운데 방향의 30파섹 앞에
      const way = normalize(sum)
      this.anchors.push([way[0] * 30, way[1] * 30, way[2] * 30])
    }
  }

  update(frame: Frame) {
    this.alpha += ((this.on ? 1 : 0) - this.alpha) * 0.12
    const near = 1 - fade(3000, 30000, frame.fromSun)
    this.lines.forEach((line, i) => {
      const strong = i === this.selected
      line.material.opacity = this.alpha * near * (strong ? 1 : 0.42)
      line.material.color.set(strong ? '#ffdc8c' : '#d9b873')
      line.visible = line.material.opacity > 0.004
      line.position.set(-frame.camera[0], -frame.camera[1], -frame.camera[2])
    })
  }
}
