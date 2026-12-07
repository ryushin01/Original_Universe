/**
 * 이웃 별 자료입니다: 태양 가까운 별과 이름난 밝은 별의 위치·거리·분광형·물리량.
 * 위치(적경·적위)는 SIMBAD 조회값이고 출처는 docs/data-sources.md에 있습니다.
 */
import { both } from '@/shared/i18n'
import type { Text } from '@/shared/i18n'

// 별 한 개의 자료
export interface StarInfo {
  id: string
  name: Text
  /** 적경·적위 (도, J2000) */
  ra: number
  dec: number
  distanceLy: number
  // 분광형 (예: G2V). 첫 글자가 온도(O B A F G K M 순으로 뜨거움 → 차가움), 로마 숫자가 광도 계급
  spectral: string
  /** 겉보기 등급 (작을수록 밝음) */
  magnitude: number
  /** 질량·반지름·광도 (태양 = 1), 표면 온도 (K) */
  mass: number
  radius: number
  luminosity: number
  temperature: number
  /** 별 폭발 패널의 폭발 후보 id */
  blastId?: string
}

/**
 * 태양 가까운 별과 이름난 밝은 별 (거리·물리량은 대략값).
 * 설명·별자리·동양 이름·전승은 따로 받는 `details.ts`에 있습니다(3D 워커에 싣지 않음).
 */
export const STARS: StarInfo[] = [
  {
    id: 'alpha-centauri',
    name: both('알파 센타우리 A·B', 'Alpha Centauri A & B'),
    ra: 219.902,
    dec: -60.834,
    distanceLy: 4.37,
    spectral: 'G2V + K1V',
    magnitude: -0.27,
    mass: 1.08,
    radius: 1.22,
    luminosity: 1.52,
    temperature: 5790,
  },
  {
    id: 'proxima',
    name: both('프록시마 센타우리', 'Proxima Centauri'),
    ra: 217.429,
    dec: -62.68,
    distanceLy: 4.24,
    spectral: 'M5.5Ve',
    magnitude: 11.13,
    mass: 0.122,
    radius: 0.154,
    luminosity: 0.0017,
    temperature: 3042,
  },
  {
    id: 'barnard',
    name: both('바너드별', 'Barnard’s Star'),
    ra: 269.452,
    dec: 4.693,
    distanceLy: 5.96,
    spectral: 'M4V',
    magnitude: 9.5,
    mass: 0.16,
    radius: 0.19,
    luminosity: 0.0035,
    temperature: 3134,
  },
  {
    id: 'wolf359',
    name: both('울프 359', 'Wolf 359'),
    ra: 164.12,
    dec: 7.015,
    distanceLy: 7.86,
    spectral: 'M6V',
    magnitude: 13.5,
    mass: 0.11,
    radius: 0.14,
    luminosity: 0.0011,
    temperature: 2800,
  },
  {
    id: 'lalande21185',
    name: both('랄랑드 21185', 'Lalande 21185'),
    ra: 165.836,
    dec: 35.97,
    distanceLy: 8.31,
    spectral: 'M2V',
    magnitude: 7.5,
    mass: 0.39,
    radius: 0.39,
    luminosity: 0.021,
    temperature: 3547,
  },
  {
    id: 'sirius',
    name: both('시리우스', 'Sirius'),
    ra: 101.287,
    dec: -16.716,
    distanceLy: 8.6,
    spectral: 'A1V + DA2',
    magnitude: -1.46,
    mass: 2.06,
    radius: 1.71,
    luminosity: 25.4,
    temperature: 9940,
  },
  {
    id: 'ross248',
    name: both('로스 248', 'Ross 248'),
    ra: 355.48,
    dec: 44.18,
    distanceLy: 10.3,
    spectral: 'M6V',
    magnitude: 12.3,
    mass: 0.14,
    radius: 0.16,
    luminosity: 0.0018,
    temperature: 2800,
  },
  {
    id: 'epsilon-eridani',
    name: both('에리다누스자리 엡실론', 'Epsilon Eridani'),
    ra: 53.233,
    dec: -9.458,
    distanceLy: 10.5,
    spectral: 'K2V',
    magnitude: 3.73,
    mass: 0.82,
    radius: 0.74,
    luminosity: 0.34,
    temperature: 5084,
  },
  {
    id: 'ross128',
    name: both('로스 128', 'Ross 128'),
    ra: 176.94,
    dec: 0.8,
    distanceLy: 11,
    spectral: 'M4V',
    magnitude: 11.1,
    mass: 0.17,
    radius: 0.2,
    luminosity: 0.0036,
    temperature: 3192,
  },
  {
    id: 'procyon',
    name: both('프로키온', 'Procyon'),
    ra: 114.825,
    dec: 5.225,
    distanceLy: 11.46,
    spectral: 'F5IV-V + DQZ',
    magnitude: 0.34,
    mass: 1.5,
    radius: 2.05,
    luminosity: 6.9,
    temperature: 6530,
  },
  {
    id: '61-cygni',
    name: both('백조자리 61', '61 Cygni'),
    ra: 316.725,
    dec: 38.749,
    distanceLy: 11.4,
    spectral: 'K5V + K7V',
    magnitude: 5.2,
    mass: 0.7,
    radius: 0.67,
    luminosity: 0.15,
    temperature: 4526,
  },
  {
    id: 'epsilon-indi',
    name: both('인디언자리 엡실론', 'Epsilon Indi'),
    ra: 330.84,
    dec: -56.79,
    distanceLy: 11.9,
    spectral: 'K5V',
    magnitude: 4.7,
    mass: 0.76,
    radius: 0.71,
    luminosity: 0.22,
    temperature: 4630,
  },
  {
    id: 'tau-ceti',
    name: both('고래자리 타우', 'Tau Ceti'),
    ra: 26.017,
    dec: -15.938,
    distanceLy: 11.9,
    spectral: 'G8V',
    magnitude: 3.5,
    mass: 0.78,
    radius: 0.79,
    luminosity: 0.52,
    temperature: 5344,
  },
  {
    id: 'teegarden',
    name: both('티가든별', 'Teegarden’s Star'),
    ra: 43.25,
    dec: 16.88,
    distanceLy: 12.5,
    spectral: 'M7V',
    magnitude: 15.1,
    mass: 0.097,
    radius: 0.12,
    luminosity: 0.00073,
    temperature: 2904,
  },
  {
    id: 'kapteyn',
    name: both('카프테인별', 'Kapteyn’s Star'),
    ra: 77.92,
    dec: -45.02,
    distanceLy: 12.8,
    spectral: 'sdM1',
    magnitude: 8.85,
    mass: 0.27,
    radius: 0.29,
    luminosity: 0.012,
    temperature: 3550,
  },
  {
    id: 'altair',
    name: both('알타이르 (견우성)', 'Altair'),
    ra: 297.696,
    dec: 8.868,
    distanceLy: 16.7,
    spectral: 'A7V',
    magnitude: 0.76,
    mass: 1.86,
    radius: 1.8,
    luminosity: 10.6,
    temperature: 7700,
  },
  {
    id: 'gliese581',
    name: both('글리제 581', 'Gliese 581'),
    ra: 229.86,
    dec: -7.72,
    distanceLy: 20.5,
    spectral: 'M3V',
    magnitude: 10.6,
    mass: 0.31,
    radius: 0.3,
    luminosity: 0.012,
    temperature: 3480,
  },
  {
    id: 'vega',
    name: both('베가 (직녀성)', 'Vega'),
    ra: 279.235,
    dec: 38.784,
    distanceLy: 25,
    spectral: 'A0V',
    magnitude: 0.03,
    mass: 2.1,
    radius: 2.36,
    luminosity: 40,
    temperature: 9600,
  },
  {
    id: 'fomalhaut',
    name: both('포말하우트', 'Fomalhaut'),
    ra: 344.413,
    dec: -29.622,
    distanceLy: 25.1,
    spectral: 'A3V',
    magnitude: 1.16,
    mass: 1.92,
    radius: 1.84,
    luminosity: 16.6,
    temperature: 8590,
  },
  {
    id: 'arcturus',
    name: both('아크투루스', 'Arcturus'),
    ra: 213.915,
    dec: 19.182,
    distanceLy: 36.7,
    spectral: 'K1.5III',
    magnitude: -0.05,
    mass: 1.08,
    radius: 25.4,
    luminosity: 170,
    temperature: 4286,
  },
  {
    id: 'pollux',
    name: both('폴룩스', 'Pollux'),
    ra: 116.329,
    dec: 28.026,
    distanceLy: 33.8,
    spectral: 'K0III',
    magnitude: 1.14,
    mass: 1.91,
    radius: 9.06,
    luminosity: 32.7,
    temperature: 4586,
  },
  {
    id: 'trappist1',
    name: both('트라피스트-1', 'TRAPPIST-1'),
    ra: 346.62,
    dec: -5.04,
    distanceLy: 40.7,
    spectral: 'M8V',
    magnitude: 18.8,
    mass: 0.09,
    radius: 0.12,
    luminosity: 0.00055,
    temperature: 2566,
  },
  {
    id: 'capella',
    name: both('카펠라', 'Capella'),
    ra: 79.172,
    dec: 45.998,
    distanceLy: 42.9,
    spectral: 'G3III + G0III',
    magnitude: 0.08,
    mass: 2.6,
    radius: 11.9,
    luminosity: 79,
    temperature: 4970,
  },
  {
    id: '51-pegasi',
    name: both('페가수스자리 51', '51 Pegasi'),
    ra: 344.367,
    dec: 20.769,
    distanceLy: 50.6,
    spectral: 'G2IV',
    magnitude: 5.49,
    mass: 1.11,
    radius: 1.15,
    luminosity: 1.36,
    temperature: 5768,
  },
  {
    id: 'gliese710',
    name: both('글리제 710', 'Gliese 710'),
    ra: 274.0,
    dec: -1.94,
    distanceLy: 62,
    spectral: 'K7V',
    magnitude: 9.7,
    mass: 0.6,
    radius: 0.58,
    luminosity: 0.07,
    temperature: 4250,
  },
  {
    id: 'aldebaran',
    name: both('알데바란', 'Aldebaran'),
    ra: 68.98,
    dec: 16.51,
    distanceLy: 65,
    spectral: 'K5III',
    magnitude: 0.86,
    mass: 1.16,
    radius: 44,
    luminosity: 439,
    temperature: 3900,
  },
  {
    id: 'regulus',
    name: both('레굴루스', 'Regulus'),
    ra: 152.093,
    dec: 11.967,
    distanceLy: 79.3,
    spectral: 'B8IVn',
    magnitude: 1.35,
    mass: 3.8,
    radius: 4.16,
    luminosity: 341,
    temperature: 12_460,
  },
  {
    id: 'ik-pegasi',
    name: both('페가수스자리 IK', 'IK Pegasi'),
    ra: 321.611,
    dec: 19.376,
    distanceLy: 154,
    spectral: 'A8m + DA',
    magnitude: 6.08,
    mass: 1.65,
    radius: 1.6,
    luminosity: 8,
    temperature: 7700,
    blastId: 'ik-pegasi',
  },
  {
    id: 'spica',
    name: both('스피카', 'Spica'),
    ra: 201.298,
    dec: -11.161,
    distanceLy: 250,
    spectral: 'B1III-IV + B2V',
    magnitude: 0.97,
    mass: 11.4,
    radius: 7.5,
    luminosity: 20_500,
    temperature: 25_300,
    blastId: 'spica',
  },
  {
    id: 'canopus',
    name: both('카노푸스 (노인성)', 'Canopus'),
    ra: 95.988,
    dec: -52.696,
    distanceLy: 310,
    spectral: 'A9II',
    magnitude: -0.74,
    mass: 8,
    radius: 71,
    luminosity: 10_700,
    temperature: 7400,
  },
  {
    id: 'polaris',
    name: both('폴라리스 (북극성)', 'Polaris'),
    ra: 37.95,
    dec: 89.26,
    distanceLy: 433,
    spectral: 'F7Ib',
    magnitude: 1.98,
    mass: 5.4,
    radius: 37.5,
    luminosity: 1260,
    temperature: 6015,
  },
  {
    id: 'betelgeuse',
    name: both('베텔게우스', 'Betelgeuse'),
    ra: 88.793,
    dec: 7.407,
    distanceLy: 548,
    spectral: 'M1-2Ia',
    magnitude: 0.5,
    mass: 18,
    radius: 764,
    luminosity: 100_000,
    temperature: 3600,
    blastId: 'betelgeuse',
  },
  {
    id: 'antares',
    name: both('안타레스', 'Antares'),
    ra: 247.352,
    dec: -26.432,
    distanceLy: 550,
    spectral: 'M1.5Iab',
    magnitude: 1.06,
    mass: 12,
    radius: 680,
    luminosity: 75_000,
    temperature: 3570,
    blastId: 'antares',
  },
  {
    id: 'rigel',
    name: both('리겔', 'Rigel'),
    ra: 78.634,
    dec: -8.202,
    distanceLy: 860,
    spectral: 'B8Ia',
    magnitude: 0.13,
    mass: 21,
    radius: 79,
    luminosity: 120_000,
    temperature: 12_100,
  },
  {
    id: 'deneb',
    name: both('데네브', 'Deneb'),
    ra: 310.358,
    dec: 45.28,
    distanceLy: 2600,
    spectral: 'A2Ia',
    magnitude: 1.25,
    mass: 19,
    radius: 203,
    luminosity: 196_000,
    temperature: 8525,
  },
]

// id → 별 표
export const STAR_BY_ID = Object.fromEntries(
  STARS.map((s) => [s.id, s]),
) as Record<string, StarInfo>

/**
 * 주성(첫 성분) 분광형에서 광도 계급 (Ia·Iab·Ib·I·II·III·IV·V, 없으면 null).
 * 정규식으로 "온도형 글자 + 숫자" 뒤에 오는 로마 숫자를 꺼냅니다 (긴 것부터 적어야 Iab를 Ia로 잘못 읽지 않음)
 */
export function luminosityClass(spectral: string): string | null {
  const primary = spectral.split('+')[0].trim()
  const m = primary.match(
    /^(?:sd)?[OBAFGKMLTYDW][A-Z]?[\d.-]*\s*(Iab|Ia|Ib|III|II|IV|V|I)?/,
  )
  return m?.[1] ?? null
}

/** 분광형 → 별의 종류 (광도 계급을 먼저 보고, 없거나 V이면 온도형으로 주계열 이름) */
export function starClassName(spectral: string): Text {
  const primary = spectral.split('+')[0].trim()
  if (primary.startsWith('sd')) return both('준왜성', 'Subdwarf')
  if (primary.startsWith('D')) return both('백색 왜성', 'White dwarf')
  const lum = luminosityClass(primary)
  if (lum === 'IV') return both('준거성', 'Subgiant')
  if (lum && lum !== 'V') return both('거성·초거성', 'Giant / supergiant')
  switch (primary[0]) {
    case 'O':
    case 'B':
      return both('푸른 주계열성', 'Blue main-sequence star')
    case 'A':
    case 'F':
      return both('흰색 주계열성', 'White main-sequence star')
    case 'G':
      return both(
        '노란 주계열성 (태양형)',
        'Yellow main-sequence star (Sun-like)',
      )
    case 'K':
      return both('주황 왜성', 'Orange dwarf')
    case 'M':
      return both('적색 왜성', 'Red dwarf')
    default:
      return both('별', 'Star')
  }
}
