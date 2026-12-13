/**
 * 소개 둘러보기의 구간 자료입니다. 화면(IntroJourney)과 머리말(IntroBar)이 이 목록 하나를 보고 그립니다.
 */
import type { ScaleId } from '../../model/view'
import type { MessageKey } from '../i18n'

// 구간 id: 지구 → 달 → 태양 → 태양계 → 우리 은하 (1.20.0에서 사용자가 정한 다섯 칸, 1.20.1에서 지구·달·태양 순으로)
export type StopId = 'sun' | 'earth' | 'moon' | 'solar' | 'galaxy'

/** 소개 둘러보기의 한 구간: 스크롤해 머물면 카메라가 그 천체(또는 규모 전체)로 갑니다 */
export interface JourneyStop {
  id: StopId
  // 이 구간에서 볼 규모
  scale: ScaleId
  /** 따라갈 천체 (null이면 규모 전체) */
  focus: string | null
  /** 상단 메뉴와 아래 구간 표시의 짧은 이름 (문구 사전의 키) */
  nav: MessageKey
  /** 천체와 좌표·거리 표지 */
  place: MessageKey
  /** 구간 제목 (첫 구간은 로고가 제목이라 없음) */
  title?: MessageKey
  // 본문
  body: MessageKey
}

// 구간 목록 (화면에 나오는 순서). readonly라 실수로 고칠 수 없습니다.
// 첫 구간은 로고가 제목인 첫 화면이고, 처음·마지막 구간에 시작 버튼이 있습니다(IntroJourney가 순서로 가려냄)
export const JOURNEY: readonly JourneyStop[] = [
  {
    id: 'earth',
    scale: 'solar',
    focus: 'earth',
    nav: 'intro.earth.nav',
    place: 'intro.earth.place',
    body: 'page.lead',
  },
  {
    id: 'moon',
    scale: 'solar',
    focus: 'moon',
    nav: 'intro.moon.nav',
    place: 'intro.moon.place',
    title: 'intro.moon.title',
    body: 'intro.moon.body',
  },
  {
    id: 'sun',
    scale: 'solar',
    focus: 'sun',
    nav: 'intro.sun.nav',
    place: 'intro.sun.place',
    title: 'intro.sun.title',
    body: 'intro.sun.body',
  },
  {
    // 천체 하나가 아니라 태양계 전체를 봄
    id: 'solar',
    scale: 'solar',
    focus: null,
    nav: 'intro.solar.nav',
    place: 'intro.solar.place',
    title: 'intro.solar.title',
    body: 'intro.solar.body',
  },
  {
    id: 'galaxy',
    scale: 'galaxy',
    focus: null,
    nav: 'intro.galaxy.nav',
    place: 'intro.galaxy.place',
    title: 'intro.galaxy.title',
    body: 'intro.galaxy.body',
  },
]

/** 구간 요소의 id (상단 메뉴의 #링크가 가리킴) */
export const stopElementId = (id: StopId) => `intro-${id}`
