/**
 * 소개 화면의 불러오기 진행률을 계산하는 순수 함수입니다.
 * 화면과 떼어 두면 "이 상태면 몇 %인가"를 단위 테스트로 바로 확인할 수 있습니다.
 */
import type { SceneLoad } from '../viewport/sceneLoad'

/**
 * 불러오기 진행률 (0~1).
 * 첫 화면·글꼴 0.1, WebGL을 열면 0.25, 텍스처를 받는 동안 0.25~0.9,
 * 첫 장면을 그리고 시작한 텍스처를 다 받으면 1. WebGL을 쓸 수 없으면 기다리지 않고 1
 */
export function loadProgress(load: SceneLoad, fontsReady: boolean): number {
  // 3D를 쓸 수 없으면 기다릴 것이 없으므로 바로 끝
  if (load.status === 'error') return 1
  // 글꼴을 받았으면 0.1, 아직이면 0.04에서 시작
  let progress = fontsReady ? 0.1 : 0.04
  // Math.max로 "지금 값과 새 값 중 큰 쪽"을 골라 진행률이 뒤로 가지 않게 합니다
  if (load.context) progress = Math.max(progress, 0.25)
  // 텍스처를 받는 동안: 받은 비율만큼 0.25에서 0.9까지
  if (load.total > 0)
    progress = Math.max(progress, 0.25 + (0.65 * load.loaded) / load.total)
  // 첫 장면을 그렸으면: 시작한 텍스처를 다 받았을 때 1, 남았으면 0.9 이상
  if (load.status === 'ready')
    progress = load.loaded >= load.total ? 1 : Math.max(progress, 0.9)
  // 1을 넘지 않게
  return Math.min(1, progress)
}

/** 진행률에 맞는 준비 문구 번호 (0 ~ count − 1) */
export const stageIndex = (progress: number, count: number) =>
  Math.min(count - 1, Math.floor(progress * count))
