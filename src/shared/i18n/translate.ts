/**
 * 문구를 두 언어로 다루는 도우미입니다.
 * 화면 문구는 사전([한국어, 영어] 쌍)에서 찾고, 자료(천체 이름·설명)는 { ko, en } 객체로 둡니다.
 */
import type { Locale } from './locale'

// 문구의 {자리}에 넣을 값들
export type Params = Record<string, string | number>

/** 한국어·영어 문장 한 쌍. Record<Locale, string>은 { ko: string; en: string }과 같습니다 */
export type Text = Record<Locale, string>

/** 두 언어 문장을 한 쌍으로 묶음. { ko, en }은 { ko: ko, en: en }의 줄임 표기입니다 */
export const both = (ko: string, en: string): Text => ({ ko, en })

/** "{name}" 자리에 값을 넣습니다. 예: interpolate('{n}년', { n: 3 }) → '3년' */
export function interpolate(template: string, params: Params = {}): string {
  // 정규식 \{(\w+)\}는 중괄호로 감싼 이름을 찾고, 괄호 부분(이름)을 key로 넘겨 줍니다.
  // 값이 없으면 원래 글자({name})를 그대로 둡니다
  return template.replace(/\{(\w+)\}/g, (match, key: string) =>
    key in params ? String(params[key]) : match,
  )
}

/** 두 언어로 같은 틀의 문장을 만듭니다. 언어를 받아 문장을 돌려주는 함수를 넘기면 두 번 불러 줍니다 */
export function compose(build: (locale: Locale) => string): Text {
  return { ko: build('ko'), en: build('en') }
}

/**
 * 사전([한국어, 영어] 쌍)에서 문구를 찾아 보간하는 함수를 만듭니다.
 * <TKey extends string>은 사전의 키 이름들을 타입으로 받아, 없는 키를 쓰면 컴파일 오류가 나게 합니다
 */
export function createTranslator<TKey extends string>(
  messages: Record<TKey, readonly [string, string]>,
) {
  return (locale: Locale, key: TKey, params?: Params) =>
    interpolate(messages[key][locale === 'en' ? 1 : 0], params)
}
