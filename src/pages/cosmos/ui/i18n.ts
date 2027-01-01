/** 우주 모드 문구를 지금 언어로 꺼냄 */
import { interpolate, locale } from '@/shared/i18n'
import type { Params, Text } from '@/shared/i18n'
import { MESSAGES } from './messages'

export type MessageKey = keyof typeof MESSAGES

export const t = (key: MessageKey, params?: Params) =>
  interpolate(MESSAGES[key][locale() === 'en' ? 1 : 0], params)
export const pick = (text: Text) => text[locale()]
