/**
 * 3D 엔진과 장면이 주고받는 타입입니다.
 * 엔진(Engine.ts)은 규모마다 하나씩 장면(ScaleScene)을 만들고, 매 프레임 FrameContext를 넘겨 그리게 합니다.
 */
import type { PerspectiveCamera, Raycaster, Scene, Vector3 } from 'three'
import type { ScaleId, Selection, ViewOptions } from '../../model/view'
import type { CollisionInfo } from '../../model/local/collisionInfo'
import type { WorldState } from '../../model/world/types'

// 장면이 한 프레임을 그릴 때 받는 정보
export interface FrameContext {
  // 시뮬레이션 상태, 고른 대상, 카메라가 따라가는 대상, 보기 설정
  world: WorldState
  selected: string | null
  focus: string | null
  options: ViewOptions
  /** 우주 거대 구조를 볼 우주 나이 (십억 년, null이면 시뮬레이션 날짜를 따름) */
  cosmicAge: number | null
  camera: PerspectiveCamera
  /** 실제로 흐른 시간 (초). 시뮬레이션 시간과 무관한 반짝임·회전 같은 연출에 씁니다 */
  elapsed: number
  // 지난 프레임부터 흐른 시간 (초)
  dt: number
  reducedMotion: boolean
  pixelRatio: number
  /** 캔버스 높이 (CSS 픽셀): 거리에 따라 점 크기를 정할 때 */
  height: number
  /** 국부 은하군 장면이 계산한 두 은하의 상태를 정보 카드로 알림 */
  reportCollision: (info: CollisionInfo) => void
}

/** 장면을 만들 때 넘기는 환경 (워커에는 window가 없으므로 메인 스레드가 알려 줌) */
export interface SceneEnv {
  /** 화면이 좁거나 메모리가 적은 기기: 작은 텍스처 */
  smallTextures: boolean
}

// 카메라가 다가갈 대상의 위치와 크기
export interface Target {
  position: Vector3
  /** 화면 반지름 (카메라 거리·이름표 위치 계산용) */
  radius: number
}

// 규모 전체를 볼 때의 카메라 자리
export interface Overview {
  target: Vector3
  distance: number
  /** 위에서 내려다보는 각 (라디안) */
  elevation: number
}

/** 규모마다 하나씩 만드는 3D 장면. 엔진은 이 인터페이스만 알고, 안에서 무엇을 그리는지는 모릅니다 */
export interface ScaleScene {
  id: ScaleId
  scene: Scene
  // 카메라가 그리는 가장 가까운·먼 거리 (규모마다 크기가 달라 따로 정함)
  near: number
  far: number
  // 전체 보기 자리
  overview(): Overview
  // 그 대상의 위치 (없으면 null)
  target(id: string): Target | null
  /** 이름표를 그릴 위치 (안 보여야 하면 null) */
  labelAnchor(id: string, camera: PerspectiveCamera): Target | null
  // 화면에서 누른 자리에 있는 대상 (raycaster: 카메라에서 그 자리로 쏜 광선)
  pick(raycaster: Raycaster): string | null
  // 한 프레임 갱신
  update(ctx: FrameContext): void
  // GPU 자원 정리
  dispose(): void
}

/** 메인 스레드가 3D 엔진에 넘기는 화면 상태 (바뀔 때마다) */
export interface RenderState {
  /** 시뮬레이션 상태 (사건 기록은 빼고 넘김) */
  world: WorldState
  scale: ScaleId
  selection: Selection
  focus: string | null
  options: ViewOptions
  intro: boolean
  /** 대상을 화면 오른쪽으로 옮겨 보이는 비율 (화면 너비 기준, 0이면 가운데). 소개 화면의 글이 왼쪽을 차지할 때 */
  frameShift: number
  cosmicAge: number | null
  reducedMotion: boolean
  /** 이름표를 붙일 대상 (이름 보기를 끄면 빈 목록) */
  labelIds: string[]
}

/** 화면에 보이는 이름표의 위치 (캔버스 왼쪽 위 기준 CSS 픽셀) */
export interface LabelPosition {
  id: string
  x: number
  y: number
  /** 천체가 크게 보이면 이름을 한가운데에 */
  centered: boolean
}
