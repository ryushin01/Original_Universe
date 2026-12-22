/**
 * 여러 장면이 함께 쓰는 3D 도우미입니다: 텍스처 불러오기, 좌표 변환, 빛 번짐·선택 표시·별 하늘 같은 공통 물체, 선 갱신, 자원 정리.
 */
import {
  AdditiveBlending,
  BackSide,
  BufferAttribute,
  BufferGeometry,
  Color,
  EdgesGeometry,
  Group,
  IcosahedronGeometry,
  ImageBitmapLoader,
  LineBasicMaterial,
  LineSegments,
  Matrix4,
  Mesh,
  PlaneGeometry,
  Points,
  PointsMaterial,
  Quaternion,
  ShaderMaterial,
  SphereGeometry,
  SRGBColorSpace,
  NoColorSpace,
  RepeatWrapping,
  Texture,
  Vector3,
} from 'three'
import type { Camera, Line, LineLoop, Object3D } from 'three'
import {
  equatorialToEcliptic,
  equatorialToGalactic,
  eclipticToScene,
  gaussian,
  seededRandom,
  sphericalToCartesian,
} from '@/shared/lib'
import type { Vec3 } from '@/shared/lib'
import { loadBlackHoleModel } from './blackHoleModel'
import {
  glowFragment,
  glowVertex,
  skyFragment,
  skyVertex,
  starPointsFragment,
  starPointsVertex,
} from '../../lib/shaders'

// ── 텍스처 ──
// 불러온(또는 불러오는 중인) 텍스처. 같은 주소를 두 번 받지 않습니다
const cache = new Map<string, Promise<Texture>>()

/** 받기 시작한 텍스처와 끝난 텍스처 수 (소개 화면의 불러오기 표시에 씀) */
let texturesStarted = 0
let texturesSettled = 0
// 진행을 듣는 함수 (엔진 하나)
let progressListener: ((loaded: number, total: number) => void) | null = null

/** 텍스처를 받기 시작하거나 끝낼 때마다 진행을 알림 (엔진 하나만 듣고, null이면 그만 들음) */
export function onTextureProgress(
  listener: ((loaded: number, total: number) => void) | null,
) {
  progressListener = listener
  listener?.(texturesSettled, texturesStarted)
}

/** 진행에 넣는 텍스처를 다 받을 때를 기다리는 쪽 (Promise를 끝내는 함수들) */
const idleWaiters: Array<() => void> = []

// 다 받았으면 기다리던 쪽을 모두 깨움. splice(0)은 배열을 비우면서 내용을 돌려줍니다
function flushIdle() {
  if (texturesSettled < texturesStarted) return
  for (const resolve of idleWaiters.splice(0)) resolve()
}

/**
 * 지금까지 받기 시작한 (진행에 넣는) 텍스처를 다 받은 뒤. 장면을 만드는 동안
 * 함께 시작하는 텍스처까지 기다리도록 한 박자 늦게 확인함
 */
export function texturesIdle(): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(() => {
      idleWaiters.push(resolve)
      flushIdle()
    }, 0)
  })
}

/**
 * 이미지 해석을 메인 스레드 밖(ImageBitmap)에서 처리하는 텍스처 불러오기.
 * track이 false면 소개 화면의 불러오기 진행에 넣지 않음
 */
export function loadTexture(
  url: string,
  srgb = true,
  track = true,
): Promise<Texture> {
  // 캐시 열쇠 (같은 그림도 색 공간이 다르면 따로)
  const key = `${url}|${srgb}`
  let promise = cache.get(key)
  if (!promise) {
    // ImageBitmap으로 받으면 이미지 압축 풀기를 브라우저가 다른 스레드에서 합니다. 위아래를 뒤집어 받음
    const loader = new ImageBitmapLoader()
    loader.setOptions({ imageOrientation: 'flipY', premultiplyAlpha: 'none' })
    promise = loader.loadAsync(url).then((bitmap) => {
      // 받은 그림으로 텍스처를 만듦. 색 그림은 sRGB, 자료(높이·알파 등)는 색 공간 없이
      const texture = new Texture(bitmap as ImageBitmap)
      texture.flipY = false
      texture.colorSpace = srgb ? SRGBColorSpace : NoColorSpace
      // 경위도 지도는 가로로 이어지므로 되풀이 (천체 3D 모델의 경위도 UV가 이음매에서 1을 조금 넘음)
      texture.wrapS = RepeatWrapping
      // 비스듬히 볼 때 흐려지지 않게 하는 필터 (4배)
      texture.anisotropy = 4
      texture.needsUpdate = true
      return texture
    })
    cache.set(key, promise)
    // 진행에 넣는 텍스처면 시작과 끝을 셈
    if (track) {
      texturesStarted += 1
      progressListener?.(texturesSettled, texturesStarted)
      // 실패해도 끝난 것으로 셈 (장면은 텍스처 없이도 그림)
      const settle = () => {
        texturesSettled += 1
        progressListener?.(texturesSettled, texturesStarted)
        flushIdle()
      }
      promise.then(settle, settle)
    }
  }
  return promise
}

/**
 * 덜 급한 텍스처(작은 위성·왜행성·태양 표면 지도): 먼저 받던 텍스처가 다 끝난 뒤
 * 진행에 넣지 않고 받음 (소개 화면의 불러오기를 늦추지 않게, 그동안은 잡음으로 그린 표면)
 */
export const loadTextureLater = (url: string, srgb = true) =>
  texturesIdle().then(() => loadTexture(url, srgb, false))

// ── 좌표 ──
// [x, y, z] 배열 → three.js 벡터
export const toVector = (v: Vec3) => new Vector3(v[0], v[1], v[2])

/**
 * 천체 고정 축(황도 좌표)으로 메시 방향: 메시의 +X=경도 0°, +Y=북극, −Z=동경 90°.
 * 세 축으로 회전 행렬을 만들고 사원수(회전을 나타내는 숫자 네 개)로 바꿉니다
 */
export function axesQuaternion(
  axes: { x: Vec3; y: Vec3; z: Vec3 },
  out = new Quaternion(),
) {
  const X = toVector(eclipticToScene(axes.x))
  const Y = toVector(eclipticToScene(axes.z))
  const Z = toVector(eclipticToScene(axes.y)).negate()
  return out.setFromRotationMatrix(new Matrix4().makeBasis(X, Y, Z))
}

/** 적경·적위 방향 → 장면 단위 벡터 (황도 좌표 기준 장면) */
export function raDecToScene(ra: number, dec: number): Vector3 {
  return toVector(
    eclipticToScene(equatorialToEcliptic(sphericalToCartesian(ra, dec))),
  ).normalize()
}

/** 은하 좌표 → 장면 (은하면이 수평) */
export const galacticToScene = (g: Vec3): Vec3 => [g[0], g[2], -g[1]]

/** 적경·적위·거리 → 은하 좌표계 장면 위치 */
export function raDecToGalacticScene(
  ra: number,
  dec: number,
  dist: number,
): Vector3 {
  return toVector(
    galacticToScene(equatorialToGalactic(sphericalToCartesian(ra, dec, dist))),
  )
}

/**
 * ── 공통 물체 ──
 * 카메라를 향하는 빛 번짐 판 (별·태양·섬광의 빛)
 */
export function makeGlow(
  color: string | Color,
  size: number,
  intensity = 1,
  rays = 0,
) {
  const material = new ShaderMaterial({
    vertexShader: glowVertex,
    fragmentShader: glowFragment,
    uniforms: {
      uColor: { value: new Color(color) },
      uIntensity: { value: intensity },
      uRays: { value: rays },
      uTime: { value: 0 },
    },
    // 투명하게, 깊이는 쓰지 않고(뒤의 것을 가리지 않음), 색을 더하는 가산 혼합
    transparent: true,
    depthWrite: false,
    blending: AdditiveBlending,
  })
  const mesh = new Mesh(new PlaneGeometry(1, 1), material)
  mesh.scale.setScalar(size)
  // 다른 물체보다 나중에 그려 그 위에 빛이 얹히게 함
  mesh.renderOrder = 5
  return mesh
}

/**
 * 장면이 기억하는 사건(섬광·폭발)의 열쇠. 처음으로 돌리거나 저장을 불러오면 사건 id가
 * 다시 1부터 시작하므로, 일어난 시각까지 묶어 같은 id의 다른 사건과 구분합니다.
 */
export const blastKey = (b: { id: number; year: number; sourceId: string }) =>
  `${b.id}:${b.year}:${b.sourceId}`
// 충돌의 열쇠 (같은 까닭)
export const impactKey = (im: {
  id: number
  createdYear: number
  designation: string
}) => `${im.id}:${im.createdYear}:${im.designation}`

// 계산에 다시 쓰는 임시 사원수 (매 프레임 새로 만들지 않으려고 밖에 둠)
const parentQuaternion = new Quaternion()

/**
 * 블랙홀 자리 하나: 블랙홀이 처음 보일 때 3D 모델(models/bodies/blackhole, blackHoleModel.ts)을 받아
 * 부모에 넣고, 받은 뒤에는 셰이더 그림(picture) 대신 모델을 보여 줍니다. 모델이 없거나 받지 못하면 그림 그대로.
 * 돌려주는 함수를 매 프레임 부릅니다: shown(블랙홀이 보이는지), size(그림 판의 한 변), elapsed(초)
 */
export function blackHoleSlot(parent: Object3D, picture: Object3D) {
  let model: { object: Object3D; update: (elapsed: number) => void } | undefined
  let asked = false
  return (shown: boolean, size: number, elapsed: number) => {
    if (shown && !asked) {
      asked = true
      void loadBlackHoleModel()
        .then((found) => {
          if (!found) return
          model = found
          parent.add(found.object)
        })
        .catch(() => {})
    }
    if (!model) return
    picture.visible = false
    model.object.visible = shown
    // 그림 판은 한 변이 size이고 원반이 그 안에 꽉 차므로, 반지름 1인 모델은 절반 크기로
    model.object.scale.setScalar(size / 2)
    if (shown) model.update(elapsed)
  }
}

/**
 * 판(빛 번짐·블랙홀 그림)이 카메라를 바라보게 함.
 * 부모가 돌고 있으면(은하 원반 등) 그 회전을 빼야 화면에서 비스듬히 눕지 않음
 */
export function faceCamera(object: Object3D, camera: Camera) {
  if (object.parent) {
    object.parent.getWorldQuaternion(parentQuaternion)
    object.quaternion
      .copy(parentQuaternion.invert())
      .multiply(camera.quaternion)
  } else object.quaternion.copy(camera.quaternion)
}

/** Space Advisor의 측지선 와이어프레임: 고른 천체를 감싸는 정이십면체 (모서리 선과 꼭짓점 점) */
export function makeSelectionShell() {
  const group = new Group()
  const geometry = new IcosahedronGeometry(1, 1)
  const edges = new LineSegments(
    new EdgesGeometry(geometry),
    new LineBasicMaterial({
      color: '#dfe6ff',
      transparent: true,
      opacity: 0.42,
      depthWrite: false,
    }),
  )
  const vertices = new Points(
    geometry,
    new PointsMaterial({
      color: '#ffffff',
      size: 3,
      sizeAttenuation: false,
      transparent: true,
      opacity: 0.8,
      depthWrite: false,
    }),
  )
  group.add(edges, vertices)
  group.renderOrder = 4
  return group
}

/** 별 가득한 하늘과 은하수 띠 (황도 좌표 기준) */
export function makeSky(options: {
  radius: number
  stars: number
  milkyWay: number
  seed: number
  frame: 'ecliptic' | 'galactic'
}) {
  const group = new Group()
  // 은하 북극 방향 (은하수 띠가 어디에 놓일지). 황도 기준 장면이면 좌표를 바꿔 구함
  const pole =
    options.frame === 'ecliptic'
      ? toVector(
          eclipticToScene(
            equatorialToEcliptic(sphericalToCartesian(192.85948, 27.12825)),
          ),
        ).normalize()
      : new Vector3(0, 1, 0)
  // 하늘 구: 큰 구의 안쪽 면(BackSide)에 은하수 셰이더를 그림
  const sky = new Mesh(
    new SphereGeometry(options.radius, 48, 24),
    new ShaderMaterial({
      vertexShader: skyVertex,
      fragmentShader: skyFragment,
      uniforms: {
        uGalacticPole: { value: pole },
        uMilkyWay: { value: options.milkyWay },
        uTint: { value: new Color(0, 0, 0) },
      },
      side: BackSide,
      depthWrite: false,
    }),
  )
  // 가장 먼저 그려 모든 것의 뒤에 깔림
  sky.renderOrder = -10
  group.add(sky)

  // 별: 시드 난수로 늘 같은 자리에
  const random = seededRandom(options.seed)
  const count = options.stars
  const positions = new Float32Array(count * 3)
  const colors = new Float32Array(count * 3)
  const sizes = new Float32Array(count)
  // 별 색 (푸른 별부터 붉은 별까지)
  const palette = [
    new Color('#9bb0ff'),
    new Color('#cad7ff'),
    new Color('#f8f7ff'),
    new Color('#fff4ea'),
    new Color('#ffd2a1'),
    new Color('#ffb070'),
  ]
  const r = options.radius * 0.92
  for (let i = 0; i < count; i++) {
    let dir: Vector3
    // 은하면 가까이 몰린 별 (은하수)
    if (options.milkyWay > 0 && random() < 0.45) {
      const lon = random() * Math.PI * 2
      const lat = gaussian(random) * 0.12
      const g: Vec3 = [
        Math.cos(lat) * Math.cos(lon),
        Math.cos(lat) * Math.sin(lon),
        Math.sin(lat),
      ]
      dir =
        options.frame === 'ecliptic'
          ? galacticToEclipticScene(g)
          : toVector(galacticToScene(g))
      // 나머지는 하늘 전체에 고르게
    } else {
      const z = random() * 2 - 1
      const t = random() * Math.PI * 2
      const s = Math.sqrt(1 - z * z)
      dir = new Vector3(s * Math.cos(t), z, s * Math.sin(t))
    }
    dir.normalize().multiplyScalar(r)
    positions.set([dir.x, dir.y, dir.z], i * 3)
    // 색·밝기·크기: 대부분 어둡고 작으며 드물게 밝고 큰 별 (난수의 거듭제곱)
    const c = palette[Math.floor(random() ** 1.6 * palette.length)]
    const bright = 0.35 + random() ** 3 * 0.9
    colors.set([c.r * bright, c.g * bright, c.b * bright], i * 3)
    sizes[i] = 1.2 + random() ** 6 * 4.5
  }
  // 점들의 위치·색·크기를 GPU에 올릴 속성으로 묶음
  const geometry = new BufferGeometry()
  geometry.setAttribute('position', new BufferAttribute(positions, 3))
  geometry.setAttribute('aColor', new BufferAttribute(colors, 3))
  geometry.setAttribute('aSize', new BufferAttribute(sizes, 1))
  const stars = new Points(
    geometry,
    new ShaderMaterial({
      vertexShader: starPointsVertex,
      fragmentShader: starPointsFragment,
      uniforms: {
        uPixelRatio: { value: 1 },
        uScale: { value: 1 },
        uOpacity: { value: 1 },
      },
      transparent: true,
      depthWrite: false,
      blending: AdditiveBlending,
    }),
  )
  stars.renderOrder = -9
  group.add(stars)
  return { group, sky, stars }
}

/** 은하 좌표 단위 벡터 → 적도 좌표. 은하 → 적도는 회전 행렬의 전치(행과 열을 바꾼 것)입니다 */
const GAL_TO_EQ = (() => {
  const e = [
    equatorialToGalactic([1, 0, 0]),
    equatorialToGalactic([0, 1, 0]),
    equatorialToGalactic([0, 0, 1]),
  ]
  return (g: Vec3): Vec3 => [
    e[0][0] * g[0] + e[0][1] * g[1] + e[0][2] * g[2],
    e[1][0] * g[0] + e[1][1] * g[1] + e[1][2] * g[2],
    e[2][0] * g[0] + e[2][1] * g[1] + e[2][2] * g[2],
  ]
})()

// 은하 좌표 단위 벡터 → 황도 좌표 장면
export function galacticToEclipticScene(g: Vec3): Vector3 {
  return toVector(eclipticToScene(equatorialToEcliptic(GAL_TO_EQ(g))))
}

/**
 * 선의 점을 바꿈. 점 수가 같으면 GPU 버퍼를 지우고 새로 만들지 않고 값만 고쳐 씁니다
 * (충돌체·지나가는 천체의 경로선은 매 프레임 바뀜)
 */
export function setLine(
  line: Line | LineLoop | LineSegments,
  points: Vector3[],
) {
  const current = line.geometry.getAttribute('position') as
    BufferAttribute | undefined
  if (current && current.count === points.length) {
    points.forEach((p, i) => current.setXYZ(i, p.x, p.y, p.z))
    // 값이 바뀌었으니 GPU로 다시 올리라고 표시
    current.needsUpdate = true
    // 화면 밖 판정(frustum culling)이 옛 위치로 하지 않도록 경계를 다시 계산
    line.geometry.computeBoundingSphere()
    return
  }
  // 점 수가 달라졌으면 버퍼를 새로 만듦 (옛 것은 dispose로 GPU 메모리를 풂)
  const positions = new Float32Array(points.length * 3)
  points.forEach((p, i) => positions.set([p.x, p.y, p.z], i * 3))
  line.geometry.dispose()
  line.geometry = new BufferGeometry()
  line.geometry.setAttribute('position', new BufferAttribute(positions, 3))
}

/**
 * 물체와 그 아래 모든 것의 지오메트리·재질을 정리합니다.
 * three.js의 GPU 자원은 자바스크립트 객체를 버려도 저절로 풀리지 않아 dispose를 직접 불러야 합니다.
 * 여러 물체가 함께 쓰는 모양은 userData.sharedGeometry를 켜 두면 남깁니다 (다른 물체가 아직 씀)
 */
export function disposeObject(object: {
  traverse: (cb: (o: unknown) => void) => void
}) {
  object.traverse((o) => {
    const mesh = o as {
      geometry?: { dispose: () => void }
      material?: { dispose: () => void } | Array<{ dispose: () => void }>
      userData?: { sharedGeometry?: boolean }
    }
    if (!mesh.userData?.sharedGeometry) mesh.geometry?.dispose()
    const material = mesh.material
    if (Array.isArray(material)) material.forEach((m) => m.dispose())
    else material?.dispose()
  })
}
