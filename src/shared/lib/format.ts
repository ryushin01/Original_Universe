/**
 * 숫자를 화면에 보여 줄 글자로 바꾸는 함수 모음입니다 (천 단위 구분, 만·억·조, 10의 거듭제곱, 금액, 온도 등).
 * 모든 함수가 언어(locale)를 인자로 받아 한국어·영어 표기를 따로 만듭니다.
 */
/** 서식에 쓰는 언어. 문자열 두 개 중 하나만 허용하는 유니언 타입입니다 */
export type FormatLocale = 'ko' | 'en'

/** 브라우저의 Intl API가 알아듣는 언어 태그로 바꿉니다 ('ko' → 'ko-KR') */
const intlLocale = (locale: FormatLocale) =>
  locale === 'ko' ? 'ko-KR' : 'en-US'

/**
 * 한 번 만든 숫자 서식기를 기억해 두는 곳 (키 → 서식기).
 * `toLocaleString(locale, options)`은 부를 때마다 서식기를 새로 만들어 느립니다(10초에 1.2초를 쓴 적이 있음).
 * 화면 숫자는 자주 바뀌므로 같은 설정의 서식기를 다시 씁니다. 이런 기법을 캐시(메모이제이션)라고 합니다.
 */
const formatters = new Map<string, Intl.NumberFormat>()

/** 언어와 설정에 맞는 서식기를 캐시에서 꺼내고, 없으면 만들어 넣습니다 */
function formatter(
  locale: FormatLocale,
  key: string,
  options: Intl.NumberFormatOptions,
) {
  // 캐시의 키. 백틱(`) 문자열 안의 ${}에는 값을 끼워 넣을 수 있습니다 (템플릿 리터럴)
  const id = `${locale}:${key}`
  // Map.get은 없으면 undefined를 돌려줍니다
  let found = formatters.get(id)
  // 처음 쓰는 설정이면 서식기를 만들어 캐시에 넣음
  if (!found) {
    found = new Intl.NumberFormat(intlLocale(locale), options)
    formatters.set(id, found)
  }
  // 이제 found는 반드시 서식기입니다 (TypeScript도 위의 if를 보고 그렇게 좁혀 줍니다)
  return found
}

/** 소수점 아래 자릿수를 정한 수 (천 단위 구분 포함). 예: 1234.5 → '1,235' */
export function formatNumber(
  value: number,
  locale: FormatLocale,
  // 기본값이 있는 매개변수: 넘기지 않으면 0
  fractionDigits = 0,
): string {
  // 최소·최대 소수 자릿수를 같게 주면 늘 그 자릿수로 나옵니다 (1.5 → '1.50')
  return formatter(locale, `f${fractionDigits}`, {
    minimumFractionDigits: fractionDigits,
    maximumFractionDigits: fractionDigits,
  }).format(value)
}

/** 유효 숫자 sig개로 줄인 수 (천 단위 구분 포함). 예: 12345, 3 → '12,300' */
export function formatSig(
  value: number,
  locale: FormatLocale,
  sig = 3,
): string {
  // 0이거나 무한대·NaN이면 '0'으로 (Number.isFinite는 평범한 유한한 수일 때만 참)
  if (value === 0 || !Number.isFinite(value)) return formatNumber(0, locale)
  return formatter(locale, `s${sig}`, {
    maximumSignificantDigits: sig,
  }).format(value)
}

/** 숫자와 음수 부호를 위 첨자 글자로 바꾸는 표. Record<키, 값>은 "키와 값의 타입이 정해진 객체"입니다 */
const SUPERSCRIPT: Record<string, string> = {
  '-': '⁻',
  '0': '⁰',
  '1': '¹',
  '2': '²',
  '3': '³',
  '4': '⁴',
  '5': '⁵',
  '6': '⁶',
  '7': '⁷',
  '8': '⁸',
  '9': '⁹',
}

/** 10의 거듭제곱 꼴: 3.8×10²⁶ */
export function formatPower(value: number, sig = 2): string {
  if (value === 0 || !Number.isFinite(value)) return '0'
  // 지수: 10을 몇 번 곱한 크기인지 (log10의 정수 부분)
  const exponent = Math.floor(Math.log10(Math.abs(value)))
  // 가수: 지수를 떼어 낸 앞자리 수 (1 이상 10 미만)
  const mantissa = value / 10 ** exponent
  // 지수를 글자 하나씩 쪼개 위 첨자로 바꾼 뒤 다시 붙입니다. ??는 왼쪽이 null·undefined일 때만 오른쪽을 씁니다
  const sup = String(exponent)
    .split('')
    .map((c) => SUPERSCRIPT[c] ?? c)
    .join('')
  // 가수를 유효 숫자 sig개로 반올림 (toPrecision은 문자열을 주므로 Number로 되돌림)
  const m = Number(mantissa.toPrecision(sig))
  // 가수가 1이면 '1×'를 빼고 10²⁶처럼 씁니다
  return m === 1 ? `10${sup}` : `${m}×10${sup}`
}

/** 한국어 큰 수 단위 (큰 것부터). [크기, 이름] 쌍의 배열이고, 이런 고정 길이 배열 타입을 튜플이라고 합니다 */
const KO_UNITS: Array<[number, string]> = [
  [1e16, '경'],
  [1e12, '조'],
  [1e8, '억'],
  [1e4, '만'],
]

/** 영어 큰 수 단위 (큰 것부터) */
const EN_UNITS: Array<[number, string]> = [
  [1e12, ' trillion'],
  [1e9, ' billion'],
  [1e6, ' million'],
]

/**
 * 큰 수를 읽기 쉬운 단위로: 한국어는 만·억·조·경, 영어는 million·billion·trillion.
 * 그보다 크면 10의 거듭제곱으로 씁니다.
 */
export function formatBig(
  value: number,
  locale: FormatLocale,
  sig = 3,
): string {
  // 크기 비교는 부호를 뗀 값으로
  const abs = Math.abs(value)
  // 무한대·NaN은 줄표로
  if (!Number.isFinite(value)) return '—'
  // 언어에 맞는 단위 표를 고름
  const units = locale === 'ko' ? KO_UNITS : EN_UNITS
  // 가장 큰 단위의 크기 (한국어는 경, 영어는 trillion)
  const top = units[0][0]
  // 가장 큰 단위로도 만 배가 넘으면 거듭제곱 꼴로. 10_000의 밑줄은 읽기 쉽게 넣는 자릿수 구분입니다
  if (abs >= top * 10_000) return formatPower(value, sig)
  // 큰 단위부터 보며 처음으로 맞는 단위를 씁니다. [size, name]은 배열 구조 분해
  for (const [size, name] of units) {
    if (abs >= size) return `${formatSig(value / size, locale, sig)}${name}`
  }
  // 만(또는 million)보다 작으면 단위 없이. 천 이상이면 네 자리까지 보여 줌
  return formatSig(value, locale, abs >= 1000 ? 4 : sig)
}

/** 기간(년). 영어는 1년만 단수(year)로 씁니다 */
export function formatYears(years: number, locale: FormatLocale): string {
  const text = formatBig(years, locale)
  if (locale === 'ko') return `${text}년`
  return Math.abs(years) === 1 ? `${text} year` : `${text} years`
}

/** 금액. 입력은 십억 달러(B) 단위이고 크기에 따라 B(십억)·T(조)·P(천조)로 줄여 씁니다 */
export function formatMoney(billions: number, locale: FormatLocale): string {
  const abs = Math.abs(billions)
  // 음수 부호는 하이픈(-)이 아니라 수학 기호 빼기(−)를 씁니다 (숫자와 폭이 맞음)
  const sign = billions < 0 ? '−' : ''
  // 1e9는 10의 9제곱. 아주 큰 금액은 달러로 바꿔 거듭제곱 꼴로
  if (abs >= 1e9) return `${sign}$${formatPower(abs * 1e9, 2)}`
  if (abs >= 1e6) return `${sign}$${formatSig(abs / 1e6, locale, 3)}P`
  if (abs >= 1e3) return `${sign}$${formatSig(abs / 1e3, locale, 3)}T`
  return `${sign}$${formatSig(abs, locale, abs >= 100 ? 3 : 2)}B`
}

/** 섭씨 온도. 100도 이상은 10도 단위로 반올림합니다 (큰 온도에서 한 자리는 의미가 없음) */
export function formatTemperature(celsius: number, locale: FormatLocale) {
  const rounded =
    Math.abs(celsius) >= 100
      ? Math.round(celsius / 10) * 10
      : Math.round(celsius)
  return `${rounded < 0 ? '−' : ''}${formatNumber(Math.abs(rounded), locale)}°C`
}

/** 부호를 붙인 수 (+1.2, −0.4). 반올림해서 0이 되면 부호를 붙이지 않습니다 */
export function formatSigned(
  value: number,
  locale: FormatLocale,
  fractionDigits = 1,
): string {
  const text = formatNumber(Math.abs(value), locale, fractionDigits)
  // 숫자와 소수점만 남겨 0인지 확인 (정규식 [^\d.]는 "숫자와 점이 아닌 글자")
  if (Number(text.replace(/[^\d.]/g, '')) === 0) return text
  // 조건 ? 참일 때 : 거짓일 때 (삼항 연산자)를 이어 쓴 것
  return value > 0 ? `+${text}` : value < 0 ? `−${text}` : text
}

/** 백분율. 입력은 0~1의 비율입니다 */
export function formatPercent(
  fraction: number,
  locale: FormatLocale,
  fractionDigits = 0,
): string {
  return `${formatNumber(fraction * 100, locale, fractionDigits)}%`
}
