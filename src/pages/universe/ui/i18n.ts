/**
 * 화면 문구를 지금 언어로 꺼내는 함수들입니다.
 * 언어 신호(locale())를 읽으므로, JSX 안에서 부르면 언어가 바뀔 때 그 글자만 다시 그려집니다.
 */
import { createSignal } from 'solid-js'
import { interpolate, locale } from '@/shared/i18n'
import type { Params, Text } from '@/shared/i18n'
// 두 문구 사전을 하나로 합쳐 씁니다
import { MESSAGES } from './messages'
import { PANEL_MESSAGES } from './panels/messages'

// 전개 구문(...)으로 두 객체의 키를 한 객체에 펼쳐 넣음
const ALL = { ...MESSAGES, ...PANEL_MESSAGES }

// 사전의 키 이름 전체를 타입으로 만듭니다. typeof는 값에서 타입을 얻고 keyof는 그 키들의 유니언을 만듭니다.
// 덕분에 t('없는.키')는 컴파일 오류가 됩니다
export type MessageKey = keyof typeof ALL

/** 화면 문구 (현재 언어). JSX 안에서 부르면 언어가 바뀔 때 다시 그립니다 */
export function t(key: MessageKey, params?: Params): string {
  // 쌍의 0번이 한국어, 1번이 영어. 고른 문장의 {자리}에 값을 넣습니다
  return interpolate(ALL[key][locale() === 'en' ? 1 : 0], params)
}

/** 두 언어 문장 한 쌍에서 현재 언어 쪽을 고름 (자료의 이름·설명에 씀) */
export const pick = (text: Text) => text[locale()]

/** 지금 언어가 아닌 쪽 (이름을 두 언어로 함께 적을 때) */
export const otherLocale = () => (locale() === 'ko' ? 'en' : 'ko')

/** 이름의 다른 언어 표기 (두 언어가 같으면 빈 문자열) */
export const pickOther = (text: Text) =>
  text[otherLocale()] === text[locale()] ? '' : text[otherLocale()]

/** 천체·존재 이름을 한 줄에 두 언어로: '지구 · Earth' (선택 목록처럼 글자만 쓰는 곳) */
export const bothNames = (text: Text) =>
  pickOther(text) ? `${pick(text)} · ${pickOther(text)}` : pick(text)

// 모든 문구의 [키, 쌍] 목록. 두 언어의 {자리}가 같은지 검사하는 테스트가 씁니다
export const messageEntries = () =>
  Object.entries(ALL) as Array<[string, readonly [string, string]]>

/**
 * 언어를 바꿔도 다시 번역되는 안내문을 만듭니다.
 * 문자열 대신 "문구를 만드는 함수"를 담아 두고, 그릴 때 그 함수를 불러 지금 언어로 만듭니다.
 * (조작 결과처럼 한 번만 실행할 일은 함수 밖에서 먼저 실행한 뒤 결과만 담습니다)
 */
export function createMessage() {
  // 신호 안에 함수를 담습니다
  const [make, setMake] = createSignal<() => string>(() => '')
  // make()로 담아 둔 함수를 꺼내고, 그 함수를 불러(두 번째 괄호) 문구를 만듭니다
  const message = () => make()()
  // 신호의 setter에 함수를 넘기면 "이전 값 → 새 값" 함수로 알아듣습니다.
  // 함수 자체를 값으로 넣으려면 () => next처럼 한 번 더 감싸야 합니다
  const setMessage = (next: () => string) => setMake(() => next)
  // as const를 붙여야 "길이 2인 튜플"로 타입이 잡힙니다 (없으면 둘이 섞인 배열 타입이 됨)
  return [message, setMessage] as const
}

/** 조작 결과: 성공 여부와 두 언어 안내문 (엔진의 `ActionResult`와 같은 모양) */
interface Result {
  ok: boolean
  message: Text
}

/**
 * 패널의 조작 결과 안내. 실패하면 오류 모양(`tone: 'error'`)으로 보여 줍니다.
 * `report(result)`는 조작 결과를, `say(문구, 성공 여부)`는 화면에서 만든 문구를 띄웁니다.
 */
export function createActionMessage() {
  const [message, setMessage] = createMessage()
  // 실패했는지 (안내의 모양을 정함)
  const [failed, setFailed] = createSignal(false)
  // 문구를 만드는 함수와 성공 여부를 받아 안내를 바꿈
  const say = (make: () => string, ok = true) => {
    setFailed(!ok)
    setMessage(make)
  }
  // 결과 문구는 두 언어를 함께 갖고 있으므로 언어를 바꾸면 다시 번역됩니다
  const report = (result: Result) => {
    say(() => pick(result.message), result.ok)
  }
  // StatusMessage에 넘길 모양
  const tone = (): 'info' | 'error' => (failed() ? 'error' : 'info')
  return { message, tone, report, say }
}
