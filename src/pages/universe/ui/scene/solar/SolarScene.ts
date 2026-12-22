/**
 * 태양계 장면입니다. 태양, 행성·위성, 소행성대·카이퍼 벨트, 궤도선, 재해 연출(충돌·태양 폭풍·별 폭발·지나가는 천체·유성),
 * 거대 구조물, 우주적 존재·우주 대전·문명 함대 층을 모두 여기서 만들고 매 프레임 고칩니다.
 *
 * 읽는 순서
 * 1. 파일 위쪽: 재질·물체를 만드는 작은 함수들
 * 2. createSolarScene 앞부분: 장면에 놓을 물체를 "한 번" 만듦 (프레임마다 새로 만들지 않고 보이기·위치·uniform만 고침)
 * 3. update…() 함수들: 시뮬레이션 상태(WorldState)를 읽어 물체를 고침
 * 4. sceneApi: 엔진이 부르는 인터페이스 (target·labelAnchor·pick·update·dispose)
 *
 * three.js 기초: Mesh = 모양(Geometry) + 재질(Material). Group은 여러 물체를 묶어 함께 옮기는 상자.
 * ShaderMaterial의 uniforms는 자바스크립트에서 셰이더로 넘기는 값입니다 (`u.uTime.value = …`).
 */
import {
  AdditiveBlending,
  BackSide,
  BufferAttribute,
  BufferGeometry,
  CircleGeometry,
  Color,
  CylinderGeometry,
  DoubleSide,
  EdgesGeometry,
  Group,
  IcosahedronGeometry,
  Line,
  LineBasicMaterial,
  LineLoop,
  LineSegments,
  Mesh,
  MeshBasicMaterial,
  PlaneGeometry,
  Points,
  Quaternion,
  Raycaster,
  RingGeometry,
  Scene,
  ShaderMaterial,
  SphereGeometry,
  TorusGeometry,
  Vector3,
  Vector4,
} from 'three'
import type { PerspectiveCamera, Texture } from 'three'
import {
  DEG,
  clamp,
  eclipticToScene,
  length,
  normalize,
  seededRandom,
  yearToJd,
} from '@/shared/lib'
import type { Vec3 } from '@/shared/lib'
import { asset } from '@/shared/config'
import { BODIES, BODY_IDS } from '../../../model/solar/bodies'
import type { BodyId } from '../../../model/solar/bodies'
import { bodyAxes, satelliteOffsetKm } from '../../../model/solar/ephemeris'
import {
  elementsFromState,
  orbitPoints,
  MU_SUN,
} from '../../../model/solar/kepler'
import {
  bodyVisualRadius,
  satelliteVisualDistance,
  sceneDistance,
  sunVisualRadius,
  toScene,
} from '../../../model/solar/scale'
import type { DistanceMode } from '../../../model/solar/scale'
import { blackbodyColor, orbitClockYear } from '../../../model/solar/sun'
import { IMPACTOR_KINDS } from '../../../model/hazards/impact'
import { STORM_CLASSES } from '../../../model/hazards/storm'
import {
  INTRUDERS,
  KMS_TO_AU_PER_YEAR,
  flybyGeometry,
  intruderPosition,
} from '../../../model/hazards/flyby'
import { METEOR_SHOWERS } from '../../../model/hazards/meteors'
import { indexOf, relativeState } from '../../../model/hazards/nbody'
import {
  activeAuroras,
  bodyElements,
  bodyInsolation,
  bodyPositionAu,
  bodyTemperatureC,
  civilizationPower,
  colonyPopulation,
  currentShower,
  dysonCapture,
  earthPopulation,
  baselinePopulation,
  hasProject,
  habitableZoneNow,
  intruderPositionAu,
  activeFlyby,
  isRemoved,
  kardashev,
  marsAtmosphere,
  stormFrontAu,
  sunState,
  yearsSinceComplete,
} from '../../../model/world/selectors'
import type { WorldState } from '../../../model/world/types'
import {
  MAX_MARKS,
  atmosphereFragment,
  atmosphereVertex,
  beltFragment,
  beltVertex,
  blackHoleFragment,
  cloudFragment,
  glowVertex,
  planetFragment,
  planetVertex,
  PROMINENCE_DISK,
  prominenceFragment,
  ringFragment,
  ringVertex,
  shellFragment,
  shellVertex,
  sunFragment,
  sunVertex,
} from '../../../lib/shaders'
import {
  axesQuaternion,
  disposeObject,
  blastKey,
  blackHoleSlot,
  faceCamera,
  impactKey,
  loadTexture,
  loadTextureLater,
  makeGlow,
  makeSelectionShell,
  makeSky,
  raDecToScene,
  setLine,
  toVector,
} from '../common'
import type { FrameContext, ScaleScene, SceneEnv, Target } from '../types'
import { createBeingLayer } from './beings/BeingLayer'
import { SHAPES, loadRealShape, makeShapeGeometry } from './shapes'
import { createWarLayer } from './war/WarLayer'
import { createCivFleetLayer } from './civ/CivFleetLayer'
import { loadBodyModel } from './bodyModel'
import {
  MAX_OCCLUDERS,
  hdReachable,
  occludersOf,
  shadowFrom,
  surfaceUniforms,
  wantsHd,
} from './surface'

/** 지구 텍스처: 화면이 좁거나 메모리가 적은 기기는 1024px 벌 */
const earthTextures = (env: SceneEnv) =>
  env.smallTextures
    ? { earth: 'earth-albedo-1024', lights: 'earth-lights-1024' }
    : { earth: 'earth-albedo', lights: 'earth-lights' }

/** 텍스처가 없는 천체의 잡음 표면 [색 A, 색 B, 크기, 능선, 점(경도·위도·반경), 점 색] */
const PROCEDURAL: Partial<
  Record<
    BodyId,
    [string, string, number, number, [number, number, number] | null, string]
  >
> = {
  ceres: ['#5f5b56', '#9a958e', 5, 0, [239, 20, 0.08], '#f2f2ee'],
  io: ['#d9b23a', '#f3e8a0', 4.5, 0, [0, 0, 0], '#3a2410'],
  europa: ['#cdbfa6', '#f4efe6', 3, 1, null, '#a05a3a'],
  ganymede: ['#5d5348', '#b8ad9c', 3.5, 0, null, '#ffffff'],
  callisto: ['#3f3a33', '#7a7166', 7, 0, null, '#ffffff'],
  titan: ['#c98a35', '#e6b65a', 1.6, 0, null, '#ffffff'],
  pluto: ['#8a6a50', '#e2cdb0', 3, 0, [175, 20, 0.45], '#f6efe4'],
  halley: ['#3b352f', '#6f675d', 6, 0, null, '#ffffff'],
  apophis: ['#6b625a', '#a39a90', 6, 0, null, '#ffffff'],
}

/** [색, 세기] → 셰이더의 vec4 (rgb는 색, w는 세기) */
function colorVec4([hex, amount]: [string, number]) {
  const c = new Color(hex)
  return new Vector4(c.r, c.g, c.b, amount)
}

/** 고해상도 지도 받기: 받을 수 없으면(오프라인인데 캐시에도 없음) 요청하지 않고 null */
function loadHd(file: string) {
  const url = asset(`textures-hd/${file}`)
  return hdReachable(
    url,
    navigator.onLine,
    // 타입으로는 늘 있지만 안전하지 않은 주소 등에서는 실제로 없을 수 있어 hdReachable이 없음을 처리
    globalThis.caches,
  ).then((ok) => (ok ? loadTextureLater(url) : null))
}

/** 이웃 텍셀까지의 uv 거리 (높이 차이를 잴 간격) */
const texel = (texture: Texture) => [1 / texture.width, 1 / texture.height]

/** 위도·경도 → 천체 메시의 지역 좌표 방향 */
function localDir(lonDeg: number, latDeg: number): Vector3 {
  const lon = lonDeg * DEG
  const lat = latDeg * DEG
  return new Vector3(
    Math.cos(lat) * Math.cos(lon),
    Math.sin(lat),
    -Math.cos(lat) * Math.sin(lon),
  )
}

/** 개척 기지의 자리 (기지 불빛을 그릴 표면 방향) */
const COLONY_SITES: Partial<
  Record<
    BodyId,
    { kind: 'moon-base' | 'mars-city' | 'titan-base'; dir: Vector3 }
  >
> = {
  moon: { kind: 'moon-base', dir: localDir(0, -85) },
  mars: { kind: 'mars-city', dir: localDir(70, -42) },
  titan: { kind: 'titan-base', dir: localDir(310, 68) },
}

/** 천체 하나를 그리는 물체 묶음 */
interface BodyVisual {
  id: BodyId
  // group: 천체의 위치에 놓이는 묶음. spin: 그 안에서 자전하는 묶음 (표면·구름·고리)
  group: Group
  spin: Group
  // 표면 재질, 고르기용 투명 구, 화면 반지름
  material: ShaderMaterial
  pick: Mesh
  radius: number
  // 있을 때만: 대기 빛, 구름, 고리, 궤도선
  glow?: Mesh
  clouds?: Mesh
  ring?: ShaderMaterial
  /** 고해상도 지도를 이미 요청했는지 (한 번만 받음) */
  hdRequested?: boolean
  orbit?: LineLoop
  // 마지막으로 그린 궤도의 열쇠 (같으면 다시 그리지 않음)
  orbitKey?: string
  /** 마지막으로 계산한 궤도가 닫힌 궤도인지 (N체 중 이심률 1 이상이면 숨김) */
  orbitValid?: boolean
}

/** 행성·위성 표면 재질. 텍스처가 없으면 잡음으로 칠하고, 빛·오로라·열·얼음·흔적은 uniform으로 조절합니다 */
function makePlanetMaterial(id: BodyId) {
  const body = BODIES[id]
  const proc = PROCEDURAL[id]
  // 표면의 눈에 띄는 점 (명왕성의 하트, 세레스의 밝은 점 등)
  const spot = proc?.[4]
  const spotDir = spot ? localDir(spot[0], spot[1]) : new Vector3(1, 0, 0)
  const look = surfaceUniforms(id)
  return new ShaderMaterial({
    vertexShader: planetVertex,
    fragmentShader: planetFragment,
    uniforms: {
      // 낮 지도와 밤 지도 (불러오면 채움)
      uMap: { value: null },
      uHasMap: { value: 0 },
      // 사용자가 넣은 3D 모델의 텍스처면 1 (모델 UV로 읽음)
      uModelMap: { value: 0 },
      uNight: { value: null },
      uHasNight: { value: 0 },
      // 잡음 표면의 두 색·크기·능선
      uColorA: { value: new Color(proc?.[0] ?? body.color) },
      uColorB: { value: new Color(proc?.[1] ?? body.color) },
      uNoiseScale: { value: proc?.[2] ?? 3 },
      uRidged: { value: proc?.[3] ?? 0 },
      uSpot: {
        value: new Vector4(spotDir.x, spotDir.y, spotDir.z, spot?.[2] ?? 0),
      },
      uSpotColor: { value: new Color(proc?.[5] ?? '#ffffff') },
      // 태양 위치·색·빛의 세기
      uSunPos: { value: new Vector3() },
      uSunColor: { value: new Color(1, 1, 1) },
      uLight: { value: 1 },
      // 오로라, 달아오름, 얼음, 바다 마름, 테라포밍, 도시 불빛
      uAurora: { value: 0 },
      uHeat: { value: 0 },
      uIce: { value: 0 },
      uDry: { value: 0 },
      uTerraform: { value: 0 },
      uCityLights: { value: 1 },
      uTime: { value: 0 },
      // 충돌 흔적·기지 불빛의 자리와 종류 (셰이더 배열 크기가 정해져 있어 MAX_MARKS개를 미리 만듦)
      uMarks: { value: Array.from({ length: MAX_MARKS }, () => new Vector4()) },
      uMarkInfo: {
        value: Array.from({ length: MAX_MARKS }, () => new Vector4()),
      },
      // 표면 굴곡: 높이 지도(불러오면 채움)와 이웃 텍셀까지의 uv 거리(지도 크기에 맞춰 고침)
      uHeight: { value: null },
      uHasHeight: { value: 0 },
      uBump: { value: look.bump },
      uTexel: { value: [1 / 1024, 1 / 512] },
      uOcean: { value: look.ocean },
      // 구름 그림자(지구)와 고리 그림자(토성): 구름·고리 텍스처를 표면 재질도 함께 씀
      uClouds: { value: null },
      uHasClouds: { value: 0 },
      uCloudOffset: { value: 0 },
      uRing: { value: new Vector3() },
      uRingMap: { value: null },
      uSunLocal: { value: new Vector3(1, 0, 0) },
      uHaze: { value: look.haze ? colorVec4(look.haze) : new Vector4() },
      // 일식·월식: 가리는 천체의 세계 좌표 중심·반그림자 반지름(0이면 없음)과 본그림자 반지름·가운데 가림 비율·붉은빛 (매 프레임 채움)
      uOccluders: {
        value: Array.from({ length: MAX_OCCLUDERS }, () => new Vector4()),
      },
      uOccluderShape: {
        value: Array.from({ length: MAX_OCCLUDERS }, () => new Vector4()),
      },
      // 가스 행성 띠의 흐름과 대적점 소용돌이
      uFlow: { value: look.flow },
      uFlowTime: { value: 0 },
      uSwirl: { value: new Vector4(...look.swirl) },
    },
  })
}

/** 대기 빛: 천체보다 조금 큰 구의 안쪽 면을 가산 혼합으로 그림 */
function makeAtmosphere(
  color: string,
  strength: number,
  sunset?: [string, number],
) {
  return new Mesh(
    new SphereGeometry(1.06, 48, 24),
    new ShaderMaterial({
      vertexShader: atmosphereVertex,
      fragmentShader: atmosphereFragment,
      uniforms: {
        uColor: { value: new Color(color) },
        uStrength: { value: strength },
        uSunPos: { value: new Vector3() },
        uCenter: { value: new Vector3() },
        // 낮밤 경계 띠의 노을 색 (세기 0이면 대기 색 그대로)
        uSunset: { value: sunset ? colorVec4(sunset) : new Vector4() },
      },
      side: BackSide,
      transparent: true,
      depthWrite: false,
      blending: AdditiveBlending,
    }),
  )
}

/** 소행성대·카이퍼 벨트 점. 점마다 궤도 요소를 속성으로 넣어 두고 위치는 정점 셰이더(GPU)가 계산합니다 */
function makeBelt(
  count: number,
  seed: number,
  aRange: [number, number],
  eMax: number,
  iMax: number,
  color: string,
) {
  const random = seededRandom(seed)
  // 점마다 [긴반지름, 이심률, 기울기, 승교점] 과 [근일점 인수, 처음 위상]
  const orbit = new Float32Array(count * 4)
  const phase = new Float32Array(count * 2)
  const kirkwood = [2.5, 2.82, 2.95, 3.27]
  for (let k = 0; k < count; k++) {
    let a = aRange[0] + random() * (aRange[1] - aRange[0])
    // 커크우드 틈 (목성과 궤도 공명하는 곳)은 비움
    while (kirkwood.some((g) => Math.abs(a - g) < 0.03 && aRange[1] < 5))
      a = aRange[0] + random() * (aRange[1] - aRange[0])
    orbit.set(
      [a, random() * eMax, random() ** 2 * iMax * DEG, random() * Math.PI * 2],
      k * 4,
    )
    phase.set([random() * Math.PI * 2, random() * Math.PI * 2], k * 2)
  }
  const geometry = new BufferGeometry()
  geometry.setAttribute(
    'position',
    new BufferAttribute(new Float32Array(count * 3), 3),
  )
  geometry.setAttribute('aOrbit', new BufferAttribute(orbit, 4))
  geometry.setAttribute('aPhase', new BufferAttribute(phase, 2))
  const material = new ShaderMaterial({
    vertexShader: beltVertex,
    fragmentShader: beltFragment,
    uniforms: {
      uDays: { value: 0 },
      uLinear: { value: 0 },
      uExpand: { value: 1 },
      uPixelRatio: { value: 1 },
      uSize: { value: 1 },
      uColor: { value: new Color(color) },
      uOpacity: { value: 0.55 },
    },
    transparent: true,
    depthWrite: false,
  })
  const points = new Points(geometry, material)
  // 위치를 셰이더가 정하므로 three.js가 화면 밖이라고 잘못 판단해 숨기지 않게 함
  points.frustumCulled = false
  return points
}

/** 반투명하게 빛나는 껍질 재질 (태양 폭풍, 성운, 초신성 잔해) */
function makeShell(color: string, opacity: number) {
  return new ShaderMaterial({
    vertexShader: shellVertex,
    fragmentShader: shellFragment,
    uniforms: {
      uColor: { value: new Color(color) },
      uOpacity: { value: opacity },
      uTime: { value: 0 },
    },
    transparent: true,
    depthWrite: false,
    side: DoubleSide,
    blending: AdditiveBlending,
  })
}

/** 반투명 선 재질 (궤도선·경로선) */
const lineMaterial = (color: string, opacity: number) =>
  new LineBasicMaterial({
    color,
    transparent: true,
    opacity,
    depthWrite: false,
  })

/** 태양계 장면을 만듦 */
export function createSolarScene(env: SceneEnv): ScaleScene {
  const TEXTURES = earthTextures(env)
  const scene = new Scene()
  // 별 하늘과 은하수
  const sky = makeSky({
    radius: 9000,
    stars: 5200,
    milkyWay: 1,
    seed: 7,
    frame: 'ecliptic',
  })
  scene.add(sky.group)

  // ── 태양 ──
  const sunGroup = new Group()
  const sunMaterial = new ShaderMaterial({
    vertexShader: sunVertex,
    fragmentShader: sunFragment,
    uniforms: {
      uColor: { value: new Color('#ffd27a') },
      uTime: { value: 0 },
      uGiant: { value: 0 },
      uMap: { value: null },
      uHasMap: { value: 0 },
    },
  })
  const sunMesh = new Mesh(new SphereGeometry(1, 64, 32), sunMaterial)
  // 표면 지도는 덜 급함 (그동안은 잡음으로 그린 쌀알 무늬)
  if (BODIES.sun.texture)
    loadTextureLater(asset(`textures/${BODIES.sun.texture}.webp`))
      .then((texture) => {
        sunMaterial.uniforms.uMap.value = texture
        sunMaterial.uniforms.uHasMap.value = 1
      })
      .catch(() => {})
  // 코로나 (태양 둘레의 빛 번짐)
  const corona = makeGlow('#ffcf7a', 1, 1, 0.6)
  // 채층과 홍염 (가장자리에 붙은 붉은 띠와 솟는 불꽃)
  const prominence = new Mesh(
    new PlaneGeometry(1, 1),
    new ShaderMaterial({
      vertexShader: glowVertex,
      fragmentShader: prominenceFragment,
      uniforms: {
        uColor: { value: new Color('#ffd27a') },
        uTime: { value: 0 },
        uIntensity: { value: 1 },
      },
      transparent: true,
      depthWrite: false,
      blending: AdditiveBlending,
    }),
  )
  prominence.renderOrder = 5
  // 태양을 블랙홀로 바꿨을 때 보이는 블랙홀 그림 (평소에는 숨김)
  const sunHole = new Mesh(
    new PlaneGeometry(1, 1),
    new ShaderMaterial({
      vertexShader: glowVertex,
      fragmentShader: blackHoleFragment,
      uniforms: { uTime: { value: 0 }, uDisk: { value: 0.35 } },
      transparent: true,
      depthWrite: false,
    }),
  )
  sunHole.visible = false
  sunHole.renderOrder = 6
  // 고르기용 투명 구. userData.id에 대상 id를 적어 두고 pick에서 읽습니다
  const sunPick = new Mesh(
    new SphereGeometry(1, 12, 8),
    new MeshBasicMaterial({ visible: false }),
  )
  sunPick.userData.id = 'sun'
  sunGroup.add(sunMesh, prominence, corona, sunHole, sunPick)
  // 블랙홀 3D 모델이 있으면 그림 대신 보여 줌 (없으면 그림 그대로)
  const sunHoleModel = blackHoleSlot(sunGroup, sunHole)
  scene.add(sunGroup)
  // 행성상 성운 (태양이 늙어 겉껍질을 날릴 때)
  const nebula = new Mesh(
    new SphereGeometry(1, 64, 32),
    makeShell('#57d0c8', 0.35),
  )
  nebula.visible = false
  scene.add(nebula)

  // ── 행성·위성 ──
  const visuals = new Map<BodyId, BodyVisual>()
  // 광선으로 고를 수 있는 물체들
  const pickables: Mesh[] = [sunPick]
  for (const id of BODY_IDS) {
    if (id === 'sun') continue
    const body = BODIES[id]
    const radius = bodyVisualRadius(id)
    const group = new Group()
    const spin = new Group()
    const material = makePlanetMaterial(id)
    const shape = SHAPES[id]
    // 표면: 근사 모양이 있으면 그것, 없으면 공 (행성은 더 촘촘하게)
    const mesh = new Mesh(
      shape
        ? makeShapeGeometry(shape)
        : // 가까이 다가가도 테두리가 각져 보이지 않게 행성 64×32, 나머지 48×24
          new SphereGeometry(
            1,
            body.kind === 'planet' ? 64 : 48,
            body.kind === 'planet' ? 32 : 24,
          ),
      material,
    )
    spin.add(mesh)
    // 실제 모양 모델을 불러오면 근사 모양과 바꿈. void는 "이 Promise를 일부러 기다리지 않는다"는 표시
    if (shape)
      void loadRealShape(id).then((real) => {
        // 사용자가 넣은 3D 모델이 먼저 와 있으면 그것을 둠
        if (!real || mesh.userData.model) return
        mesh.geometry.dispose()
        mesh.geometry = real
      })
    // 사용자가 넣은 3D 모델(models/bodies/<천체>.glb|.gltf, docs/3d-models.md)이 있으면 모양과 텍스처를 바꿔 끼움. 효과는 그대로
    void loadBodyModel(id)
      .then((model) => {
        if (!model) return
        mesh.geometry.dispose()
        mesh.geometry = model.geometry
        mesh.userData.model = true
        // 모델 재질의 텍스처는 모델 UV로 읽음 (모델 UV는 aModelUv)
        if (model.texture) {
          material.userData.model = true
          material.uniforms.uMap.value = model.texture
          material.uniforms.uHasMap.value = 1
          material.uniforms.uModelMap.value = 1
          // 높이 지도가 없으면 굴곡을 사진 밝기로 어림하는데, 모델 텍스처는 경위도 지도가 아니라 끔
          if (!surfaceUniforms(id).height) material.uniforms.uBump.value = 0
        }
      })
      .catch(() => {})
    // 반지름 1짜리 공을 화면 반지름만큼 키움
    spin.scale.setScalar(radius)
    group.add(spin)
    // 고르기용 구: 작은 천체도 누르기 쉽게 실제보다 크게
    const pick = new Mesh(
      new SphereGeometry(Math.max(radius * 1.4, 0.32), 12, 8),
      new MeshBasicMaterial({ visible: false }),
    )
    pick.userData.id = id
    group.add(pick)
    pickables.push(pick)
    const visual: BodyVisual = { id, group, spin, material, pick, radius }
    // 대기가 있는 천체
    if (body.glow) {
      visual.glow = makeAtmosphere(
        body.glow.color,
        body.glow.strength,
        surfaceUniforms(id).sunset,
      )
      visual.glow.scale.setScalar(radius)
      group.add(visual.glow)
    }
    if (body.texture) {
      const name = id === 'earth' ? TEXTURES.earth : body.texture
      // 행성과 달은 바로, 작은 위성·왜행성은 그 뒤에 (소개 화면 불러오기를 늦추지 않게)
      const load =
        body.kind === 'planet' || id === 'moon' ? loadTexture : loadTextureLater
      load(asset(`textures/${name}.webp`))
        .then((texture) => {
          // 고해상도 지도나 사용자 모델의 텍스처가 먼저 와 있으면 덮어쓰지 않음
          if (material.userData.hd || material.userData.model) return
          material.uniforms.uMap.value = texture
          material.uniforms.uHasMap.value = 1
          // 높이 지도가 따로 없으면 이 지도의 밝기로 굴곡을 어림하므로 이웃 텍셀 거리를 이 지도 크기에 맞춤
          if (!surfaceUniforms(id).height)
            material.uniforms.uTexel.value = texel(texture)
        })
        .catch(() => {})
    }
    // 실제 고도로 만든 높이 지도 (표면 사진보다 늦게, 첫 화면을 늦추지 않게)
    const height = surfaceUniforms(id).height
    if (height)
      // 높이는 색이 아닌 자료라 색 공간 변환 없이 (둘째 인자 false)
      loadTextureLater(asset(`textures/${height}.webp`), false)
        .then((texture) => {
          material.uniforms.uHeight.value = texture
          material.uniforms.uHasHeight.value = 1
          material.uniforms.uTexel.value = texel(texture)
        })
        .catch(() => {})
    // 지구: 밤의 도시 불빛과 구름층
    if (id === 'earth') {
      loadTexture(asset(`textures/${TEXTURES.lights}.webp`))
        .then((texture) => {
          material.uniforms.uNight.value = texture
          material.uniforms.uHasNight.value = 1
        })
        .catch(() => {})
      const cloudMaterial = new ShaderMaterial({
        vertexShader: planetVertex,
        fragmentShader: cloudFragment,
        uniforms: {
          uMap: { value: null },
          uSunPos: { value: new Vector3() },
          uOpacity: { value: 0 },
          uOffset: { value: 0 },
        },
        transparent: true,
        depthWrite: false,
      })
      // 구름은 표면보다 조금 큰 구에. 구름 텍스처는 불러오기 진행에 넣지 않음 (둘째 인자 false)
      visual.clouds = new Mesh(new SphereGeometry(1.012, 64, 32), cloudMaterial)
      spin.add(visual.clouds)
      loadTexture(asset('textures/earth-clouds.webp'), false)
        .then((texture) => {
          cloudMaterial.uniforms.uMap.value = texture
          cloudMaterial.uniforms.uOpacity.value = 0.85
          // 같은 구름 지도로 지표에 구름 그림자
          material.uniforms.uClouds.value = texture
          material.uniforms.uHasClouds.value = 1
        })
        .catch(() => {})
    }
    // 고리 (토성)
    if (body.rings) {
      const rings = body.rings
      const ringGeometry = new RingGeometry(
        body.rings.inner,
        body.rings.outer,
        128,
        1,
      )
      // 원판 반지름 방향으로 텍스처 u가 흐르도록 uv를 다시 적음
      const pos = ringGeometry.attributes.position
      const uv = ringGeometry.attributes.uv
      for (let i = 0; i < pos.count; i++) {
        const r = Math.hypot(pos.getX(i), pos.getY(i))
        uv.setXY(
          i,
          (r - body.rings.inner) / (body.rings.outer - body.rings.inner),
          0.5,
        )
      }
      // 세워진 원판을 눕힘
      ringGeometry.rotateX(-Math.PI / 2)
      // 고리 재질: 행성이 고리에 드리우는 그림자를 그리려고 셰이더로 (태양 방향은 매 프레임 고침)
      const ringMaterial = new ShaderMaterial({
        vertexShader: ringVertex,
        fragmentShader: ringFragment,
        uniforms: {
          uMap: { value: null },
          uHasMap: { value: 0 },
          uColor: { value: new Color('#d9c9a3') },
          uOpacity: { value: 0.85 },
          uSunLocal: { value: material.uniforms.uSunLocal.value },
          uLight: { value: 1 },
        },
        transparent: true,
        side: DoubleSide,
        depthWrite: false,
      })
      visual.ring = ringMaterial
      loadTexture(asset('textures/saturn-ring.webp'))
        .then((texture) => {
          ringMaterial.uniforms.uMap.value = texture
          ringMaterial.uniforms.uHasMap.value = 1
          // 같은 고리 지도로 행성 표면에 고리 그림자 (안쪽·바깥 반지름은 행성 반지름 단위)
          material.uniforms.uRingMap.value = texture
          material.uniforms.uRing.value.set(rings.inner, rings.outer, 1)
        })
        .catch(() => {})
      spin.add(new Mesh(ringGeometry, ringMaterial))
    }
    // 궤도선: 행성은 장면에, 위성은 아래에서 모행성 그룹에 넣음
    if (!body.parent) {
      visual.orbit = new LineLoop(
        new BufferGeometry(),
        lineMaterial('#7c9cff', 0.28),
      )
      scene.add(visual.orbit)
    } else {
      visual.orbit = new LineLoop(
        new BufferGeometry(),
        lineMaterial('#7c9cff', 0.22),
      )
    }
    visuals.set(id, visual)
    scene.add(group)
  }
  // 위성 궤도는 모행성 그룹 안에 (모행성과 함께 움직이게)
  for (const visual of visuals.values()) {
    const parent = BODIES[visual.id].parent
    if (parent && visual.orbit) visuals.get(parent)?.group.add(visual.orbit)
  }

  // ── 띠 ── (점 수, 시드, 긴반지름 범위 AU, 최대 이심률, 최대 기울기, 색)
  const asteroidBelt = makeBelt(2600, 11, [2.15, 3.3], 0.2, 16, '#b8a690')
  const kuiperBelt = makeBelt(2200, 23, [39, 48], 0.1, 10, '#8fa6c8')
  scene.add(asteroidBelt, kuiperBelt)

  // ── 거주 가능 영역 ── (초록 고리)
  const hz = new Mesh(
    new RingGeometry(1, 2, 160, 1).rotateX(-Math.PI / 2),
    new MeshBasicMaterial({
      color: '#5fe0a8',
      transparent: true,
      opacity: 0.1,
      side: DoubleSide,
      depthWrite: false,
    }),
  )
  let hzKey = ''
  scene.add(hz)

  // ── 선택 표시 ──
  const shell = makeSelectionShell()
  scene.add(shell)

  // ── 재해 표현 ──
  // 다가오는 충돌체 (동시에 6개까지): 바위, 혜성 꼬리, 경로선을 미리 만들어 두고 필요할 때만 보임
  const impactors = Array.from({ length: 6 }, () => {
    const group = new Group()
    const rock = new Mesh(
      new IcosahedronGeometry(1, 1),
      new MeshBasicMaterial({ color: '#b8aa98' }),
    )
    rock.scale.setScalar(0.06)
    const tail = makeGlow('#bfe3ff', 0.6, 0.7)
    const path = new Line(new BufferGeometry(), lineMaterial('#ffa25c', 0.5))
    group.add(rock, tail)
    group.visible = false
    path.visible = false
    scene.add(group, path)
    return { group, rock, tail, path }
  })
  // 충돌 섬광 (잠깐 보이고 사라지므로 그때그때 만들고 지움)
  const flashes: Array<{
    mesh: Mesh
    start: number
    body: BodyId
    dir: Vector3
    size: number
  }> = []
  // 이미 섬광을 보여 준 충돌
  const seenHits = new Set<string>()
  // 폭풍 등급마다 퍼지는 원뿔 각이 달라 구의 일부(캡)를 각도별로 한 번만 만듦
  const stormCaps = new Map<number, SphereGeometry>()
  const stormCap = (halfAngle: number) => {
    let cap = stormCaps.get(halfAngle)
    if (!cap) {
      cap = new SphereGeometry(1, 48, 12, 0, Math.PI * 2, 0, halfAngle * DEG)
      stormCaps.set(halfAngle, cap)
    }
    return cap
  }
  // 태양 폭풍 (동시에 4개까지)
  const storms = Array.from({ length: 4 }, () => {
    const mesh = new Mesh(stormCap(45), makeShell('#fff0dc', 1))
    mesh.visible = false
    scene.add(mesh)
    return mesh
  })
  // 별 폭발: 빛과 초신성 잔해 (4개까지)
  const blastSprites = Array.from({ length: 4 }, () => {
    const glow = makeGlow('#dfe8ff', 1, 1, 1)
    glow.visible = false
    const remnant = new Mesh(
      new SphereGeometry(1, 32, 16),
      makeShell('#ff7ab8', 0.4),
    )
    remnant.visible = false
    scene.add(glow, remnant)
    return { glow, remnant }
  })
  // 폭발을 처음 본 실제 시각
  const blastSeen = new Map<string, number>()

  // 지나가는 천체 (떠돌이 별·블랙홀·떠돌이 행성)와 그 경로선
  const intruder = new Group()
  const intruderStar = new Mesh(
    new SphereGeometry(1, 32, 16),
    new MeshBasicMaterial({ color: '#ffffff' }),
  )
  const intruderGlow = makeGlow('#ffffff', 1, 1, 0.4)
  const intruderHole = new Mesh(
    new PlaneGeometry(1, 1),
    new ShaderMaterial({
      vertexShader: glowVertex,
      fragmentShader: blackHoleFragment,
      uniforms: { uTime: { value: 0 }, uDisk: { value: 0.6 } },
      transparent: true,
      depthWrite: false,
    }),
  )
  intruder.add(intruderStar, intruderGlow, intruderHole)
  const intruderHoleModel = blackHoleSlot(intruder, intruderHole)
  intruder.visible = false
  const intruderPath = new Line(
    new BufferGeometry(),
    lineMaterial('#ff9a9a', 0.45),
  )
  intruderPath.visible = false
  const intruderPick = new Mesh(
    new SphereGeometry(1, 12, 8),
    new MeshBasicMaterial({ visible: false }),
  )
  intruderPick.userData.id = 'intruder'
  intruder.add(intruderPick)
  scene.add(intruder, intruderPath)

  // ── 우주적 존재, 우주 대전, 문명 단계(카르다쇼프)의 함대 ──
  const beings = createBeingLayer()
  scene.add(beings.group)
  const wars = createWarLayer()
  scene.add(wars.group)
  const civFleet = createCivFleetLayer()
  scene.add(civFleet.group)

  // ── 유성 ── 선분 48개를 한 번에 그림 (선분마다 머리·꼬리 두 점)
  const METEORS = 48
  const meteorGeometry = new BufferGeometry()
  meteorGeometry.setAttribute(
    'position',
    new BufferAttribute(new Float32Array(METEORS * 6), 3),
  )
  meteorGeometry.setAttribute(
    'color',
    new BufferAttribute(new Float32Array(METEORS * 6), 3),
  )
  const meteorLines = new LineSegments(
    meteorGeometry,
    new LineBasicMaterial({
      vertexColors: true,
      transparent: true,
      blending: AdditiveBlending,
      depthWrite: false,
    }),
  )
  meteorLines.frustumCulled = false
  scene.add(meteorLines)
  // 유성마다 남은 수명·전체 수명·시작점·방향
  const meteors = Array.from({ length: METEORS }, () => ({
    alive: 0,
    life: 0,
    start: new Vector3(),
    dir: new Vector3(),
  }))
  // 이번 프레임까지 쌓인 "새로 떨어뜨릴 유성 수"
  let meteorBudget = 0
  const meteorRandom = seededRandom(99)
  // 유성우마다 모혜성 먼지 띠 (처음 필요할 때 만듦)
  const streams = new Map<string, Points>()
  function streamFor(id: string) {
    let points = streams.get(id)
    if (points) return points
    const shower = METEOR_SHOWERS.find((s) => s.id === id)
    if (!shower) return null
    const random = seededRandom(id.length * 977)
    const count = 900
    const raw: Vec3[] = []
    const el = shower.parentOrbit
    // 모혜성 궤도 위의 점들을 조금씩 흩뜨림
    const pts = orbitPoints(el, count)
    for (let k = 0; k < count; k++) {
      const p = pts[k]
      const spread = 0.012 * length(p)
      raw.push([
        p[0] + (random() - 0.5) * spread,
        p[1] + (random() - 0.5) * spread,
        p[2] + (random() - 0.5) * spread,
      ])
    }
    const geometry = new BufferGeometry()
    geometry.setAttribute(
      'position',
      new BufferAttribute(new Float32Array(count * 3), 3),
    )
    points = new Points(
      geometry,
      new ShaderMaterial({
        vertexShader: `uniform float uPixelRatio; void main(){ vec4 mv = modelViewMatrix * vec4(position,1.0); gl_PointSize = 2.0 * uPixelRatio; gl_Position = projectionMatrix * mv; }`,
        fragmentShader: `uniform vec3 uColor; uniform float uOpacity; void main(){ vec2 p = gl_PointCoord*2.0-1.0; if(dot(p,p)>1.0) discard; gl_FragColor = vec4(uColor, uOpacity); }`,
        uniforms: {
          uPixelRatio: { value: 1 },
          uColor: { value: new Color('#9fd6ff') },
          uOpacity: { value: 0.45 },
        },
        transparent: true,
        depthWrite: false,
      }),
    )
    // AU 단위 원본 위치를 기억해 두고, 거리 보기 방식이 바뀌면 장면 좌표로 다시 바꿈
    points.userData.raw = raw
    points.userData.mode = ''
    points.frustumCulled = false
    streams.set(id, points)
    scene.add(points)
    return points
  }

  // ── 거대 구조물 ──
  const structures = new Group()
  scene.add(structures)
  // 다이슨 군집: 점 5000개가 일곱 궤도면에 나뉘어 태양을 돎
  const SWARM = 5000
  const swarmRandom = seededRandom(5)
  const swarmData = Array.from({ length: SWARM }, () => ({
    r: 0.45 + swarmRandom() * 0.1,
    plane: Math.floor(swarmRandom() * 7),
    phase: swarmRandom() * Math.PI * 2,
  }))
  const swarmGeometry = new BufferGeometry()
  swarmGeometry.setAttribute(
    'position',
    new BufferAttribute(new Float32Array(SWARM * 3), 3),
  )
  const swarm = new Points(
    swarmGeometry,
    new ShaderMaterial({
      vertexShader: `uniform float uPixelRatio; void main(){ vec4 mv = modelViewMatrix * vec4(position,1.0); gl_PointSize = 2.2 * uPixelRatio; gl_Position = projectionMatrix * mv; }`,
      fragmentShader: `void main(){ vec2 p = gl_PointCoord*2.0-1.0; if(dot(p,p)>1.0) discard; gl_FragColor = vec4(1.0,0.82,0.45,0.85); }`,
      uniforms: { uPixelRatio: { value: 1 } },
      transparent: true,
      depthWrite: false,
      blending: AdditiveBlending,
    }),
  )
  swarm.frustumCulled = false
  // 다이슨 구: 정이십면체의 모서리 선과 옅은 판
  const sphereShell = new Group()
  const sphereGeo = new IcosahedronGeometry(1, 3)
  const sphereLines = new LineSegments(
    new EdgesGeometry(sphereGeo),
    lineMaterial('#ffd27a', 0.25),
  )
  const spherePanels = new Mesh(
    sphereGeo,
    new MeshBasicMaterial({
      color: '#c79a4a',
      transparent: true,
      opacity: 0.08,
      side: DoubleSide,
      depthWrite: false,
    }),
  )
  sphereShell.add(sphereLines, spherePanels)
  // 링월드: 띠와 그 안쪽에서 낮밤을 만드는 그림자 판
  const ringworld = new Group()
  const ringBand = new Mesh(
    new CylinderGeometry(1, 1, 0.02, 256, 1, true),
    new MeshBasicMaterial({
      color: '#7fa7d8',
      transparent: true,
      opacity: 0.75,
      side: DoubleSide,
    }),
  )
  const shadowSquares = new Mesh(
    new CylinderGeometry(0.42, 0.42, 0.012, 20, 1, true),
    new MeshBasicMaterial({
      color: '#0b1226',
      transparent: true,
      opacity: 0.7,
      side: DoubleSide,
    }),
  )
  ringworld.add(ringBand, shadowSquares)
  // 항성 엔진의 반사 거울 (구의 일부)
  const engineMirror = new Mesh(
    new SphereGeometry(1, 48, 24, 0, Math.PI * 2, 0, 0.9),
    new MeshBasicMaterial({
      color: '#c8d4ff',
      transparent: true,
      opacity: 0.35,
      side: DoubleSide,
      depthWrite: false,
    }),
  )
  engineMirror.rotation.z = Math.PI / 2
  // 우주 차양막, 감시 망원경, 행성 방어망, 화성 자기 방패, 오닐 실린더, 우주 엘리베이터, 궤도 견인기
  const sunshade = new Mesh(
    new CircleGeometry(0.13, 32),
    new MeshBasicMaterial({
      color: '#2a3558',
      transparent: true,
      opacity: 0.85,
      side: DoubleSide,
    }),
  )
  const sentinel = new Mesh(
    new SphereGeometry(0.035, 12, 8),
    new MeshBasicMaterial({ color: '#4fc3ff' }),
  )
  const defenseNet = new Group()
  defenseNet.add(
    new LineLoop(
      new BufferGeometry().setFromPoints(
        Array.from(
          { length: 64 },
          (_, i) =>
            new Vector3(
              Math.cos((i / 64) * Math.PI * 2),
              0,
              Math.sin((i / 64) * Math.PI * 2),
            ),
        ),
      ),
      lineMaterial('#7c9cff', 0.6),
    ),
  )
  for (let i = 0; i < 12; i++) {
    const dot = new Mesh(
      new SphereGeometry(0.03, 8, 6),
      new MeshBasicMaterial({ color: '#dfe6ff' }),
    )
    const t = (i / 12) * Math.PI * 2
    dot.position.set(Math.cos(t), 0, Math.sin(t))
    defenseNet.add(dot)
  }
  defenseNet.rotation.x = 0.5
  const marsShield = new Mesh(
    new TorusGeometry(0.42, 0.025, 8, 48),
    new MeshBasicMaterial({
      color: '#7ecbff',
      transparent: true,
      opacity: 0.85,
    }),
  )
  const marsShieldGlow = makeGlow('#4fc3ff', 1.4, 0.6)
  const oneill = new Group()
  for (const offset of [-0.07, 0.07]) {
    const cylinder = new Mesh(
      new CylinderGeometry(0.03, 0.03, 0.22, 16),
      new MeshBasicMaterial({ color: '#d7deef' }),
    )
    cylinder.position.x = offset
    oneill.add(cylinder)
  }
  const elevator = new Line(
    new BufferGeometry().setFromPoints([
      new Vector3(1, 0, 0),
      new Vector3(2.6, 0, 0),
    ]),
    lineMaterial('#dfe6ff', 0.8),
  )
  const tug = new Mesh(
    new IcosahedronGeometry(0.07, 1),
    new MeshBasicMaterial({ color: '#a79a88' }),
  )
  structures.add(
    swarm,
    sphereShell,
    ringworld,
    engineMirror,
    sunshade,
    sentinel,
    defenseNet,
    marsShield,
    marsShieldGlow,
    oneill,
    tug,
  )

  // ── 프레임마다 쓰는 값 ──
  // 이번 프레임의 천체 위치 (장면 좌표)
  const positions = new Map<BodyId, Vector3>()
  // 거리 보기 방식 (압축/실제), 태양의 화면 반지름
  let mode: DistanceMode = 'compressed'
  let sunRadius = 2
  // 궤도선을 마지막으로 다시 그린 시각
  let lastOrbitUpdate = -1
  let lastMoonOrbitYear = -1e12
  // 세계가 바뀌었는지 (처음으로·불러오기면 사건 id가 다시 1부터 시작)
  let lastNextId = 0
  let lastWorldYear = -Infinity
  // 계산에 다시 쓰는 임시 값
  const tmp = new Vector3()
  const quat = new Quaternion()
  // 천체 지역 좌표의 태양 방향을 구할 때 다시 쓰는 임시 값 (프레임마다 새로 만들지 않게)
  const inverseSpin = new Quaternion()

  // 천체의 장면 위치 (사라졌거나 모르면 null)
  function scenePosition(world: WorldState, id: BodyId): Vector3 | null {
    const body = BODIES[id]
    // 위성: 모행성에서의 방향은 그대로, 거리는 보기 좋게 고친 값으로
    if (body.parent) {
      const parent =
        positions.get(body.parent) ?? scenePosition(world, body.parent)
      if (!parent || isRemoved(world, id)) return null
      const off = satelliteOffsetKm(id, yearToJd(world.orbitYear))
      const dir = toVector(eclipticToScene(normalize(off)))
      return dir
        .multiplyScalar(satelliteVisualDistance(length(off), body.parent))
        .add(parent)
    }
    // 행성: 태양 중심 위치(AU)를 장면 좌표로
    const p = bodyPositionAu(world, id)
    return p ? toVector(toScene(p, mode)) : null
  }

  // 궤도선을 고침
  function updateOrbits(
    world: WorldState,
    selected: string | null,
    show: boolean,
    elapsed: number,
  ) {
    // N체 계산 중에는 궤도가 계속 바뀌므로 0.25초에 한 번만 다시 계산
    const nbodyLive = Boolean(world.nbody)
    const refresh = !nbodyLive || elapsed - lastOrbitUpdate > 0.25
    if (refresh) lastOrbitUpdate = elapsed
    // 태양의 중력 변수 (태양이 질량을 잃으면 줄어듦)
    const muSun = MU_SUN * sunState(world).mass
    for (const visual of visuals.values()) {
      const orbit = visual.orbit
      if (!orbit) continue
      const removed = isRemoved(world, visual.id)
      // 궤도를 다시 계산하지 않는 프레임에도 직전 판정(열린 궤도면 숨김)을 유지
      orbit.visible = show && !removed && visual.orbitValid !== false
      const material = orbit.material as LineBasicMaterial
      // 고른 천체의 궤도는 밝게
      material.opacity =
        visual.id === selected ? 0.8 : BODIES[visual.id].parent ? 0.18 : 0.28
      material.color.set(visual.id === selected ? '#a9bdff' : '#7c9cff')
      // 열린 궤도로 숨긴 것도 다시 계산할 수 있게 보기 설정과 사라짐만 보고 건너뜀
      if (!show || removed) continue
      // 위성 궤도: 한 바퀴를 96점으로. 날짜가 조금(0.02년) 바뀔 때만 다시 그림
      if (BODIES[visual.id].parent) {
        if (
          Math.abs(world.orbitYear - lastMoonOrbitYear) < 0.02 &&
          visual.orbitKey
        )
          continue
        const parent = BODIES[visual.id].parent!
        const orbitSpec = BODIES[visual.id].orbit
        const period =
          orbitSpec.type === 'satellite' ? orbitSpec.periodDays : 27.32
        const jd = yearToJd(world.orbitYear)
        const pts: Vector3[] = []
        for (let k = 0; k < 96; k++) {
          const off = satelliteOffsetKm(visual.id, jd + (k / 96) * period)
          pts.push(
            toVector(eclipticToScene(normalize(off))).multiplyScalar(
              satelliteVisualDistance(length(off), parent),
            ),
          )
        }
        setLine(orbit, pts)
        visual.orbitKey = 'moon'
        continue
      }
      if (!refresh) continue
      // 행성 궤도 요소. N체 계산 중이면 지금 위치·속도에서 다시 구하고, 열린 궤도(이심률 ≥ 1)면 그리지 않음
      let el = bodyElements(world, visual.id)
      if (nbodyLive && world.nbody) {
        const i = indexOf(world.nbody, visual.id)
        if (i >= 0) {
          const rel = relativeState(world.nbody, i, 0)
          const live = elementsFromState(rel.r, rel.v, muSun)
          el = live.e < 1 ? live : null
        }
      }
      visual.orbitValid = Boolean(el)
      if (!el) {
        orbit.visible = false
        continue
      }
      orbit.visible = show
      // 궤도 요소를 글자로 묶은 열쇠: 지난번과 같으면 선을 다시 만들지 않음
      const key = `${mode}|${el.a.toPrecision(5)}|${el.e.toFixed(4)}|${el.i.toFixed(2)}|${el.node.toFixed(1)}|${el.argPeri.toFixed(1)}`
      if (key === visual.orbitKey) continue
      visual.orbitKey = key
      // 길쭉한 궤도는 점을 더 촘촘히
      const segments = el.e > 0.5 ? 512 : 256
      setLine(
        orbit,
        orbitPoints(el, segments).map((p) => toVector(toScene(p, mode))),
      )
    }
    if (Math.abs(world.orbitYear - lastMoonOrbitYear) >= 0.02)
      lastMoonOrbitYear = world.orbitYear
  }

  // 천체 하나를 고침 (위치, 자전, 빛, 흔적)
  function updateBody(
    visual: BodyVisual,
    world: WorldState,
    ctx: FrameContext,
    sunColor: Color,
  ) {
    const id = visual.id
    const pos = positions.get(id)
    visual.group.visible = Boolean(pos)
    if (!pos) return
    visual.group.position.copy(pos)
    const jd = yearToJd(world.orbitYear)
    const parent = BODIES[id].parent
    // 위성이면 모행성 쪽 방향 (조석 고정: 늘 같은 면이 모행성을 보게). 장면 좌표를 황도 좌표로 되돌려 넘김
    const toward =
      parent && positions.get(parent)
        ? (() => {
            const p = positions.get(parent)!.clone().sub(pos)
            return [p.x, -p.z, p.y] as Vec3
          })()
        : undefined
    // 자전축과 자전각을 회전으로
    visual.spin.quaternion.copy(axesQuaternion(bodyAxes(id, jd, toward), quat))
    const u = visual.material.uniforms
    u.uSunPos.value.set(0, 0, 0)
    u.uSunColor.value.copy(sunColor)
    // 태양(원점) 쪽 방향을 자전하는 지역 좌표로: 고리 그림자는 고리 면이 지역 y = 0이라 이 좌표에서 셈
    u.uSunLocal.value
      .copy(pos)
      .negate()
      .applyQuaternion(inverseSpin.copy(visual.spin.quaternion).invert())
      .normalize()
    // 일식·월식: 그림자를 드리울 수 있는 천체(모행성·위성)의 화면 위치와, 실제 반지름·거리로 정한 그림자 크기.
    // 어느 쪽이든 안 보이거나 위치를 모르면 반그림자 반지름 0으로 끔
    const occluders = u.uOccluders.value as Vector4[]
    const shapes = u.uOccluderShape.value as Vector4[]
    const hereAu = bodyPositionAu(world, id)
    occludersOf(id).forEach((other, i) => {
      const at = positions.get(other)
      const shadow = shadowFrom(
        id,
        other,
        hereAu,
        bodyPositionAu(world, other),
        sunState(world).radius,
        visual.radius,
      )
      if (!at || !shadow) return occluders[i]!.set(0, 0, 0, 0)
      occluders[i]!.set(at.x, at.y, at.z, shadow.penumbra)
      shapes[i]!.set(shadow.umbra, shadow.maxCover, shadow.red, 0)
    })
    // 띠의 흐름은 실제 흐른 시간으로 ('동작 줄이기'면 멈춤)
    u.uFlowTime.value = ctx.reducedMotion ? 0 : ctx.elapsed
    // 받는 햇빛에 따라 밝기 (먼 천체도 보이도록 0.12제곱으로 눌러 씀)
    const s = bodyInsolation(world, id)
    u.uLight.value = s <= 0 ? 0 : clamp(0.2 + 0.9 * s ** 0.12, 0, 1.6)
    if (visual.ring) visual.ring.uniforms.uLight.value = u.uLight.value
    // 카메라가 반지름의 8배 안으로 다가가면 고해상도 지도로 바꿈. 미리 받지 않는 파일이라 못 받으면(오프라인) 기본 지도 그대로
    if (
      wantsHd(id, ctx.camera.position.distanceTo(pos), visual.radius, {
        requested: Boolean(visual.hdRequested),
        smallTextures: env.smallTextures,
      })
    ) {
      visual.hdRequested = true
      void loadHd(`${id}.webp`)
        .then((texture) => {
          if (!texture) return
          // 사용자 모델의 텍스처가 있으면 낮 지도는 그대로 두고(밤 불빛·구름은 아래에서 바꿈)
          if (!visual.material.userData.model) {
            visual.material.userData.hd = true
            u.uMap.value = texture
            u.uHasMap.value = 1
            if (!surfaceUniforms(id).height) u.uTexel.value = texel(texture)
          }
          // 지구는 밤 불빛과 구름도 4K로 (파일마다 받을 수 있는지 따로 확인: 오프라인이면 캐시에 있는 것만)
          if (id === 'earth') {
            void loadHd('earth-lights.webp')
              .then((lights) => {
                if (lights) u.uNight.value = lights
              })
              .catch(() => {})
            void loadHd('earth-clouds.webp')
              .then((clouds) => {
                if (!clouds) return
                // 구름층과 지표의 구름 그림자가 같은 지도를 쓰게
                if (visual.clouds)
                  (
                    visual.clouds.material as ShaderMaterial
                  ).uniforms.uMap.value = clouds
                u.uClouds.value = clouds
              })
              .catch(() => {})
          }
        })
        .catch(() => {})
    }
    u.uTime.value = ctx.elapsed
    // 표면 온도: 250°C부터 달아올라 붉게
    const temp = bodyTemperatureC(world, id) ?? 0
    u.uHeat.value = clamp((temp - 250) / 900, 0, 1)
    const aurora = activeAuroras(world).find((a) => a.body === id)
    u.uAurora.value = aurora ? aurora.strength : 0
    // 지구: 바다 마름, 얼어붙음, 도시 불빛, 구름
    if (id === 'earth') {
      u.uDry.value = 1 - world.earth.ocean
      u.uIce.value = clamp((-10 - temp) / 40, 0, 1)
      const base = baselinePopulation(world.year)
      // 문명이 쓰는 에너지만큼 밝게 (지금 0.73이 1, 고대는 거의 꺼짐, Ⅰ단계 이상은 더 밝음)
      const k = kardashev(civilizationPower(world)) ?? 0
      u.uCityLights.value =
        clamp(earthPopulation(world) / base, 0, 1) *
        clamp((k - 0.45) / 0.28, 0, 1.6)
      // 구름은 천천히 흐르고, 바다가 마르거나 너무 뜨거우면 사라짐
      if (visual.clouds) {
        const cu = (visual.clouds.material as ShaderMaterial).uniforms
        cu.uOffset.value = (ctx.elapsed * 0.004) % 1
        // 구름 그림자도 구름과 함께 흐르고, 구름이 사라지면 그림자도 사라짐
        u.uCloudOffset.value = cu.uOffset.value
        cu.uOpacity.value = cu.uMap.value
          ? clamp(0.85 * world.earth.ocean, 0, 0.85) * (temp > 200 ? 0 : 1)
          : 0
        u.uHasClouds.value = cu.uMap.value && cu.uOpacity.value > 0 ? 1 : 0
      }
    }
    // 화성: 대기압에 따라 테라포밍된 모습
    if (id === 'mars') {
      const atmo = marsAtmosphere(world)
      u.uTerraform.value = clamp((atmo.pressureBar - 0.01) / 0.6, 0, 1)
    }
    if (visual.glow) {
      const gu = (visual.glow.material as ShaderMaterial).uniforms
      gu.uCenter.value.copy(pos)
      gu.uSunPos.value.set(0, 0, 0)
      if (id === 'mars') gu.uStrength.value = 0.35 + 0.65 * u.uTerraform.value
      if (id === 'earth') gu.uStrength.value = temp > 300 ? 0.35 : 1
    }
    // 충돌 흔적과 기지 불빛을 셰이더의 표시 배열에 채움
    const marks = u.uMarks.value as Vector4[]
    const info = u.uMarkInfo.value as Vector4[]
    for (const m of marks) m.set(0, 0, 0, 0)
    let n = 0
    const hits = world.impacts.filter(
      (im) => im.target === id && im.status === 'hit' && im.outcome,
    )
    // 최근 충돌 6개까지
    for (const im of hits.slice(-6)) {
      const o = im.outcome!
      const body = BODIES[id]
      const age = world.year - im.impactYear
      // 가스 행성의 검은 흔적: 3년에 걸쳐 옅어짐
      if (o.scarKm) {
        if (age > 3) continue
        marks[n].set(
          im.site[0],
          im.site[1],
          im.site[2],
          clamp((o.scarKm / body.radiusKm) * 1.2, 0.05, 0.7),
        )
        info[n].set(2, clamp(1 - age / 3, 0, 1), 0, 0)
        // 충돌구: 처음 며칠은 달아올라 빛남
      } else if (o.craterKm) {
        marks[n].set(
          im.site[0],
          im.site[1],
          im.site[2],
          clamp((o.craterKm / body.radiusKm) * 1.5, 0.035, 0.8),
        )
        info[n].set(1, 1, clamp(Math.exp(-age / 0.05), 0, 1), 0)
      } else continue
      n++
    }
    // 개척 기지 불빛: 인구가 많을수록 크고 밝게 (로그 눈금)
    const colony = COLONY_SITES[id]
    if (colony && n < MAX_MARKS) {
      const people = colonyPopulation(world, colony.kind)
      if (people > 0) {
        marks[n].set(
          colony.dir.x,
          colony.dir.y,
          colony.dir.z,
          0.12 + 0.12 * clamp(Math.log10(people) / 6, 0, 1),
        )
        info[n].set(3, clamp(Math.log10(people) / 5, 0.3, 1.2), 0, 0)
      }
    }
  }

  // 재해 연출을 고침
  function updateHazards(world: WorldState, ctx: FrameContext) {
    // 다가오는 충돌체
    const incoming = world.impacts.filter((im) => im.status === 'incoming')
    impactors.forEach((slot, i) => {
      const im = incoming[i]
      const targetPos = im ? positions.get(im.target) : undefined
      if (!im || !targetPos) {
        slot.group.visible = false
        slot.path.visible = false
        return
      }
      // 남은 시간 × 속도 = 남은 거리 (AU)
      const left = im.impactYear - world.year
      const distanceAu =
        left * IMPACTOR_KINDS[im.kind].speedKms * KMS_TO_AU_PER_YEAR
      const dir = toVector(eclipticToScene(im.approach)).normalize()
      const radius = bodyVisualRadius(im.target)
      // 실제 거리 그대로면 너무 멀어 안 보이므로 0.6제곱으로 눌러 표적 가까이에 그림
      const far = radius * 1.05 + 12 * distanceAu ** 0.6
      slot.group.visible = distanceAu < 3
      slot.group.position.copy(dir).multiplyScalar(far).add(targetPos)
      slot.tail.visible = im.kind === 'comet'
      if (slot.tail.visible) {
        faceCamera(slot.tail, ctx.camera)
        slot.tail.scale.setScalar(0.5)
      }
      const scale = 0.04 + clamp(Math.log10(im.diameterM) / 50, 0, 0.08)
      slot.rock.scale.setScalar(scale)
      slot.path.visible = true
      setLine(slot.path, [
        targetPos.clone(),
        dir
          .clone()
          .multiplyScalar(radius + 12 * Math.max(distanceAu, 0.2) ** 0.6)
          .add(targetPos),
      ])
    })
    // 충돌 섬광: 새로 맞은 충돌마다 한 번 ('동작 줄이기'면 생략)
    for (const im of world.impacts) {
      if (im.status !== 'hit' || seenHits.has(impactKey(im))) continue
      seenHits.add(impactKey(im))
      if (ctx.reducedMotion) continue
      const mesh = makeGlow('#fff2c4', 1, 1.6, 1)
      scene.add(mesh)
      flashes.push({
        mesh,
        start: ctx.elapsed,
        body: im.target,
        dir: new Vector3(...im.site),
        size: bodyVisualRadius(im.target) * 2.4,
      })
    }
    // 섬광을 키우며 옅게 하다가 1.8초 뒤 지움. 배열에서 지우면서 돌 때는 뒤에서부터 돕니다 (앞에서부터 지우면 번호가 밀림)
    for (let i = flashes.length - 1; i >= 0; i--) {
      const f = flashes[i]
      const t = (ctx.elapsed - f.start) / 1.8
      const visual = visuals.get(f.body)
      if (t > 1 || !visual) {
        scene.remove(f.mesh)
        disposeObject(f.mesh)
        flashes.splice(i, 1)
        continue
      }
      // 충돌 지점은 천체와 함께 자전
      const surface = f.dir
        .clone()
        .applyQuaternion(visual.spin.quaternion)
        .multiplyScalar(visual.radius * 1.02)
      f.mesh.position.copy(visual.group.position).add(surface)
      f.mesh.scale.setScalar(f.size * (0.3 + t * 1.4))
      ;(f.mesh.material as ShaderMaterial).uniforms.uIntensity.value =
        1.6 * (1 - t) ** 1.5
      faceCamera(f.mesh, ctx.camera)
    }
    // 태양 폭풍: 앞머리가 45 AU 안에 있는 것만
    const active = world.storms.filter((s) => {
      const r = stormFrontAu(s, world.year, STORM_CLASSES[s.cls].speedKms)
      return r > 0 && r < 45
    })
    storms.forEach((mesh, i) => {
      const storm = active[i]
      if (!storm) {
        mesh.visible = false
        return
      }
      const spec = STORM_CLASSES[storm.cls]
      const r = stormFrontAu(storm, world.year, spec.speedKms)
      mesh.visible = true
      mesh.geometry = stormCap(spec.halfAngle)
      const dir = toVector(
        eclipticToScene([
          Math.cos(storm.longitude * DEG),
          Math.sin(storm.longitude * DEG),
          0,
        ]),
      )
      // 캡의 가운데(+Y)를 폭풍이 나가는 방향으로 돌림
      mesh.quaternion.setFromUnitVectors(new Vector3(0, 1, 0), dir)
      mesh.scale.setScalar(Math.max(sceneDistance(r, mode), sunRadius * 1.05))
      const material = mesh.material as ShaderMaterial
      // 가산 혼합이라 1을 넘기면 앞부분이 하얗게 빛남. 멀리 퍼질수록 옅어짐
      material.uniforms.uOpacity.value = 1.3 * clamp(1 - r / 45, 0.2, 1)
      material.uniforms.uTime.value = ctx.elapsed
    })
    // 별 폭발
    const blasts = world.blasts.slice(-blastSprites.length)
    blastSprites.forEach((slot, i) => {
      const b = blasts[i]
      if (!b) {
        slot.glow.visible = false
        slot.remnant.visible = false
        return
      }
      if (!blastSeen.has(blastKey(b))) blastSeen.set(blastKey(b), ctx.elapsed)
      // 처음 본 뒤 흐른 실제 시간과 시뮬레이션 시간
      const realAge = ctx.elapsed - blastSeen.get(blastKey(b))!
      const simAge = world.year - b.year
      const dir = raDecToScene(b.ra, b.dec)
      // 광도 곡선: 2주 동안 밝아지고 1년에 걸쳐 어두워짐 (빠른 재생에서도 몇 초는 보이게)
      const curve = Math.max(
        simAge < 0.04 ? simAge / 0.04 : Math.exp(-(simAge - 0.04) / 0.5),
        Math.exp(-realAge / 2.5),
      )
      // 겉보기 등급이 작을수록(밝을수록) 크게
      const brightness =
        b.magnitude === null ? 2.5 : clamp((-b.magnitude - 4) / 8, 0.3, 3)
      slot.glow.visible = curve > 0.01
      slot.glow.position.copy(dir).multiplyScalar(7000)
      slot.glow.scale.setScalar(400 + 900 * brightness * curve)
      ;(slot.glow.material as ShaderMaterial).uniforms.uIntensity.value =
        curve * Math.min(1.6, brightness)
      faceCamera(slot.glow, ctx.camera)
      // 가까운 초신성의 잔해 성운: 퍼져 나간 거리를 하늘에서 보이는 각 크기로
      const remnantAge = Math.max(0, simAge)
      slot.remnant.visible =
        b.kind === 'supernova' && b.distanceLy <= 600 && remnantAge < 2e4
      if (slot.remnant.visible) {
        const angle = Math.atan((remnantAge * 0.0167) / b.distanceLy)
        const size = 7000 * Math.tan(Math.min(angle, 1.2)) + 60
        slot.remnant.position.copy(dir).multiplyScalar(7000)
        slot.remnant.scale.setScalar(size)
        const mu = (slot.remnant.material as ShaderMaterial).uniforms
        mu.uOpacity.value = 0.35 * clamp(1 - remnantAge / 2e4, 0, 1)
        mu.uTime.value = ctx.elapsed * 0.2
      }
    })
    // 아주 밝은 폭발은 하늘 전체를 잠깐 밝힘
    const flash = blasts.reduce((max, b) => {
      const realAge = ctx.elapsed - (blastSeen.get(blastKey(b)) ?? -99)
      const strong =
        b.ozoneLoss > 0.05 ||
        (b.magnitude !== null && b.magnitude < -12) ||
        b.kind === 'grb'
      return strong && !ctx.reducedMotion
        ? Math.max(max, Math.exp(-realAge / 0.8))
        : max
    }, 0)
    // 별 폭발과 우주적 존재·우주 대전의 여파가 하늘을 잠깐 밝힘
    const glare = Math.max(
      flash,
      ctx.reducedMotion ? 0 : Math.max(beings.flash(), wars.flash()),
    )
    ;(sky.sky.material as ShaderMaterial).uniforms.uTint.value.setRGB(
      0.25 * glare,
      0.27 * glare,
      0.35 * glare,
    )

    // 지나가는 천체
    const flyby = activeFlyby(world)
    if (flyby) {
      const p = intruderPositionAu(world, flyby)
      const r = length(p)
      intruder.visible = r < 2500
      intruderPath.visible = intruder.visible
      if (intruder.visible) {
        const spec = INTRUDERS[flyby.kind]
        intruder.position.copy(toVector(toScene(p, mode)))
        intruderStar.visible = !spec.blackHole
        intruderGlow.visible = !spec.blackHole && flyby.kind !== 'rogueJupiter'
        intruderHole.visible = spec.blackHole
        // 종류에 따라 별·블랙홀·떠돌이 행성으로 그림
        const size =
          flyby.kind === 'rogueJupiter'
            ? bodyVisualRadius('jupiter')
            : spec.blackHole
              ? 1.6
              : 1.6 * (flyby.massSun / 1) ** 0.4
        intruderStar.scale.setScalar(size)
        ;(intruderStar.material as MeshBasicMaterial).color.set(
          flyby.kind === 'rogueJupiter' ? '#3b2f28' : spec.color,
        )
        intruderGlow.scale.setScalar(size * 6)
        ;(intruderGlow.material as ShaderMaterial).uniforms.uColor.value.set(
          spec.color,
        )
        faceCamera(intruderGlow, ctx.camera)
        intruderHole.scale.setScalar(size * 2.4)
        faceCamera(intruderHole, ctx.camera)
        ;(intruderHole.material as ShaderMaterial).uniforms.uTime.value =
          ctx.elapsed
        intruderHoleModel(spec.blackHole, size * 2.4, ctx.elapsed)
        intruderPick.scale.setScalar(Math.max(size * 1.5, 0.6))
        // 경로선: 가장 가까운 때 앞뒤로 80구간
        const { bVec, vHat } = flybyGeometry(
          flyby.closestAu + flyby.shiftAu,
          flyby.inclination,
          flyby.longitude,
        )
        const span =
          Math.max(flyby.closestAu * 6, 120) /
          (flyby.speedKms * KMS_TO_AU_PER_YEAR)
        const pts: Vector3[] = []
        for (let k = 0; k <= 80; k++) {
          const t = -span + (2 * span * k) / 80
          pts.push(
            toVector(
              toScene(intruderPosition(bVec, vHat, flyby.speedKms, t), mode),
            ),
          )
        }
        setLine(intruderPath, pts)
      }
    } else {
      intruder.visible = false
      intruderPath.visible = false
    }
  }

  // 유성을 고침
  function updateMeteors(world: WorldState, ctx: FrameContext) {
    const earth = positions.get('earth')
    const shower = earth ? currentShower(world) : null
    const posAttr = meteorGeometry.attributes.position as BufferAttribute
    const colAttr = meteorGeometry.attributes.color as BufferAttribute
    // 지구 가까이에서 볼 때만 유성을 그림
    const near = earth ? ctx.camera.position.distanceTo(earth) < 30 : false
    if (shower && earth && near && !ctx.reducedMotion) {
      // 시간당 유성 수(ZHR)가 클수록 자주 (로그 눈금, 초당 30개까지)
      meteorBudget += ctx.dt * Math.min(30, 2 + Math.log10(shower.zhr + 1) * 6)
      const radiant = raDecToScene(
        shower.shower.radiant.ra,
        shower.shower.radiant.dec,
      )
      const radius = bodyVisualRadius('earth')
      for (const m of meteors) {
        if (meteorBudget < 1) break
        if (m.alive > 0) continue
        meteorBudget -= 1
        // 복사점 쪽 반구의 대기 윗면에서 시작해 반대 방향으로 그어짐
        const u = new Vector3(
          meteorRandom() - 0.5,
          meteorRandom() - 0.5,
          meteorRandom() - 0.5,
        ).normalize()
        if (u.dot(radiant) < 0) u.negate()
        m.start.copy(u).multiplyScalar(radius * 1.04)
        // 복사점 반대 방향에서 표면에 수직인 성분을 빼 표면을 스치는 방향으로
        const tangent = radiant
          .clone()
          .negate()
          .sub(u.clone().multiplyScalar(-radiant.dot(u)))
          .normalize()
        m.dir
          .copy(tangent)
          .multiplyScalar(radius * (0.18 + meteorRandom() * 0.2))
        m.alive = m.life = 0.4 + meteorRandom() * 0.5
      }
    }
    // 유성마다 머리와 꼬리 점을 고침. 꺼진 유성은 색을 검게 (가산 혼합이라 안 보임)
    meteors.forEach((m, i) => {
      if (m.alive <= 0 || !earth) {
        colAttr.setXYZ(i * 2, 0, 0, 0)
        colAttr.setXYZ(i * 2 + 1, 0, 0, 0)
        return
      }
      m.alive -= ctx.dt
      const t = 1 - m.alive / m.life
      const head = m.start
        .clone()
        .add(m.dir.clone().multiplyScalar(t))
        .add(earth)
      const tail = m.start
        .clone()
        .add(m.dir.clone().multiplyScalar(Math.max(0, t - 0.45)))
        .add(earth)
      posAttr.setXYZ(i * 2, head.x, head.y, head.z)
      posAttr.setXYZ(i * 2 + 1, tail.x, tail.y, tail.z)
      // 가운데에서 가장 밝게
      const glow = Math.sin(Math.PI * t)
      colAttr.setXYZ(i * 2, 1.4 * glow, 1.3 * glow, 1.1 * glow)
      colAttr.setXYZ(i * 2 + 1, 0, 0, 0)
    })
    posAttr.needsUpdate = true
    colAttr.needsUpdate = true
    // 모혜성 먼지 띠: 지금 유성우의 것만 보임
    for (const points of streams.values()) points.visible = false
    const streamId = shower?.shower.id
    if (streamId && ctx.options.meteorStreams) {
      const points = streamFor(streamId)
      if (points) {
        points.visible = true
        if (points.userData.mode !== mode) {
          const attr = points.geometry.attributes.position as BufferAttribute
          ;(points.userData.raw as Vec3[]).forEach((p, k) => {
            const s = toScene(p, mode)
            attr.setXYZ(k, s[0], s[1], s[2])
          })
          attr.needsUpdate = true
          points.userData.mode = mode
        }
        ;(points.material as ShaderMaterial).uniforms.uPixelRatio.value =
          ctx.pixelRatio
      }
    }
  }

  // 거대 구조물을 고침 (지은 것만 보임)
  function updateStructures(world: WorldState, ctx: FrameContext) {
    // 다이슨 군집: 지은 만큼의 점만 그림 (setDrawRange)
    const capture = dysonCapture(world)
    const swarmCount = Math.round(SWARM * clamp(capture.swarm / 0.01, 0, 1))
    swarm.visible = swarmCount > 0 && !world.sunBlackHole
    if (swarm.visible) {
      const attr = swarmGeometry.attributes.position as BufferAttribute
      const t = ctx.elapsed * 0.05
      swarmData.forEach((d, k) => {
        const r = sceneDistance(d.r, mode)
        const a = d.phase + t * (1 + d.plane * 0.07)
        const tilt = (d.plane / 7) * Math.PI
        const x = Math.cos(a) * r
        const z = Math.sin(a) * r
        attr.setXYZ(k, x, z * Math.sin(tilt), z * Math.cos(tilt))
      })
      attr.needsUpdate = true
      swarmGeometry.setDrawRange(0, swarmCount)
      ;(swarm.material as ShaderMaterial).uniforms.uPixelRatio.value =
        ctx.pixelRatio
    }
    // 다이슨 구
    sphereShell.visible = capture.sphere > 0
    if (sphereShell.visible) {
      sphereShell.scale.setScalar(sceneDistance(2, mode))
      ;(sphereLines.material as LineBasicMaterial).opacity =
        0.12 + 0.3 * capture.sphere
      ;(spherePanels.material as MeshBasicMaterial).opacity =
        0.03 + 0.12 * capture.sphere
      sphereShell.rotation.y = ctx.elapsed * 0.01
    }
    // 링월드
    ringworld.visible = hasProject(world, 'ringworld')
    if (ringworld.visible) {
      const r = sceneDistance(1.2, mode)
      ringBand.scale.set(r, 6, r)
      shadowSquares.scale.set(r, 6, r)
      ringworld.rotation.y = ctx.elapsed * 0.02
      shadowSquares.rotation.y = -ctx.elapsed * 0.05
    }
    // 항성 엔진
    engineMirror.visible =
      hasProject(world, 'stellar-engine') && !world.sunBlackHole
    if (engineMirror.visible) engineMirror.scale.setScalar(sunRadius * 2.6)
    const earth = positions.get('earth')
    const mars = positions.get('mars')
    // 그 천체에서 태양 쪽으로 d만큼 떨어진 자리 (L1 근처)
    const toSun = (p: Vector3, d: number) =>
      p.clone().sub(p.clone().normalize().multiplyScalar(d))
    sunshade.visible = Boolean(earth) && hasProject(world, 'sunshade')
    if (sunshade.visible && earth) {
      sunshade.position.copy(toSun(earth, 0.62))
      sunshade.lookAt(0, 0, 0)
    }
    sentinel.visible = Boolean(earth) && hasProject(world, 'sentinel')
    if (sentinel.visible && earth) sentinel.position.copy(toSun(earth, 0.82))
    defenseNet.visible = Boolean(earth) && hasProject(world, 'defense-net')
    if (defenseNet.visible && earth) {
      defenseNet.position.copy(earth)
      defenseNet.scale.setScalar(bodyVisualRadius('earth') * 1.7)
      defenseNet.rotation.y = ctx.elapsed * 0.3
    }
    marsShield.visible = Boolean(mars) && hasProject(world, 'mars-shield')
    marsShieldGlow.visible = marsShield.visible
    if (marsShield.visible && mars) {
      marsShield.position.copy(toSun(mars, 0.7))
      marsShield.lookAt(0, 0, 0)
      marsShieldGlow.position.copy(marsShield.position)
      faceCamera(marsShieldGlow, ctx.camera)
    }
    oneill.visible = Boolean(earth) && hasProject(world, 'oneill')
    // 지구 공전 궤도에서 60° 뒤 (L5)
    if (oneill.visible && earth) {
      const angle = -60 * DEG
      const p = earth.clone().applyAxisAngle(new Vector3(0, 1, 0), angle)
      oneill.position.copy(p)
      oneill.rotation.y = ctx.elapsed * 0.4
    }
    // 우주 엘리베이터는 지구의 자전 묶음에 넣어 함께 돎
    const earthVisual = visuals.get('earth')
    if (earthVisual) {
      const has = hasProject(world, 'space-elevator') && Boolean(earth)
      if (has && !elevator.parent) earthVisual.spin.add(elevator)
      elevator.visible = has
    }
    // 궤도 견인기는 지구 둘레를 돎
    const tugAge = yearsSinceComplete(world, 'orbit-engine')
    tug.visible = tugAge !== null && Boolean(earth)
    if (tug.visible && earth) {
      const t = ctx.elapsed * 0.25
      tug.position
        .set(Math.cos(t) * 1.6, Math.sin(t * 0.5) * 0.3, Math.sin(t) * 0.7)
        .add(earth)
    }
  }

  // ── 엔진이 부르는 인터페이스 ──
  const sceneApi: ScaleScene = {
    id: 'solar',
    scene,
    near: 0.005,
    far: 30_000,
    // 전체 보기: 실제 거리 보기면 훨씬 멀리서
    overview: () => ({
      target: new Vector3(0, 0, 0),
      distance: mode === 'linear' ? 520 : 95,
      elevation: 0.62,
    }),
    // 대상의 위치와 화면 반지름 (태양, 지나가는 천체, 우주적 존재, 우주 대전, 천체)
    target(id: string): Target | null {
      if (id === 'sun')
        return { position: new Vector3(0, 0, 0), radius: sunRadius }
      if (id === 'intruder')
        return intruder.visible
          ? { position: intruder.position.clone(), radius: 1.6 }
          : null
      if (id.startsWith('being:')) return beings.target(id)
      if (id.startsWith('war:')) return wars.target(id)
      const pos = positions.get(id as BodyId)
      const visual = visuals.get(id as BodyId)
      if (!pos || !visual) return null
      return { position: pos.clone(), radius: visual.radius }
    },
    // 이름표 자리
    labelAnchor(id: string, camera: PerspectiveCamera) {
      const target = sceneApi.target(id)
      if (!target) return null
      const body = BODIES[id as BodyId]
      // 위성 이름은 모행성 가까이 갔을 때만
      if (body?.parent) {
        const parent = positions.get(body.parent)
        if (
          !parent ||
          camera.position.distanceTo(parent) >
            bodyVisualRadius(body.parent) * 26
        )
          return null
      }
      return target
    },
    // 광선에 닿은 고르기용 구 가운데 가장 가까운(먼저 나오는) 보이는 것
    pick(raycaster: Raycaster) {
      const hits = raycaster.intersectObjects(
        [...pickables, intruderPick, ...beings.pickables, ...wars.pickables],
        false,
      )
      for (const hit of hits) {
        const id = hit.object.userData.id as string | undefined
        if (id && hit.object.parent?.visible !== false) return id
      }
      return null
    },
    // 한 프레임
    update(ctx: FrameContext) {
      const world = ctx.world
      // 이전 세계의 충돌·폭발 기록이 새 세계의 같은 id를 가리지 않도록 비움
      if (world.nextId < lastNextId || world.year < lastWorldYear) {
        seenHits.clear()
        blastSeen.clear()
        for (const f of flashes) {
          scene.remove(f.mesh)
          disposeObject(f.mesh)
        }
        flashes.length = 0
      }
      lastNextId = world.nextId
      lastWorldYear = world.year
      mode = ctx.options.distanceMode
      // 태양: 진화 단계에 따라 크기·색이 달라짐
      const sun = sunState(world)
      sunRadius = sun.blackHole ? 0.6 : sunVisualRadius(sun.radius, mode)
      const [r, g, b] = blackbodyColor(sun.temperature)
      const sunColor = new Color(r, g, b)
      sunMesh.visible = !sun.blackHole
      corona.visible = !sun.blackHole
      sunHole.visible = sun.blackHole
      sunMesh.scale.setScalar(sunRadius)
      // 자전 (적도 약 25일, 표면 지도가 함께 돎)
      sunMesh.quaternion.copy(
        axesQuaternion(bodyAxes('sun', yearToJd(world.orbitYear)), quat),
      )
      // 흑체 색은 거의 흰색이라 화면에서는 따뜻하게 (뜨거운 백색 왜성은 그대로)
      const warmth = clamp((9000 - sun.temperature) / 4000, 0, 1) * 0.55
      sunMaterial.uniforms.uColor.value
        .setRGB(r, g, b)
        .lerp(new Color(1, 0.62, 0.22), warmth)
        .multiplyScalar(1.05)
      sunMaterial.uniforms.uTime.value = ctx.reducedMotion ? 0 : ctx.elapsed
      sunMaterial.uniforms.uGiant.value = clamp(
        Math.log10(sun.radius) / 2,
        0,
        1,
      )
      // 홍염: 백색 왜성·행성상 성운 단계에는 없음. 가까이서 보면 구의 윤곽이 판의 원보다
      // 커 보이므로(원근) 윤곽 반지름에 맞춰 판을 키움
      prominence.visible =
        !sun.blackHole &&
        sun.stage !== 'whiteDwarf' &&
        sun.stage !== 'planetaryNebula'
      if (prominence.visible) {
        const dist = ctx.camera.position.distanceTo(sunGroup.position)
        const limb =
          sunRadius / Math.sqrt(Math.max(0.05, 1 - (sunRadius / dist) ** 2))
        prominence.scale.setScalar((limb * 2) / PROMINENCE_DISK)
        const pu = (prominence.material as ShaderMaterial).uniforms
        pu.uColor.value.copy(sunMaterial.uniforms.uColor.value)
        pu.uTime.value = ctx.reducedMotion ? 0 : ctx.elapsed
        pu.uIntensity.value = sun.stage === 'main' ? 1 : 0.7
        faceCamera(prominence, ctx.camera)
      }
      // 코로나: 광도에 따라 밝기 (로그 눈금)
      const lum = Math.max(sun.luminosity, 1e-6)
      corona.scale.setScalar(
        sunRadius * (sun.stage === 'whiteDwarf' ? 14 : 4.6),
      )
      ;(corona.material as ShaderMaterial).uniforms.uColor.value.copy(sunColor)
      ;(corona.material as ShaderMaterial).uniforms.uIntensity.value = clamp(
        0.55 + 0.18 * Math.log10(lum),
        0.25,
        1.2,
      )
      ;(corona.material as ShaderMaterial).uniforms.uTime.value = ctx.elapsed
      faceCamera(corona, ctx.camera)
      sunHole.scale.setScalar(2.4)
      faceCamera(sunHole, ctx.camera)
      ;(sunHole.material as ShaderMaterial).uniforms.uTime.value = ctx.elapsed
      sunHoleModel(sun.blackHole, 2.4, ctx.elapsed)
      sunPick.scale.setScalar(Math.max(sunRadius, 0.8))
      // 행성상 성운: 3백만 년에 걸쳐 퍼지며 옅어짐
      nebula.visible =
        sun.stage === 'planetaryNebula' ||
        (sun.stage === 'whiteDwarf' && sun.ageGyr < 12.368)
      if (nebula.visible) {
        const t = clamp((sun.ageGyr - 12.365) / 0.003, 0, 1)
        nebula.scale.setScalar(120 + 2400 * t)
        const nu = (nebula.material as ShaderMaterial).uniforms
        nu.uOpacity.value = 0.4 * (1 - t)
        nu.uTime.value = ctx.elapsed * 0.1
      }

      // 위치: 행성 먼저, 그 위치를 쓰는 위성은 다음에
      positions.clear()
      for (const id of BODY_IDS) {
        if (id === 'sun' || BODIES[id].parent) continue
        const p = scenePosition(world, id)
        if (p) positions.set(id, p)
      }
      for (const id of BODY_IDS) {
        if (!BODIES[id].parent) continue
        const p = scenePosition(world, id)
        if (p) positions.set(id, p)
      }
      for (const visual of visuals.values())
        updateBody(visual, world, ctx, sunColor)

      updateOrbits(world, ctx.selected, ctx.options.orbits, ctx.elapsed)

      // 띠: 질량을 잃은 태양 둘레에서는 행성처럼 띠의 공전도 느려짐 (공전 시계)
      const days = ((orbitClockYear(world.orbitYear) - 2000) % 1000) * 365.25
      for (const belt of [asteroidBelt, kuiperBelt]) {
        const u = (belt.material as ShaderMaterial).uniforms
        u.uDays.value = days
        u.uLinear.value = mode === 'linear' ? 1 : 0
        u.uExpand.value = 1 / sun.mass
        u.uPixelRatio.value = ctx.pixelRatio
        u.uSize.value = mode === 'linear' ? 4 : 1
      }

      // 거주 가능 영역: 범위가 바뀌었을 때만 고리를 새로 만듦
      hz.visible = ctx.options.habitableZone && !sun.blackHole
      if (hz.visible) {
        const zone = habitableZoneNow(world)
        const inner = sceneDistance(zone.inner, mode)
        const outer = sceneDistance(zone.outer, mode)
        const key = `${inner.toPrecision(3)}|${outer.toPrecision(3)}`
        if (key !== hzKey) {
          hzKey = key
          hz.geometry.dispose()
          hz.geometry = new RingGeometry(inner, outer, 160, 1).rotateX(
            -Math.PI / 2,
          )
        }
      }

      // 선택 표시
      const target = ctx.selected ? sceneApi.target(ctx.selected) : null
      // 우주적 존재는 스스로 선과 빛으로 그려지므로 측지선 표시를 겹치지 않음
      shell.visible = Boolean(target) && !ctx.selected?.startsWith('being:')
      if (target) {
        shell.position.copy(target.position)
        shell.scale.setScalar(
          target.radius * (ctx.selected === 'sun' ? 1.3 : 1.7),
        )
        if (!ctx.reducedMotion) shell.rotation.y = ctx.elapsed * 0.08
      }

      // 재해, 유성, 구조물, 그리고 세 층
      updateHazards(world, ctx)
      updateMeteors(world, ctx)
      updateStructures(world, ctx)
      beings.update(ctx, {
        positions,
        sunRadius,
        mode,
        sunShining: !sun.blackHole,
      })
      wars.update(ctx, { positions, sunRadius, mode })
      civFleet.update(ctx, { positions, sunRadius, mode })
      // 핼리 혜성 꼬리 (태양 가까이에서만, 태양 반대쪽으로)
      const halley = visuals.get('halley')
      const halleyAu = bodyPositionAu(world, 'halley')
      if (halley && halleyAu) {
        const r = length(halleyAu)
        let tail = halley.group.userData.tail as Mesh | undefined
        if (!tail) {
          tail = makeGlow('#bfe3ff', 1, 0.8)
          halley.group.add(tail)
          halley.group.userData.tail = tail
        }
        tail.visible = r < 5
        if (tail.visible) {
          const away = halley.group.position.clone().normalize()
          tail.position.copy(away.multiplyScalar(0.6))
          tail.scale.setScalar(clamp(2.4 / r, 0.3, 4))
          faceCamera(tail, ctx.camera)
        }
      }
      ;(sky.stars.material as ShaderMaterial).uniforms.uPixelRatio.value =
        ctx.pixelRatio
      tmp.set(0, 0, 0)
    },
    // 정리: 층과 장면의 GPU 자원을 풉니다
    dispose() {
      beings.dispose()
      wars.dispose()
      civFleet.dispose()
      disposeObject(scene)
      for (const cap of stormCaps.values()) cap.dispose()
    },
  }
  return sceneApi
}
