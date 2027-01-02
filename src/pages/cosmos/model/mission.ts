/**
 * 날씨 지구본(TerraNova)과 우주 지도를 오가는 미션의 우주 쪽 줄거리입니다.
 * 이야기는 지어냈지만 빛이 오는 시간, 거리, 돌아오는 데 걸리는 날은 실제 값에 맞췄습니다.
 * 두 사이트는 주소에 담은 값(mission, run)으로 이어지고, 가장 좋은 점수는 같은 저장소(localStorage)에 남깁니다.
 */
import { both } from '@/shared/i18n'
import type { Text } from '@/shared/i18n'
import { scale } from '@/shared/lib'
import { landedAt } from './data'
import type { Catalog } from './data'
import type { CraftInfo, Thing } from './things'
import { KM } from './units'

export type MissionId = 'rescue'

/** 단서를 보고 지도에서 찾는 걸음. 틀릴 때마다 단서가 하나씩 늘고 점수가 깎임 */
interface FindStep {
  kind: 'find'
  title: Text
  story: Text
  clues: readonly Text[]
  /** 찾을 것의 이름(Thing.key) */
  answer: string
  /** 우주선도 이름표로 보여야 찾을 수 있는지 */
  craft?: boolean
  found: Text
}
/** 셋 가운데 하나를 고르는 걸음 */
interface AskStep {
  kind: 'ask'
  title: Text
  story: Text
  options: readonly {
    id: string
    name: Text
    note: Text
    points: number
    /** 지구에 닿기까지 걸리는 시간 */
    hours: number
  }[]
}
export type Step = FindStep | AskStep

/** 한 판. ship은 찾고 나서 그 곁에 그릴 우주선의 자리 */
export interface Case {
  id: string
  steps: readonly Step[]
  leave: Text
  ship?: { on: NonNullable<CraftInfo['on']> } | { near: string }
}

export interface Mission {
  id: MissionId
  name: Text
  lead: Text
  /** 시작할 때마다 하나를 뽑는 판 */
  cases: readonly Case[]
}

/** 틀린 횟수에 따른 찾기 점수 */
const FIND_POINTS = [20, 14, 8, 2] as const
export const findPoints = (wrong: number) =>
  FIND_POINTS[Math.min(wrong, FIND_POINTS.length - 1)]

const days = (hours: number) => {
  const n = Math.round((hours / 24) * 2) / 2
  return hours < 48
    ? both(`${hours}시간`, `${hours} hours`)
    : both(`${n}일`, `${n} days`)
}

/** 돌아오는 길 셋: 빠를수록 산소는 남지만 세게 떨어져, 잔잔한 바다라야 함. 견디는 바람과 파도는 TerraNova가 셈함 */
function ways(fast: number, steady: number, slow: number): AskStep {
  const way = (
    id: string,
    hours: number,
    points: number,
    ko: [string, string],
    en: [string, string],
  ) => ({
    id,
    hours,
    points,
    name: both(`${ko[0]} · ${days(hours).ko}`, `${en[0]} · ${days(hours).en}`),
    note: both(ko[1], en[1]),
  })
  return {
    kind: 'ask',
    title: both('돌아올 길 고르기', 'Choose the way home'),
    story: both(
      '엔진은 한 번만 켤 수 있습니다. 빨리 올수록 산소가 남지만 대기에 더 세게 부딪혀, 낙하산이 견딜 바람과 파도가 작아집니다.',
      'The engine will fire only once. A faster trip saves oxygen but hits the air harder, so the parachutes can take less wind and smaller waves.',
    ),
    options: [
      way(
        'fast',
        fast,
        10,
        [
          '곧장 오기',
          '산소 넉넉함. 바람 8m/s, 파도 1.5m까지 견딤. 적도에서 30도 안에 내림',
        ],
        [
          'Straight home',
          'Plenty of oxygen. Takes 8 m/s of wind and 1.5 m waves. Lands within 30° of the equator',
        ],
      ),
      way(
        'steady',
        steady,
        6,
        [
          '크게 돌아 오기',
          '산소 빠듯함. 바람 10m/s, 파도 2m까지 견딤. 적도에서 40도 안에 내림',
        ],
        [
          'The long curve',
          'Oxygen is tight. Takes 10 m/s of wind and 2 m waves. Lands within 40° of the equator',
        ],
      ),
      way(
        'slow',
        slow,
        2,
        [
          '공기를 스치며 느려지기',
          '산소가 거의 바닥남. 바람 12m/s, 파도 2.5m까지 견딤. 적도에서 50도 안에 내림',
        ],
        [
          'Skim the air to slow down',
          'Almost no oxygen left. Takes 12 m/s of wind and 2.5 m waves. Lands within 50° of the equator',
        ],
      ),
    ],
  }
}

const RESCUE = {
  title: both('구조 신호 찾기', 'Find the distress call'),
  story: both(
    '화물을 나르던 귀환선 새벽 7호가 멈췄습니다. 세 사람이 타고 있고 산소는 며칠 치뿐입니다. 단서를 읽고 지도에서 그곳을 누르거나 찾기로 찾아가세요.',
    'The return ship Dawn 7 has gone quiet with three people aboard and a few days of oxygen. Read the clue, then click the place on the map or search for it.',
  ),
}
const LEAVE = both(
  '길을 잡았습니다. 이제 내릴 바다가 필요합니다. 날씨 지구본에서 실제 예보를 읽고 귀환선이 떨어질 자리와 시각을 정하세요.',
  'The course is set. Now it needs somewhere to come down. On the weather globe, read the real forecast and choose the sea and the hour.',
)

export const MISSIONS: readonly Mission[] = [
  {
    id: 'rescue',
    name: both('귀환선 구조', 'Bring Dawn 7 home'),
    lead: both(
      '멈춘 우주선을 찾아 돌아올 길을 잡고, 실제 예보를 읽어 잔잔한 바다에 내립니다.',
      'Find a stranded ship, set its course, and read the real forecast to land it on a calm sea.',
    ),
    cases: [
      {
        id: 'moon',
        leave: LEAVE,
        ship: { on: { body: 'moon', lat: 12, lon: 40, km: 900 } },
        steps: [
          {
            ...RESCUE,
            kind: 'find',
            clues: [
              both(
                '우리가 부르면 대답이 2.6초 뒤에 옵니다. 신호가 가는 데 1.3초, 오는 데 1.3초입니다.',
                'When we call, the answer comes 2.6 seconds later: 1.3 seconds out, 1.3 seconds back.',
              ),
              both(
                '창밖의 땅에는 공기가 없고, 지구는 하늘의 늘 같은 자리에 떠 있다고 합니다.',
                'They say the ground outside has no air, and Earth never moves in the sky.',
              ),
              both(
                '지구 밖에서 사람이 발자국을 남긴 단 한 곳입니다.',
                'It is the only place beyond Earth where people have left footprints.',
              ),
            ],
            answer: 'planet:moon',
            found: both(
              '찾았습니다. 새벽 7호가 달을 900km 높이에서 돌고 있습니다.',
              'Found it. Dawn 7 is circling the Moon, 900 km up.',
            ),
          },
          ways(60, 90, 126),
        ],
      },
      {
        id: 'webb',
        leave: LEAVE,
        ship: { near: 'craft:jwst' },
        steps: [
          {
            ...RESCUE,
            kind: 'find',
            craft: true,
            clues: [
              both(
                '우리가 부르면 대답이 10초쯤 뒤에 옵니다. 달보다 네 배 멉니다.',
                'When we call, the answer takes about 10 seconds. That is four times as far as the Moon.',
              ),
              both(
                '해와 지구를 잇는 줄에서 지구 너머, 해와 지구가 늘 같은 쪽에 보이는 곳이라고 합니다.',
                'They are beyond Earth on the line from the Sun, where the Sun and Earth always sit on the same side.',
              ),
              both(
                '곁에 금빛 거울 열여덟 장을 펼친 망원경이 있습니다. 2021년 성탄절에 떠난 망원경입니다.',
                'There is a telescope beside them with eighteen golden mirrors. It left Earth on Christmas Day 2021.',
              ),
            ],
            answer: 'craft:jwst',
            found: both(
              '찾았습니다. 새벽 7호가 제임스 웹 우주 망원경 곁에 떠 있습니다.',
              'Found it. Dawn 7 is drifting beside the James Webb Space Telescope.',
            ),
          },
          ways(108, 138, 168),
        ],
      },
      {
        id: 'hubble',
        leave: LEAVE,
        ship: { near: 'craft:hubble' },
        steps: [
          {
            ...RESCUE,
            kind: 'find',
            craft: true,
            clues: [
              both(
                '우리가 부르면 거의 바로 대답합니다. 아주 가까이 있는데, 45분마다 밤과 낮이 바뀐다고 합니다.',
                'When we call, they answer almost at once. They are very close, and day turns to night every 45 minutes.',
              ),
              both(
                '곁에 버스만 한 원통이 떠 있습니다. 우주 비행사들이 다섯 번 찾아가 고친 것입니다.',
                'A cylinder the size of a bus floats beside them. Astronauts visited it five times to repair it.',
              ),
              both(
                '1990년부터 지구 둘레에서 우주를 찍어 온, 천문학자의 이름을 딴 망원경입니다.',
                'It is the telescope, named after an astronomer, that has photographed space from Earth orbit since 1990.',
              ),
            ],
            answer: 'craft:hubble',
            found: both(
              '찾았습니다. 새벽 7호가 허블 우주 망원경 곁에 떠 있습니다.',
              'Found it. Dawn 7 is drifting beside the Hubble Space Telescope.',
            ),
          },
          ways(18, 36, 60),
        ],
      },
    ],
  },
]

export const missionById = (id: string | null) =>
  MISSIONS.find((mission) => mission.id === id)

/** 찾은 뒤 그 곁에 그릴 지어낸 우주선. 지도 목록에는 넣지 않음 */
export function shipOf(
  place: NonNullable<Case['ship']>,
  catalog: Catalog,
  now: () => number,
): Thing | undefined {
  const near =
    'near' in place
      ? catalog.craft.find((thing) => thing.key === place.near)
      : undefined
  const on = 'on' in place ? place.on : near?.craft?.on
  if (!on && !near) return undefined
  return {
    key: 'craft:dawn-7',
    id: 'dawn-7',
    kind: 'craft',
    name: both('귀환선 새벽 7호', 'Return ship Dawn 7'),
    // 곁의 것과 겹치지 않게: 둘레를 도는 것은 경도로, 아니면 해 쪽으로 비켜 둠
    at: on
      ? () => landedAt({ ...on, lon: on.lon + (near ? 14 : 0) }, now())
      : () => {
          const at = near?.at() ?? [0, 0, 0]
          return scale(at, 1 - (30000 * KM) / Math.max(1e-9, Math.hypot(...at)))
        },
    r: 4e-15,
    craft: {
      agency: '',
      year: 2027,
      group: '',
      shape: 'orbiter',
      on: on && { ...on, lon: on.lon + (near ? 14 : 0) },
      state: 'on',
      launch: '2027-01-01',
      stops: [],
      now: ['', ''],
      more: '',
    },
  }
}

/** 지구로 넘겨주는 값: 판, 고른 길, 닿기까지의 시간, 여기서 얻은 점수 */
export const passOn = (
  mission: MissionId,
  run: { id: string; way: string; hours: number; points: number },
) =>
  new URLSearchParams({
    from: 'cosmos',
    mission,
    run: [run.id, run.way, run.hours, run.points].join('.'),
  }).toString()

const BEST = 'terranova:missions'
/** 미션마다 가장 좋은 점수. TerraNova가 끝날 때 적어 둠 */
export function bestOf(id: MissionId): number | undefined {
  try {
    const saved: unknown = JSON.parse(localStorage.getItem(BEST) ?? '{}')
    const value: unknown =
      typeof saved === 'object' && saved !== null
        ? Reflect.get(saved, id)
        : undefined
    return typeof value === 'number' && value >= 0 && value <= 100
      ? value
      : undefined
  } catch {
    // 저장소가 막혔거나 깨졌으면 점수가 없는 것으로 봄
    return undefined
  }
}
