/**
 * 사건 문장과 화면 글자를 만드는 도우미입니다 (천체 이름, 한국어 조사, 날짜·기간·인구·거리 서식).
 */
import type { Locale, Text } from '@/shared/i18n'
import {
  formatBig,
  formatNumber,
  formatSig,
  formatYears,
  yearToDate,
} from '@/shared/lib'
import { BODIES } from '../solar/bodies'
import type { BodyId } from '../solar/bodies'
import { NOW_YEAR } from '../solar/sun'

// 천체 이름 (그 언어로)
export const nameOf = (id: BodyId, locale: Locale) => BODIES[id].name[locale]

/** 조사 (을/를, 이/가, 은/는, 과/와)를 받침에 맞게 붙입니다. 쌍은 받침 있을 때를 앞에 씁니다 */
export function josa(
  word: string,
  pair: '을를' | '이가' | '은는' | '과와',
): string {
  // 마지막 글자의 유니코드 번호
  const last = word.charCodeAt(word.length - 1)
  // 한글 음절 범위(가~힣)인지
  const hangul = last >= 0xac00 && last <= 0xd7a3
  // 한글 음절은 (초성 19 × 중성 21 × 종성 28)로 차례대로 놓여 있어, 28로 나눈 나머지가 0이 아니면 받침이 있습니다.
  // 한글이 아니면 영문 L·M·N·R로 끝날 때만 받침이 있는 것으로 봅니다
  const batchim = hangul
    ? (last - 0xac00) % 28 !== 0
    : /[0-9LMNR]$/i.test(word) && !/[0-9]$/.test(word)
  return word + (batchim ? pair[0] : pair[1])
}

const pad = (n: number) => String(n).padStart(2, '0')

/** 시뮬레이션 날짜: 달력으로 쓸 수 있으면 2026.11.13, 아니면 'N년 후' */
export function formatSimDate(
  year: number,
  locale: Locale,
  withTime = false,
): string {
  const date = yearToDate(year)
  // 10만 년 안쪽이면 달력 날짜. 시간대에 따라 달라지지 않게 UTC 기준으로 씁니다 (월은 0부터라 1을 더함)
  if (date && year < 100_000) {
    const text = `${date.getUTCFullYear()}.${pad(date.getUTCMonth() + 1)}.${pad(date.getUTCDate())}`
    return withTime
      ? `${text} ${pad(date.getUTCHours())}:${pad(date.getUTCMinutes())}`
      : text
  }
  // 그보다 먼 미래는 '○억 년 후'
  const ahead = year - NOW_YEAR
  return locale === 'ko'
    ? `${formatYears(ahead, locale)} 후`
    : `${formatYears(ahead, locale)} from now`
}

/** 남은 시간 (년 → 일·시간까지). 이틀 안쪽은 시간, 1년 안쪽은 일, 그 밖은 년 */
export function formatDuration(years: number, locale: Locale): string {
  const days = years * 365.25
  if (days < 2) {
    const hours = Math.max(0, days * 24)
    return locale === 'ko'
      ? `${formatSig(hours, locale, 2)}시간`
      : `${formatSig(hours, locale, 2)} h`
  }
  if (years < 1)
    return locale === 'ko'
      ? `${formatNumber(days, locale)}일`
      : `${formatNumber(days, locale)} days`
  return formatYears(Number(years.toPrecision(3)), locale)
}

// 사람 수
export function formatPeople(count: number, locale: Locale): string {
  const n = Math.round(count)
  return locale === 'ko'
    ? `${formatBig(n, locale)}명`
    : `${formatBig(n, locale)} people`
}

// 거리 (km). 100km 이상은 반올림한 큰 수로, 그보다 작으면 유효 숫자 2개
export function formatKm(km: number, locale: Locale): string {
  return `${km >= 100 ? formatBig(Math.round(km), locale) : formatSig(km, locale, 2)} km`
}

// 에너지 (메가톤)
export function formatMt(mt: number, locale: Locale): string {
  return locale === 'ko'
    ? `${formatBig(mt, locale)}메가톤`
    : `${formatBig(mt, locale)} Mt`
}

// 두 언어 문장에서 그 언어 쪽
export const pick = (text: Text, locale: Locale) => text[locale]
