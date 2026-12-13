/**
 * 3D 엔진입니다. three.js의 렌더러·카메라·조작(OrbitControls)을 갖고, 규모마다 장면을 만들어 매 프레임 그립니다.
 *
 * - DOM과 Solid 상태를 직접 읽지 않습니다. 필요한 것은 모두 setState로 받고, 알릴 것은 콜백으로 내보냅니다.
 *   그래서 워커(OffscreenCanvas)와 메인 스레드 어디서든 같은 코드가 돕니다.
 * - 한 프레임(render): 장면 고르기 → 장면 갱신 → 카메라를 대상 쪽으로 부드럽게 옮기기 → 그리기 → 이름표 위치 알리기
 */
import {
  PerspectiveCamera,
  Raycaster,
  Spherical,
  Vector2,
  Vector3,
  WebGLRenderer,
} from 'three'
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js'
import type { ScaleId } from '../../model/view'
import type { CollisionInfo } from '../../model/local/collisionInfo'
import type {
  FrameContext,
  LabelPosition,
  RenderState,
  ScaleScene,
  SceneEnv,
} from './types'
import { createSolarScene } from './solar/SolarScene'
import { createStarsScene } from './stars/StarsScene'
import { createGalaxyScene } from './galaxy/GalaxyScene'
import { createLocalScene } from './local/LocalScene'
import { createCosmicScene } from './cosmic/CosmicScene'
import { onTextureProgress } from './common'

// 규모 → 장면을 만드는 함수. 그 규모를 처음 볼 때 만듭니다
const FACTORIES: Record<ScaleId, (env: SceneEnv) => ScaleScene> = {
  solar: createSolarScene,
  stars: createStarsScene,
  galaxy: createGalaxyScene,
  local: createLocalScene,
  cosmic: createCosmicScene,
}

export interface EngineOptions {
  /** 그릴 캔버스: 워커에서는 메인 스레드가 넘겨준 OffscreenCanvas */
  canvas: HTMLCanvasElement | OffscreenCanvas
  /** OrbitControls가 듣는 요소: 메인 스레드면 실제 캔버스, 워커면 입력을 넘겨받는 대리 요소 */
  input: HTMLElement
  /** 캔버스 크기 (CSS 픽셀) */
  width: number
  height: number
  pixelRatio: number
  smallTextures: boolean
  /** 프레임마다 보이는 이름표의 위치 */
  onLabels: (labels: LabelPosition[]) => void
  onCollision: (info: CollisionInfo) => void
  /** 첫 장면을 처음 그렸을 때 */
  onReady: () => void
  /** 텍스처를 받은 수와 받기 시작한 수 (소개 화면의 불러오기 표시) */
  onProgress?: (loaded: number, total: number) => void
  /** WebGL을 쓸 수 없거나 그리다가 멈췄을 때 */
  onError: (error: unknown) => void
}

/** 셰이더를 미리 컴파일하며 기다리는 최대 시간 (지나면 첫 그리기 때 마저 컴파일) */
const COMPILE_WAIT_MS = 4000

// 다음 프레임 예약: 워커에서도 requestAnimationFrame이 있으면 쓰고, 없으면 약 60fps(16ms)로
const nextFrame = (callback: (now: number) => void): number =>
  typeof requestAnimationFrame === 'function'
    ? requestAnimationFrame(callback)
    : (setTimeout(() => callback(performance.now()), 16) as unknown as number)
const cancelFrame = (id: number) =>
  typeof cancelAnimationFrame === 'function'
    ? cancelAnimationFrame(id)
    : clearTimeout(id)

/**
 * three.js 렌더러·카메라·조작과 규모별 장면.
 * DOM과 Solid 상태를 직접 읽지 않으므로 워커(OffscreenCanvas)와 메인 스레드 어디서든 돕니다.
 */
export class Engine {
  // 렌더러(GPU에 그리는 것), 카메라, 끌어서 돌리는 조작
  private renderer: WebGLRenderer
  private camera: PerspectiveCamera
  private controls: OrbitControls
  // 만들어 둔 장면 (규모 → 장면)
  private scenes = new Map<ScaleId, ScaleScene>()
  // 지금 그리는 장면과 마지막으로 받은 화면 상태
  private current: ScaleScene | null = null
  private state: RenderState | null = null
  private width: number
  private height: number
  // 프레임 예약 번호, 지난 프레임 시각, 흐른 시간
  private frame = 0
  private last = performance.now()
  private elapsed = 0
  // 지난 프레임의 따라가는 대상과 소개 화면 여부 (바뀌었는지 보려고)
  private lastFocus: string | null | undefined = undefined
  private lastIntro = true
  /** 전체 보기 거리 (압축↔실제 거리 보기를 바꾸면 달라짐) */
  private lastOverviewDistance = 0
  /** 대상을 바꾼 뒤 다가가는 목표 거리 (사용자가 직접 확대하면 취소) */
  private flyDistance: number | null = null
  /** 셰이더 컴파일을 마친 장면 */
  private compiled = new Set<ScaleId>()
  /** 장면별 컴파일을 시작한 시각 (오래 걸리면 기다리지 않고 그림) */
  private compileStarted = new Map<ScaleId, number>()
  private ready = false
  private disposed = false
  /** 탭이 숨어 렌더 루프를 멈췄는지 */
  private paused = false
  /** 대상을 오른쪽으로 옮겨 보이는 비율 (지금 값, 목표로 부드럽게 다가감) */
  private shift = 0
  /** 카메라에 마지막으로 적용한 화면 옮김 (바뀔 때만 다시 계산) */
  private appliedShift = ''

  // 매개변수 앞에 private을 붙이면 같은 이름의 속성으로 저장됩니다 (this.options)
  constructor(private options: EngineOptions) {
    this.width = options.width
    this.height = options.height
    // 렌더러를 만듦 (WebGL을 열지 못하면 여기서 예외가 납니다)
    this.renderer = new WebGLRenderer({
      canvas: options.canvas,
      antialias: true,
      powerPreference: 'high-performance',
    })
    // 셰이더 오류 검사(getProgramInfoLog 등)는 GPU 작업이 끝날 때까지 기다리는 동기 호출이라 개발 때만 켭니다
    this.renderer.debug.checkShaderErrors = import.meta.env.DEV
    // three.js는 첫 텍스처를 올릴 때 비등방성 필터 확장을 처음 묻는데, 그 동기 호출이
    // 셰이더 컴파일이 다 끝날 때까지 스레드를 붙잡으므로 GPU가 한가한 지금 미리 물어 둡니다
    this.renderer.capabilities.getMaxAnisotropy()
    // 텍스처 진행을 듣기 시작
    onTextureProgress(options.onProgress ?? null)
    // 원근 카메라 (시야각 45도, 가까운·먼 한계는 장면마다 다시 정함)
    this.camera = new PerspectiveCamera(45, 1, 0.01, 20_000)
    // 끌어서 돌리고 휠로 확대하는 조작. 옆으로 미는 것(pan)은 끕니다
    this.controls = new OrbitControls(this.camera, options.input)
    this.controls.enablePan = false
    this.controls.rotateSpeed = 0.5
    this.controls.zoomSpeed = 0.8
    this.controls.autoRotateSpeed = 0.25
    // 사용자가 직접 조작하기 시작하면 자동으로 다가가던 것을 멈춤
    this.controls.addEventListener('start', () => {
      this.flyDistance = null
    })
    // 첫 프레임 전에는 천체 위치가 없으므로 전체 모습에서 시작
    this.camera.position.set(0, 40, 80)
    this.resize(options.width, options.height, options.pixelRatio)
    // 렌더 루프 시작
    this.frame = nextFrame(this.loop)
  }

  /** 메인 스레드의 화면 상태 (바뀔 때마다 받음). 여기서는 기억만 하고, 다음 프레임에 씁니다 */
  setState(state: RenderState) {
    this.state = state
  }

  /**
   * 탭이 숨으면 그리기를 멈추고 다시 보이면 이어 그립니다.
   * (워커에 requestAnimationFrame이 없어 setTimeout으로 도는 브라우저는 숨은 탭에서도 계속 그리므로)
   */
  setVisible(visible: boolean) {
    if (this.disposed || visible === !this.paused) return
    this.paused = !visible
    if (this.paused) cancelFrame(this.frame)
    else {
      // 멈춘 동안의 시간을 한 프레임에 몰아 진행하지 않도록 기준 시각을 지금으로
      this.last = performance.now()
      this.frame = nextFrame(this.loop)
    }
  }

  // 캔버스 크기가 바뀜
  resize(width: number, height: number, pixelRatio: number) {
    if (!width || !height) return
    this.width = width
    this.height = height
    this.renderer.setPixelRatio(pixelRatio)
    // 캔버스의 CSS 크기는 메인 스레드가 정하므로 그리기 버퍼만 바꿈 (셋째 인자 false)
    this.renderer.setSize(width, height, false)
    // 가로세로 비율이 바뀌었으니 투영 행렬을 다시 계산
    this.camera.aspect = width / height
    this.camera.updateProjectionMatrix()
  }

  // 그 규모의 장면 (없으면 만듦)
  private sceneFor(id: ScaleId): ScaleScene {
    let scene = this.scenes.get(id)
    if (!scene) {
      scene = FACTORIES[id]({ smallTextures: this.options.smallTextures })
      this.scenes.set(id, scene)
      this.compileStarted.set(id, performance.now())
      // 셰이더를 병렬로 미리 컴파일해 첫 렌더링 때 멈추지 않게 함. 실패해도 그릴 때 다시 컴파일하므로 오류는 넘깁니다
      this.renderer
        .compileAsync(scene.scene, this.camera)
        .catch(() => {})
        .finally(() => this.compiled.add(id))
    }
    return scene
  }

  /** 소개 화면의 글이 왼쪽을 차지할 때 대상이 오른쪽에 보이도록 투영을 옮김 */
  private applyShift(goal: number, k: number) {
    this.shift += (goal - this.shift) * k
    if (Math.abs(goal - this.shift) < 1e-4) this.shift = goal
    // 값이 바뀌었을 때만 카메라를 고침 (매 프레임 투영 행렬을 다시 계산하지 않게)
    const key = `${this.shift.toFixed(4)}|${this.width}|${this.height}`
    if (key === this.appliedShift) return
    this.appliedShift = key
    if (this.shift === 0) this.camera.clearViewOffset()
    else
      this.camera.setViewOffset(
        this.width,
        this.height,
        -this.shift * this.width,
        0,
        this.width,
        this.height,
      )
  }

  // 장면이 정한 가까운·먼 한계를 카메라에 적용
  private applyCameraRange(scene: ScaleScene) {
    this.camera.near = scene.near
    this.camera.far = scene.far
    this.camera.updateProjectionMatrix()
  }

  /** 화면 좌표(−1~1)에 있는 천체 (없으면 null) */
  pick(x: number, y: number): string | null {
    if (!this.current) return null
    const raycaster = new Raycaster()
    raycaster.setFromCamera(new Vector2(x, y), this.camera)
    return this.current.pick(raycaster)
  }

  /** 대상 둘레로 돌리기 (라디안). 구면 좌표(거리, 위아래 각, 좌우 각)로 바꿔 각만 고칩니다 */
  rotate(dTheta: number, dPhi: number) {
    const offset = this.camera.position.clone().sub(this.controls.target)
    const s = new Spherical().setFromVector3(offset)
    s.theta += dTheta
    // 위아래 각은 양 극에 닿지 않게 제한 (극에서는 방향이 뒤집힘)
    s.phi = Math.min(Math.PI - 0.05, Math.max(0.05, s.phi + dPhi))
    this.camera.position
      .copy(this.controls.target)
      .add(new Vector3().setFromSpherical(s))
    this.controls.update()
  }

  // 확대·축소: 대상까지의 거리에 배율을 곱함 (한도 안에서)
  zoom(factor: number) {
    this.flyDistance = null
    const offset = this.camera.position.clone().sub(this.controls.target)
    const distance = Math.min(
      this.controls.maxDistance,
      Math.max(this.controls.minDistance, offset.length() * factor),
    )
    this.camera.position
      .copy(this.controls.target)
      .add(offset.setLength(distance))
    this.controls.update()
  }

  // 렌더 루프. 화살표 함수 속성으로 두어 this가 늘 엔진을 가리키게 합니다 (콜백으로 넘겨도 안전)
  private loop = (now: number) => {
    if (this.disposed || this.paused) return
    this.frame = nextFrame(this.loop)
    // 지난 프레임부터 흐른 시간 (초). 오래 멈췄다 돌아와도 0.1초까지만
    const dt = Math.min((now - this.last) / 1000, 0.1)
    this.last = now
    this.elapsed += dt
    // 그리다 예외가 나면 알리고 정리 (메인 스레드가 오류 안내를 보여 줌)
    try {
      this.render(dt)
    } catch (error) {
      this.options.onError(error)
      this.dispose()
    }
  }

  // 한 프레임
  private render(dt: number) {
    const state = this.state
    // 아직 상태를 받지 못했으면 그릴 것이 없음
    if (!state) return
    const reduced = state.reducedMotion
    const scaleId = state.scale
    // 규모가 바뀌었으면 그 장면으로 바꿈
    if (!this.current || this.current.id !== scaleId) {
      const first = !this.current
      this.current = this.sceneFor(scaleId)
      this.applyCameraRange(this.current)
      this.lastFocus = undefined
      // 새 규모는 전체 모습에서 시작 (첫 장면은 소개 화면처럼 멀리서 다가옴)
      if (!first) {
        const view = this.current.overview()
        this.controls.target.copy(view.target)
        this.camera.position
          .copy(view.target)
          .add(
            new Vector3(
              0,
              Math.sin(view.elevation),
              Math.cos(view.elevation),
            ).multiplyScalar(view.distance),
          )
      }
    }
    const scene = this.current
    const view = state.options
    const introOn = state.intro
    // 소개 화면도 둘러보기 구간이 고른 천체를 따라감. 대상이 없으면(태양계 구간) 규모 전체 모습으로 물러남
    // (1.19.0까지는 소개 화면이 지구에서 시작해 대상이 없으면 지구를 따라갔음)
    const focusId = state.focus
    // 소개 화면에서는 선택 표시와 이름표를 감춤
    const selectedId = introOn ? null : state.selection[scaleId]
    // 장면에 넘길 정보
    const ctx: FrameContext = {
      world: state.world,
      selected: selectedId,
      focus: focusId,
      // 소개 화면은 동심원 장식만 보이도록 궤도선과 유성우 먼지 띠를 감춤 (태양계 전체를 보는 구간에서 띠가 튀어 보임)
      options: introOn
        ? { ...view, orbits: false, meteorStreams: false }
        : view,
      cosmicAge: state.cosmicAge,
      camera: this.camera,
      elapsed: this.elapsed,
      dt,
      reducedMotion: reduced,
      pixelRatio: this.renderer.getPixelRatio(),
      height: this.height,
      reportCollision: this.options.onCollision,
    }
    // 장면 갱신 (천체 위치, 재해 연출 등)
    scene.update(ctx)

    // 카메라: 대상을 따라가며 부드럽게 다가감
    const target = focusId ? scene.target(focusId) : null
    const overview = scene.overview()
    // 따라가는 대상이 없을 때 거리 보기 방식이 바뀌면 새 전체 모습에 맞춰 다시 물러남
    const overviewChanged =
      !focusId && overview.distance !== this.lastOverviewDistance
    // 대상이나 소개 화면 여부가 바뀌었으면 다가갈 목표 거리를 새로 정함 (대상 반지름의 몇 배)
    if (
      focusId !== this.lastFocus ||
      introOn !== this.lastIntro ||
      overviewChanged
    ) {
      this.flyDistance = target
        ? target.radius * (introOn ? 3.4 : 5.5)
        : overview.distance
      this.lastFocus = focusId
      this.lastIntro = introOn
    }
    this.lastOverviewDistance = overview.distance
    // 카메라가 바라볼 곳
    const goal = target ? target.position : overview.target
    // 이번 프레임에 다가갈 비율. 1 − e^(−dt·3.5)는 프레임 속도와 무관하게 같은 빠르기로 다가가게 합니다. '동작 줄이기'면 바로(1)
    const k = reduced ? 1 : 1 - Math.exp(-dt * 3.5)
    // 바라보는 점을 옮기고, 카메라도 같은 만큼 옮겨 상대 위치를 유지
    const before = this.controls.target.clone()
    this.controls.target.lerp(goal, k)
    this.camera.position.add(this.controls.target.clone().sub(before))
    // 목표 거리로 다가가는 중이면 거리를 조금씩 고침
    if (this.flyDistance !== null) {
      const offset = this.camera.position.clone().sub(this.controls.target)
      // 카메라가 대상과 겹치면 방향을 정할 수 없으므로 비스듬히 위쪽에서
      if (offset.lengthSq() < 1e-12) offset.set(0.55, 0.3, 1)
      const distance = offset.length()
      const next = distance + (this.flyDistance - distance) * k
      this.camera.position
        .copy(this.controls.target)
        .add(offset.setLength(next))
      // 거의 다 왔으면 끝냄
      if (Math.abs(next - this.flyDistance) / this.flyDistance < 0.002)
        this.flyDistance = null
    }
    // 확대 한도: 대상 안으로 들어가지 않게, 너무 멀어지지 않게
    this.controls.minDistance = target
      ? target.radius * 1.35
      : overview.distance * 0.02
    this.controls.maxDistance = overview.distance * 4
    // 감속 효과(손을 떼도 조금 더 도는 것)는 '동작 줄이기'면 끔
    this.controls.enableDamping = !reduced
    // 소개 화면에서는 천천히 돌며 대상을 보여 줌
    this.controls.autoRotate = introOn
      ? !reduced
      : (view.autoRotate ?? !reduced)
    this.controls.update()
    this.applyShift(state.frameShift, k)

    // 워커의 OffscreenCanvas는 아무것도 그리지 않으면 GL 명령을 GPU로 넘기지 않아
    // 병렬 컴파일이 시작되지 않을 수 있으므로 재촉하고(flush), 너무 오래 걸리면 기다리지 않고 그림
    if (!this.compiled.has(scene.id)) {
      this.renderer.getContext().flush()
      const started = this.compileStarted.get(scene.id) ?? 0
      if (performance.now() - started > COMPILE_WAIT_MS)
        this.compiled.add(scene.id)
    }
    // 컴파일이 끝났으면 그리고, 이름표 위치를 알리고, 처음이면 준비 완료를 알림
    if (this.compiled.has(scene.id)) {
      this.renderer.render(scene.scene, this.camera)
      this.options.onLabels(
        introOn ? [] : this.labelPositions(scene, state, selectedId),
      )
      if (!this.ready) {
        this.ready = true
        this.options.onReady()
      }
    }
  }

  // 이름표를 붙일 대상마다 화면 위치를 계산
  private labelPositions(
    scene: ScaleScene,
    state: RenderState,
    selectedId: string | null,
  ): LabelPosition[] {
    const { width, height } = this
    const projected = new Vector3()
    // 장면의 길이 1이 카메라 거리 1에서 화면 몇 픽셀인지 (시야각에서 구함)
    const fovScale = height / (2 * Math.tan((this.camera.fov * Math.PI) / 360))
    const result: LabelPosition[] = []
    for (const id of state.labelIds) {
      const anchor = scene.labelAnchor(id, this.camera)
      if (!anchor) continue
      const distance = this.camera.position.distanceTo(anchor.position)
      // 화면에서 천체 반지름이 크면 이름을 천체 한가운데에 (Space Advisor처럼)
      const pixelRadius = (anchor.radius / Math.max(distance, 1e-6)) * fovScale
      const centered = id === selectedId && pixelRadius > 46
      // 3D 위치를 화면 좌표(−1~1)로 투영. 카메라 뒤쪽이거나 그리는 범위 밖이면 건너뜀
      projected.copy(anchor.position).project(this.camera)
      if (projected.z > 1 || projected.z < -1) continue
      // −1~1을 픽셀로. 이름표는 천체 아래에 두고(반지름 + 12px), 가운데 표시면 그대로
      const x = (projected.x * 0.5 + 0.5) * width
      const y =
        (-projected.y * 0.5 + 0.5) * height +
        (centered ? 0 : Math.max(pixelRadius, 3) + 12)
      // 화면 밖이면 건너뜀
      if (x < -60 || x > width + 60 || y < -20 || y > height + 20) continue
      result.push({ id, x, y, centered })
    }
    return result
  }

  // 정리: 루프를 멈추고 장면과 렌더러의 GPU 자원을 풉니다
  dispose() {
    if (this.disposed) return
    this.disposed = true
    cancelFrame(this.frame)
    onTextureProgress(null)
    this.controls.dispose()
    for (const scene of this.scenes.values()) scene.dispose()
    this.renderer.dispose()
  }
}
