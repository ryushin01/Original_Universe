/** 떠나온 길에서의 거리를 큰 숫자와 작은 단위로 나눔 */
import type { Locale } from '@/shared/i18n'
import { KM, LY } from '../../model/units'

const three = (value: number) =>
  value >= 1000
    ? Math.round(Number(value.toPrecision(3)))
    : Number(value.toPrecision(3))

export function splitDistance(
  parsec: number,
  locale: Locale,
): { value: string; unit: string } {
  const ko = locale === 'ko'
  const km = parsec / KM
  const ly = parsec / LY
  const say = (value: number, a: string, b: string) => ({
    value: three(value).toLocaleString('en-US'),
    unit: ko ? a : b,
  })
  if (km < 1)
    return {
      value: `${Math.round(km * 100) * 10}`,
      unit: ko ? '미터' : 'metres',
    }
  if (ly < 1) {
    if (ko)
      return km < 1e4
        ? say(km, '킬로미터', '')
        : km < 1e8
          ? say(km / 1e4, '만 킬로미터', '')
          : km < 1e12
            ? say(km / 1e8, '억 킬로미터', '')
            : say(km / 1e12, '조 킬로미터', '')
    return km < 1e6
      ? say(km, '', 'kilometres')
      : km < 1e9
        ? say(km / 1e6, '', 'million kilometres')
        : km < 1e12
          ? say(km / 1e9, '', 'billion kilometres')
          : say(km / 1e12, '', 'trillion kilometres')
  }
  if (ko)
    return ly < 1e4
      ? say(ly, '광년', '')
      : ly < 1e8
        ? say(ly / 1e4, '만 광년', '')
        : say(ly / 1e8, '억 광년', '')
  return ly < 1e6
    ? say(ly, '', 'light years')
    : ly < 1e9
      ? say(ly / 1e6, '', 'million light years')
      : say(ly / 1e9, '', 'billion light years')
}
