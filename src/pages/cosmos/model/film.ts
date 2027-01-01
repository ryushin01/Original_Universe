/**
 * "우주 한 바퀴" 영상(3분 16초)의 시간표입니다: 길거리에서 우주의 끝까지 갔다가 안드로메다·오리온을 거쳐 돌아옵니다.
 * 땅 위(지도·위성 사진) 구간은 높이만, 우주 구간은 3D 카메라의 자리를 시간마다 정합니다.
 */
import {
  clamp,
  dot,
  length,
  lerp,
  normalize,
  scale,
  smoothstep,
  sphericalToCartesian,
  sub,
  add,
  cross,
} from '@/shared/lib'
import type { Vec3 } from '@/shared/lib'
import { both } from '@/shared/i18n'
import type { Text } from '@/shared/i18n'
import { planetById, planetPosition } from './planets'
import { START } from './scale'
import { GALAXY_CENTER, GALAXY_UP, KM, LY, headingVector } from './units'

export const FILM_SECONDS = 196

export interface City {
  id: string
  name: Text
  lat: number
  lon: number
  /** 사는 사람 수 (만 명) */
  people: number
  region: Text
  /** 시작 사진이 있는지 */
  photo?: boolean
}

export const CITIES: readonly City[] = [
  {
    id: 'seoul',
    name: both('서울 세종대로', 'Sejong-daero, Seoul'),
    lat: 37.5725,
    lon: 126.9769,
    people: 930,
    region: both('한반도', 'The Korean Peninsula'),
    photo: true,
  },
  {
    id: 'busan',
    name: both('부산 해운대', 'Haeundae, Busan'),
    lat: 35.1603,
    lon: 129.162,
    people: 325,
    region: both('한반도', 'The Korean Peninsula'),
  },
  {
    id: 'jeju',
    name: both('제주 탑동', 'Tap-dong, Jeju'),
    lat: 33.5125,
    lon: 126.525,
    people: 67,
    region: both('한반도와 제주', 'Jeju and the peninsula'),
  },
  {
    id: 'tokyo',
    name: both('도쿄 시부야', 'Shibuya, Tokyo'),
    lat: 35.6595,
    lon: 139.7005,
    people: 1400,
    region: both('일본 열도', 'The islands of Japan'),
  },
  {
    id: 'london',
    name: both('런던 웨스트민스터', 'Westminster, London'),
    lat: 51.5007,
    lon: -0.128,
    people: 890,
    region: both('영국', 'Britain'),
  },
  {
    id: 'newyork',
    name: both('뉴욕 타임스 스퀘어', 'Times Square, New York'),
    lat: 40.758,
    lon: -73.9855,
    people: 830,
    region: both('북아메리카 동쪽', 'Eastern North America'),
  },
]

export interface Chapter {
  at: number
  title: Text
  words: Text
  credit?: Text
  /** 소리의 화음 번호 */
  chord: number
}

const line = (
  at: number,
  chord: number,
  title: [string, string],
  words: [string, string],
  credit?: [string, string],
): Chapter => ({
  at,
  chord,
  title: both(...title),
  words: both(...words),
  ...(credit ? { credit: both(...credit) } : {}),
})

/** 도시마다 앞부분의 글이 조금씩 다름 */
export function chaptersOf(city: City): Chapter[] {
  const ko = city.name.ko
  const en = city.name.en
  const people =
    city.people >= 100
      ? `${(city.people / 100).toFixed(1)} million`
      : `${city.people}0,000`
  return [
    line(
      0,
      0,
      [ko, en],
      [
        '사람들이 저마다 갈 곳으로 걷고 있는 평범한 길입니다. 지금 이 길이 얼마나 커 보이는지 기억해 두세요.',
        'An ordinary street, with people on their way somewhere. Remember how big it looks.',
      ],
      city.photo
        ? [
            '사진: 서울연구원, CC BY 4.0',
            'Photo: The Seoul Institute, CC BY 4.0',
          ]
        : ['© OpenStreetMap 기여자', '© OpenStreetMap contributors'],
    ),
    line(
      5,
      0,
      ['곧장 위로', 'Straight up'],
      [
        '솟은 것은 모두 실제 건물입니다. 작은 상자 하나하나가 누군가의 집입니다.',
        'Every bump is a real building. Each small box is somebody’s home.',
      ],
      ['© OpenStreetMap 기여자', '© OpenStreetMap contributors'],
    ),
    line(
      11,
      0,
      ['동네가 한눈에', 'The whole neighbourhood'],
      [
        '걸어서 한 시간 걸릴 곳이 한 화면에 들어옵니다.',
        'An hour’s walk now fits on one screen.',
      ],
      [
        'Sentinel-2 cloudless, EOX · OpenStreetMap',
        'Sentinel-2 cloudless by EOX · OpenStreetMap',
      ],
    ),
    line(
      17,
      0,
      [
        `약 ${city.people.toLocaleString('ko-KR')}만 명`,
        `About ${people} people`,
      ],
      [
        '이 도시에 사는 사람들입니다. 한 사람 한 사람이 자기 삶의 주인공입니다.',
        'That’s everyone in this city. Each of them is the main character in a whole life.',
      ],
      ['Sentinel-2 cloudless, EOX', 'Sentinel-2 cloudless by EOX'],
    ),
    line(
      23,
      0,
      ['산과 강, 이웃 도시', 'Hills, rivers, the next towns'],
      [
        '위성이 구름 없는 날만 골라 찍은 사진입니다.',
        'Satellites took this on clear days.',
      ],
      ['Sentinel-2 cloudless, EOX', 'Sentinel-2 cloudless by EOX'],
    ),
    line(
      29,
      1,
      [city.region.ko, city.region.en],
      [
        '국제 우주 정거장이 도는 높이를 지났습니다. 떠나온 길은 너무 작아 보이지 않습니다.',
        'You’re now higher than the International Space Station, and the street is too small to see.',
      ],
      ['Sentinel-2 cloudless, EOX', 'Sentinel-2 cloudless by EOX'],
    ),
    line(
      35,
      1,
      ['아주 얇은 푸른 선', 'A very thin blue line'],
      [
        '공기의 4분의 3이 아래쪽 11킬로미터에 있습니다. 지구가 사과라면 껍질 두께쯤입니다.',
        'Three quarters of the air is in the lowest 11 kilometres. If Earth were an apple, that would be about as thick as the skin.',
      ],
      ['NASA 블루 마블', 'NASA Blue Marble'],
    ),
    line(
      41,
      1,
      ['하루가 지나갑니다', 'One day goes by'],
      [
        '밤이 오고 불이 켜집니다. 노란 점 하나가 전등을 켠 수천 명입니다.',
        'Night falls and the lights come on. Every yellow speck is thousands of people switching on a lamp.',
      ],
      ['NASA 블랙 마블', 'NASA Black Marble'],
    ),
    line(
      53,
      2,
      ['달', 'The Moon'],
      [
        '지구에서는 아무도 볼 수 없는 뒷면입니다. 아폴로는 사흘 걸려 왔고, 빛은 1초 조금 넘게 걸립니다.',
        'This is its far side, which nobody on Earth can ever see. Apollo took three days to get here. Light takes just over a second.',
      ],
      [
        '달 지도: NASA · 오늘의 실제 자리',
        'Moon map: NASA · where it really is today',
      ],
    ),
    line(
      65,
      2,
      ['지구가 점이 됩니다', 'Earth becomes a dot'],
      [
        '모든 도시와 바다와 산이 저 점 위에 있습니다.',
        'That dot has every town, every ocean and every mountain on it. Now watch for the Sun.',
      ],
      ['오늘의 실제 자리 · JPL', 'Real positions today · JPL'],
    ),
    line(
      71,
      2,
      ['태양과 행성들', 'The Sun and its planets'],
      [
        '태양 안에는 지구가 백만 개 들어갑니다. 그 빛이 우리에게 8분, 해왕성까지는 네 시간 넘게 걸립니다.',
        'A million Earths would fit inside the Sun. Its light takes eight minutes to reach us, and more than four hours to reach Neptune.',
      ],
      ['오늘의 실제 자리 · JPL', 'Real positions today · JPL'],
    ),
    line(
      77,
      2,
      [
        '우리가 무언가를 보낸 가장 먼 곳',
        'The edge of everywhere we’ve sent anything',
      ],
      [
        '보이저 1호는 1977년에 떠나 한 번도 멈추지 않았습니다. 빛은 그 거리를 하루에 갑니다.',
        'Voyager 1 left in 1977 and has never stopped. Light covers the same distance in about a day.',
      ],
      ['궤도: JPL', 'Orbits: JPL'],
    ),
    line(
      83,
      3,
      ['그리고 아무것도 없습니다', 'Then, nothing'],
      [
        '다음 별까지 4광년입니다. 보이저의 빠르기로 7만 년 넘게 걸리는 어둠입니다.',
        'The next star is four light years away. At Voyager’s speed, that’s more than 70,000 years of empty dark.',
      ],
      ['별: 히파르코스 목록', 'Stars: the Hipparcos catalogue'],
    ),
    line(
      89,
      3,
      ['다른 태양들', 'Other suns'],
      [
        '점 하나하나가 제자리에 놓인 실제 별입니다. 대부분 자기 행성을 거느리고 있을 것입니다.',
        'Every point is a real star in its real place. Most of them probably have planets of their own.',
      ],
      ['실제 별 109,401개', '109,401 real stars'],
    ),
    line(
      95,
      3,
      ['당신이 본 거의 모든 별', 'Nearly every star you’ve ever seen'],
      [
        '맑은 밤하늘의 별이 거의 다 이 작은 자리에 있습니다. 우리의 전파는 이 안으로 100광년쯤 나아갔습니다.',
        'Look up on a clear night and almost all of it is in this little patch. Our radio signals have only got about 100 light years into it.',
      ],
      ['실제 별 109,401개', '109,401 real stars'],
    ),
    line(
      101,
      3,
      ['우리 은하', 'The Milky Way'],
      [
        '별이 1천억에서 4천억 개, 행성도 그만큼은 있습니다. 그 가운데 하나에 우리가 떠나온 길이 있습니다.',
        '100 to 400 billion stars, and probably at least as many planets. One of them has our street on it.',
      ],
      [
        '상상도: NASA/JPL-Caltech/R. Hurt',
        'Artist’s impression: NASA/JPL-Caltech/R. Hurt',
      ],
    ),
    line(
      107,
      3,
      ['한 바퀴에 2억 3천만 년', 'One turn takes 230 million years'],
      [
        '태양이 지난번 이쪽에 있었을 때는 첫 공룡이 걷고 있었습니다.',
        'Last time our Sun was on this side of the galaxy, the first dinosaurs were walking about.',
      ],
      [
        '상상도: NASA/JPL-Caltech/R. Hurt',
        'Artist’s impression: NASA/JPL-Caltech/R. Hurt',
      ],
    ),
    line(
      113,
      4,
      ['우리 은하도 그저 하나', 'And ours is just one galaxy'],
      [
        '이 근처의 큰 은하는 우리 은하와 안드로메다 둘입니다. 먼 훗날 하나로 합쳐질지도 모릅니다.',
        'The Milky Way and Andromeda are the two big ones round here. They may merge in billions of years.',
      ],
      ['실제 자리', 'Real positions'],
    ),
    line(
      119,
      4,
      ['이제 점 하나가 은하 하나', 'Every dot is now a galaxy'],
      [
        '별이 아닙니다. 저마다 별 수백만, 수십억 개를 품은 은하입니다.',
        'Not a star. A galaxy, each with millions or billions of stars, where astronomers measured it to be.',
      ],
      ['2MASS · 슬론 탐사', '2MASS and Sloan surveys'],
    ),
    line(
      125,
      4,
      ['가장 큰 무늬', 'The biggest pattern there is'],
      [
        '은하는 수억 광년 길이의 실과 벽으로 모이고, 그 사이는 텅 비어 있습니다.',
        'Galaxies gather into threads and walls hundreds of millions of light years long, with huge empty spaces between.',
      ],
      ['슬론 탐사 · Milliquas', 'Sloan Digital Sky Survey · Milliquas'],
    ),
    line(
      131,
      4,
      ['볼 수 있는 모든 것', 'Everything we can see'],
      [
        '지름 930억 광년, 볼 수 있는 우주 전체입니다. 색은 가장 오래된 빛입니다. 안에는 은하가 수천억 개 있습니다.',
        'The whole observable universe, 93 billion light years across. The colours are the oldest light there is. Inside are hundreds of billions of galaxies.',
      ],
      ['ESA · 플랑크 협력단', 'ESA and the Planck Collaboration'],
    ),
    line(
      143,
      4,
      ['이제 하나만 골라 봅니다', 'Now pick just one'],
      ['그 많은 은하 가운데 단 하나.', 'One galaxy, out of all of them.'],
    ),
    line(
      149,
      3,
      ['안드로메다', 'Andromeda'],
      [
        '별이 1조 개쯤, 우리 은하의 두세 배입니다. 행성도 1조 개는 될 것입니다.',
        'About a trillion stars, two or three times as many as ours. That’s a trillion planets or more, in this one galaxy.',
      ],
      ['사진: Adam Evans, CC BY 2.0', 'Photograph: Adam Evans, CC BY 2.0'],
    ),
    line(
      155,
      3,
      ['거기 누가 있나요?', 'Is anyone there?'],
      [
        '행성 백만 개에 하나만 누가 살아도 이 은하에만 백만 세계입니다. 이 빛은 사람이 생기기 전, 250만 년 전에 떠났습니다.',
        'If only one planet in a million had somebody on it, that would be a million worlds here alone. This light left 2.5 million years ago, before there were any humans to see it.',
      ],
      ['사진: Adam Evans, CC BY 2.0', 'Photograph: Adam Evans, CC BY 2.0'],
    ),
    line(
      167,
      3,
      ['집이 가까워집니다', 'Home again, nearly'],
      [
        '우리 은하로 돌아와, 오리온의 허리띠 아래 얼룩처럼 보이는 구름으로 갑니다.',
        'Back into the Milky Way, to a cloud you can see without a telescope, as a smudge below Orion’s Belt.',
      ],
    ),
    line(
      173,
      3,
      ['오리온 성운', 'The Orion Nebula'],
      [
        '별은 이런 곳에서 태어납니다. 갓 태어난 태양 수천 개가 자기를 만든 기체를 밝히고 있습니다.',
        'This is where stars come from: thousands of newborn suns, lighting up the gas they were made from.',
      ],
      [
        '사진: ESO/G. Beccari, CC BY 4.0 · 깊이는 어림',
        'Picture: ESO/G. Beccari, CC BY 4.0 · depth is our estimate',
      ],
    ),
    line(
      179,
      3,
      ['지금 만들어지는 새 세계', 'New worlds, being made now'],
      [
        '이 안의 어린 별 180개쯤이 행성이 될 먼지 원반을 두르고 있습니다. 태양과 지구도 이런 구름에서 시작했을 것입니다.',
        'About 180 young stars in here have discs of dust round them: planets in the making. The Sun and Earth probably began in a cloud like this.',
      ],
      [
        '사진: ESO/G. Beccari, CC BY 4.0 · 깊이는 어림',
        'Picture: ESO/G. Beccari, CC BY 4.0 · depth is our estimate',
      ],
    ),
    line(
      185,
      5,
      ['그리고 여기', 'And then there’s this one'],
      [
        '그 모두를 지나, 누군가 있다고 확실히 아는 단 한 곳으로 돌아갑니다.',
        'Back past all of it, to the only place where we know for certain that anyone is.',
      ],
    ),
  ]
}

export const chapterAt = (chapters: readonly Chapter[], t: number) =>
  Math.max(0, chapters.filter((chapter) => t >= chapter.at).length - 1)

/** 땅에서의 높이(m). 시각 → 높이의 로그를 부드럽게 이음 */
const HEIGHTS: readonly [number, number][] = [
  [4, 150],
  [8, 430],
  [14, 2500],
  [20, 13000],
  [26, 104000],
  [32, 945000],
  [38, 6.62e6],
  [44, 9.75e6],
  [50, 1.46e7],
]
/** 3D 지구로 완전히 넘어가는 높이 */
export const GROUND_TOP = 3.4e6

/** 점들을 지나며 꺾이지 않는 곡선(단조 에르미트)에서 값을 읽음 */
export function smoothTable(
  table: readonly [number, number][],
  t: number,
): number {
  if (t <= table[0][0]) return table[0][1]
  const last = table.length - 1
  if (t >= table[last][0]) return table[last][1]
  const i = table.findIndex(([at]) => at > t) - 1
  const slope = (k: number) =>
    (table[k + 1][1] - table[k][1]) / (table[k + 1][0] - table[k][0])
  const tangent = (k: number) => {
    if (k === 0 || k === last) return k ? slope(last - 1) : slope(0)
    const [a, b] = [slope(k - 1), slope(k)]
    // 방향이 바뀌는 점에서는 멈춤, 아니면 조화 평균이라 지나치지 않음
    return a * b <= 0 ? 0 : (2 * a * b) / (a + b)
  }
  const h = table[i + 1][0] - table[i][0]
  const u = (t - table[i][0]) / h
  return (
    table[i][1] * (1 + 2 * u) * (1 - u) ** 2 +
    table[i + 1][1] * u * u * (3 - 2 * u) +
    h * (tangent(i) * u * (1 - u) ** 2 - tangent(i + 1) * u * u * (1 - u))
  )
}

export const heightAt = (t: number) =>
  Math.exp(
    smoothTable(
      HEIGHTS.map(([at, h]) => [at, Math.log(h)]),
      t,
    ),
  )

export interface Pose {
  target: Vec3
  distance: number
  way: Vec3
  up: Vec3
  calm: boolean
}

interface Shot {
  t: number
  /** 바라보는 곳에서의 거리(파섹) */
  d: number
  target: Vec3
  way: Vec3
  up: Vec3
}

const mix = (a: Vec3, b: Vec3, t: number): Vec3 => [
  lerp(a[0], b[0], t),
  lerp(a[1], b[1], t),
  lerp(a[2], b[2], t),
]
const spin = (v: Vec3, axis: Vec3, angle: number): Vec3 =>
  add(
    add(scale(v, Math.cos(angle)), scale(cross(axis, v), Math.sin(angle))),
    scale(axis, dot(axis, v) * (1 - Math.cos(angle))),
  )

/** 그 시각 지구 위 도시의 머리 위 방향과 북쪽 */
export function cityFrame(city: City, jd: number): { up: Vec3; north: Vec3 } {
  const turn = (((jd - 2451545) / 0.99727) % 1) * 360
  const up = sphericalToCartesian(city.lon + turn, city.lat)
  return { up, north: sphericalToCartesian(city.lon + turn, city.lat + 90) }
}

/** 그 도시가 오전 늦은 때가 되는 오늘의 시각: 떠날 때도 돌아올 때도 낮이 보이게 */
export function daytimeFor(city: City, jd: number): number {
  const earth = planetById('earth')
  if (!earth) return jd
  let best = jd
  let most = -2
  for (let hour = -12; hour < 12; hour += 0.5) {
    const at = jd + hour / 24
    const sun = normalize(scale(planetPosition(earth, at), -1))
    const { up, north } = cityFrame(city, at)
    // 해가 남동쪽에 높이 뜬 때가 가장 좋음
    const score = dot(sun, up) - 0.35 * dot(sun, cross(up, north))
    if (score <= most) continue
    most = score
    best = at
  }
  return best
}

/** 영상 한 편의 카메라. places는 안드로메다·오리온의 자리 */
export function makeFilm(
  city: City,
  jd: number,
  places: { m31: Vec3; orion: Vec3 },
) {
  const find = (id: string) => {
    const planet = planetById(id)
    return planet ? planetPosition(planet, jd) : ([0, 0, 0] satisfies Vec3)
  }
  const earth = find('earth')
  const moonWay = normalize(sub(find('moon'), earth))
  const moonGap = length(sub(find('moon'), earth))
  const radius = 6371 * KM
  const { up, north } = cityFrame(city, jd)
  const pole: Vec3 = [0, 0, 1]
  // 달 바로 옆을 스쳐 지나가도록 4,600km쯤 비켜섬
  const pastMoon = normalize(
    add(moonWay, scale(normalize(cross(moonWay, pole)), 0.012)),
  )
  const tilted = (az: number, el: number) => headingVector({ az, el })
  const ecliptic: Vec3 = [0, -0.39777, 0.91748]
  const aboveSun = normalize(
    add(scale(normalize(earth), 0.55), scale(ecliptic, 0.8)),
  )
  const orionBack = normalize(scale(places.orion, -1))
  const m31Back = normalize(scale(places.m31, -1))
  const sun: Vec3 = [0, 0, 0]
  const night = (angle: number) => spin(up, pole, angle)
  const shots: Shot[] = [
    { t: 30, d: radius + 5e5 * 0.001 * KM, target: earth, way: up, up: north },
    { t: 38, d: radius + 6620 * KM, target: earth, way: up, up: north },
    { t: 44, d: radius + 9750 * KM, target: earth, way: night(0.9), up: pole },
    { t: 51, d: radius + 14600 * KM, target: earth, way: night(2.6), up: pole },
    { t: 57, d: moonGap * 1.035, target: earth, way: pastMoon, up: pole },
    { t: 63, d: moonGap * 1.13, target: earth, way: pastMoon, up: pole },
    {
      t: 68,
      d: 1.67e8 * KM,
      target: mix(earth, sun, 0.5),
      way: aboveSun,
      up: ecliptic,
    },
    { t: 74, d: 9.12e9 * KM, target: sun, way: aboveSun, up: ecliptic },
    {
      t: 80,
      d: 3.78e10 * KM,
      target: sun,
      way: tilted(0.6, 0.5),
      up: GALAXY_UP,
    },
    { t: 86, d: 12.2 * LY, target: sun, way: tilted(0.9, 0.35), up: GALAXY_UP },
    { t: 92, d: 198 * LY, target: sun, way: tilted(1.2, 0.35), up: GALAXY_UP },
    { t: 98, d: 16300 * LY, target: sun, way: tilted(1.5, 0.5), up: GALAXY_UP },
    {
      t: 104,
      d: 137000 * LY,
      target: GALAXY_CENTER,
      way: tilted(1.9, 0.6),
      up: GALAXY_UP,
    },
    {
      t: 110,
      d: 409000 * LY,
      target: GALAXY_CENTER,
      way: tilted(2.5, 0.45),
      up: GALAXY_UP,
    },
    {
      t: 116,
      d: 4.9e6 * LY,
      target: scale(places.m31, 0.4),
      way: tilted(2.9, 0.35),
      up: GALAXY_UP,
    },
    {
      t: 122,
      d: 6.12e8 * LY,
      target: [0, 0, 0],
      way: tilted(2.5, 0.35),
      up: GALAXY_UP,
    },
    {
      t: 128,
      d: 3.44e9 * LY,
      target: START.target,
      way: tilted(2.2, 0.35),
      up: GALAXY_UP,
    },
    {
      t: 134,
      d: 1.24e11 * LY,
      target: [0, 0, 0],
      way: tilted(2.4, 0.3),
      up: GALAXY_UP,
    },
    {
      t: 141,
      d: 1.44e11 * LY,
      target: [0, 0, 0],
      way: tilted(2.9, 0.25),
      up: GALAXY_UP,
    },
    {
      t: 146,
      d: 6e6 * LY,
      target: places.m31,
      way: normalize(add(m31Back, scale(GALAXY_UP, 0.5))),
      up: GALAXY_UP,
    },
    {
      t: 151,
      d: 1.7e5 * LY,
      target: places.m31,
      way: normalize(add(m31Back, scale(GALAXY_UP, 0.35))),
      up: GALAXY_UP,
    },
    {
      t: 163,
      d: 1.3e5 * LY,
      target: places.m31,
      way: normalize(add(m31Back, scale(GALAXY_UP, -0.15))),
      up: GALAXY_UP,
    },
    // 먼 곳끼리 옮길 때는 먼저 물러나 두 곳이 한 화면에 들어온 뒤 다가감
    {
      t: 165.5,
      d: 5.5e6 * LY,
      target: mix(places.m31, places.orion, 0.5),
      way: normalize(add(m31Back, scale(GALAXY_UP, 0.1))),
      up: GALAXY_UP,
    },
    {
      t: 169,
      d: 3400 * LY,
      target: places.orion,
      way: normalize(add(orionBack, scale(GALAXY_UP, 0.25))),
      up: GALAXY_UP,
    },
    {
      t: 175,
      d: 34 * LY,
      target: places.orion,
      way: normalize(add(orionBack, scale(GALAXY_UP, 0.12))),
      up: GALAXY_UP,
    },
    {
      t: 186,
      d: 22 * LY,
      target: places.orion,
      way: normalize(add(orionBack, scale(GALAXY_UP, -0.18))),
      up: GALAXY_UP,
    },
    {
      t: 188.5,
      d: 2600 * LY,
      target: mix(places.orion, earth, 0.5),
      way: orionBack,
      up: GALAXY_UP,
    },
    { t: 191, d: 0.02 * LY, target: earth, way: orionBack, up: GALAXY_UP },
    { t: 196, d: 2.75 * radius, target: earth, way: up, up: north },
  ]
  const distances: [number, number][] = shots.map((shot) => [
    shot.t,
    Math.log(shot.d),
  ])

  const poseAt = (t: number): Pose => {
    const now = clamp(t, shots[0].t, FILM_SECONDS)
    const i = Math.max(
      0,
      Math.min(
        shots.length - 2,
        shots.filter((shot) => shot.t <= now).length - 1,
      ),
    )
    const [a, b] = [shots[i], shots[i + 1]]
    const distance = Math.exp(smoothTable(distances, now))
    const u = clamp((now - a.t) / (b.t - a.t), 0, 1)
    // 바라보는 곳은 거리가 커지는(또는 작아지는) 만큼만 옮겨 화면이 튀지 않게
    const share = a.d === b.d ? u : clamp((distance - a.d) / (b.d - a.d), 0, 1)
    const turn = smoothstep(0, 1, u)
    return {
      target: mix(a.target, b.target, share),
      distance,
      way: normalize(mix(a.way, b.way, turn)),
      up: normalize(mix(a.up, b.up, turn)),
      calm: now > 30 && now < 66,
    }
  }

  /** 화면에 적는 "떠나온 길에서 얼마나" (파섹) */
  const awayAt = (t: number): number => {
    if (t < 4) return 0
    if (t < 50) return (heightAt(t) / 1000) * KM
    const pose = poseAt(t)
    const camera = add(pose.target, scale(pose.way, pose.distance))
    return length(sub(camera, add(earth, scale(up, radius))))
  }
  return { poseAt, awayAt, earth, up }
}
