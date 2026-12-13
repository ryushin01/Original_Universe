/**
 * 소개 화면의 상태입니다 (어느 단계인지, 어느 구간에 머물러 있는지).
 * 머리말(IntroBar)·둘러보기(IntroJourney)·페이지가 함께 읽어야 해서 컴포넌트 밖 전역 신호로 둡니다.
 */
import { createSignal } from 'solid-js'
import { JOURNEY } from './journey'
import type { StopId } from './journey'

/** loading: 불러오기 화면, journey: 스크롤 둘러보기 */
const [phase, setPhase] = createSignal<'loading' | 'journey'>('loading')
/** 화면에 머문 구간 */
// 처음에는 첫 구간 (구간 순서를 바꿔도 따라가게 목록에서 읽음)
const [activeStop, setActiveStop] = createSignal<StopId>(JOURNEY[0]!.id)

export { phase, activeStop }

// 상태를 바꾸는 함수 묶음
export const journeyActions = { setPhase, setActiveStop }
