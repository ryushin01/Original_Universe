/**
 * 우주 모드의 길이 단위와 좌표 축입니다. 길이는 모두 파섹, 좌표는 태양을 가운데 둔 적도 좌표(J2000)입니다.
 * 행성(1e-10 파섹)부터 우주 배경 복사(1e10 파섹)까지 한 좌표로 다루고, 그릴 때만 카메라 기준으로 바꿉니다.
 */
import {
  DEG,
  add,
  cross,
  dot,
  normalize,
  scale,
  sphericalToCartesian,
  sub,
} from '@/shared/lib'
import type { Vec3 } from '@/shared/lib'
import type { Locale } from '@/shared/i18n'

/** 1 천문단위·1 킬로미터·1 광년의 파섹 값 */
export const AU = 1 / 206264.806
export const KM = AU / 149_597_870.7
export const LY = 1 / 3.26156

/** 은하 북극 방향 (화면의 위쪽) */
export const GALAXY_UP: Vec3 = sphericalToCartesian(192.85948, 27.12825)
const TO_CENTER = sphericalToCartesian(266.40499, -28.93617)
/** 우리 은하 가운데 방향 (은하 북극과 직각이 되게 다듬음) */
export const GALAXY_X: Vec3 = normalize(
  sub(TO_CENTER, scale(GALAXY_UP, dot(TO_CENTER, GALAXY_UP))),
)
export const GALAXY_Y: Vec3 = cross(GALAXY_UP, GALAXY_X)
/** 우리 은하 가운데까지 거리 8,178파섹 (GRAVITY 2019) */
export const GALAXY_CENTER: Vec3 = scale(GALAXY_X, 8178)

/** 보는 방향: 은하면 안의 각(az)과 은하면에서 올라간 각(el), 라디안 */
export interface Heading {
  az: number
  el: number
}

/** 방향각 → 대상에서 카메라로 가는 단위 벡터 */
export function headingVector({ az, el }: Heading): Vec3 {
  const x = Math.cos(el) * Math.cos(az)
  const y = Math.cos(el) * Math.sin(az)
  const z = Math.sin(el)
  return add(add(scale(GALAXY_X, x), scale(GALAXY_Y, y)), scale(GALAXY_UP, z))
}

/** 태양 쪽에서 그 방향을 바라볼 때의 방향각 */
export function headingToward(direction: Vec3): Heading {
  const back = scale(normalize(direction), -1)
  return {
    az: Math.atan2(dot(back, GALAXY_Y), dot(back, GALAXY_X)),
    el: Math.asin(Math.max(-1, Math.min(1, dot(back, GALAXY_UP)))),
  }
}

/** 유효 숫자 세 자리 (10 아래는 두 자리) */
const short = (value: number) => value.toPrecision(value < 10 ? 2 : 3)

/** 거리를 사람이 읽는 말로: km → AU → 광년 → 천·백만·십억 광년 */
export function formatDistance(parsec: number, locale: Locale): string {
  const au = parsec / AU
  const ly = parsec / LY
  const ko = locale === 'ko'
  const number = (value: number) =>
    Math.round(value).toLocaleString(ko ? 'ko-KR' : 'en-US')
  if (au < 0.05) return `${number(parsec / KM)} km`
  if (au < 1000) return `${short(au)} AU`
  if (ly < 1) return `${number(au)} AU`
  if (ly < 1000) return `${short(ly)} ${ko ? '광년' : 'light years'}`
  const three = (value: number) =>
    Number(value.toPrecision(3)).toLocaleString('ko-KR', {
      maximumFractionDigits: 2,
    })
  if (ko) {
    // 한국어는 만·억 단위로 끊어 읽음
    if (ly < 1e4) return `${three(ly)}광년`
    if (ly < 1e8) return `${three(ly / 1e4)}만 광년`
    return `${three(ly / 1e8)}억 광년`
  }
  if (ly < 1e6) return `${(ly / 1e3).toPrecision(3)} thousand light years`
  if (ly < 1e9) return `${(ly / 1e6).toPrecision(3)} million light years`
  return `${(ly / 1e9).toPrecision(3)} billion light years`
}

/** 절대 등급과 거리 → 그 자리에서 보이는 등급 */
export const apparentMagnitude = (absolute: number, parsec: number) =>
  absolute + 5 * Math.log10(Math.max(parsec, 1e-9) / 10)

/** 황도 경사각(라디안) */
export const TILT = 23.4392911 * DEG
