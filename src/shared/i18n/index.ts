/**
 * shared/i18n의 공개 API입니다 (언어 신호와 문구 보간).
 */
// 지금 언어와 바꾸는 함수
export { LOCALES, locale, setLocale, syncLocale } from './locale'
// 타입은 export type으로 내보냅니다 (verbatimModuleSyntax 설정에서 필수)
export type { Locale } from './locale'
// 두 언어 문장 만들기와 보간
export { both, compose, createTranslator, interpolate } from './translate'
export type { Params, Text } from './translate'
