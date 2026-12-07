/**
 * 사건 기록과 이정표를 상태에 더하는 작은 함수입니다. 원래 상태는 고치지 않고 새 상태를 돌려줍니다.
 */
import type { Text } from '@/shared/i18n'
import type { Tone, WorldState } from './types'

/** 사건 기록에 남기는 최대 줄 수 */
export const MAX_EVENTS = 80

/** 사건 기록에 한 줄 더함 */
export function log(
  state: WorldState,
  text: Text,
  tone: Tone = 'info',
): WorldState {
  // 새 사건 (번호는 상태의 nextId)
  const event = { id: state.nextId, year: state.year, text, tone }
  // { ...state, 바꿀 것 }: 나머지는 그대로 복사하고 일부만 바꾼 새 객체
  return {
    ...state,
    // 새 사건을 맨 앞에 두고 오래된 것은 잘라 냄
    events: [event, ...state.events].slice(0, MAX_EVENTS),
    nextId: state.nextId + 1,
  }
}

/** 한 번만 알릴 이정표를 표시 */
export const markMilestone = (state: WorldState, id: string): WorldState => ({
  ...state,
  milestones: [...state.milestones, id],
})
