/**
 * 날씨 지구본(TerraNova)과 우주 지도를 오가는 미션의 우주 쪽 줄거리입니다.
 * 이야기는 지어냈지만 빛이 오는 시간, 거리, 돌아오는 데 걸리는 날은 실제 값에 맞췄습니다.
 * 두 사이트는 주소에 담은 값(mission, run)으로 이어지고, 가장 좋은 점수는 같은 저장소(localStorage)에 남깁니다.
 */
import { both } from '@/shared/i18n'
import type { Text } from '@/shared/i18n'
import { add, cross, normalize, scale } from '@/shared/lib'
import { landedAt } from './data'
import type { Catalog } from './data'
import type { CraftInfo, Thing } from './things'
import { AU, KM } from './units'

export type MissionId = 'rescue' | 'storm' | 'voyager' | 'asteroid'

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
export interface Option {
  id: string
  name: Text
  note?: Text
  points: number
  /** 고르면 지구로 넘겨줄 길과, 닿기까지 걸리는 시간 */
  carry?: { way: string; hours: number }
  /** 고른 뒤 들려줄 까닭. 없으면 바로 다음 걸음으로 */
  why?: Text
}
/** 셋 가운데 하나를 고르는 걸음 */
interface AskStep {
  kind: 'ask'
  title: Text
  story: Text
  /** 이 걸음이 시작되면 지도가 날아갈 곳(Thing.key). ship이면 이 판의 배나 소행성 */
  go?: string
  options: readonly Option[]
}
/** 지켜보는 걸음: 태양의 구름을 타고 지구까지 가거나(ride), 소행성을 밀어냄(strike) */
interface RideStep {
  kind: 'ride' | 'strike'
  title: Text
  story: Text
  done: Text
}
export type Step = FindStep | AskStep | RideStep

/** 한 판. ship은 찾고 나서 그 곁에 그릴 우주선의 자리 */
export interface Case {
  id: string
  steps: readonly Step[]
  leave: Text
  /** 우주에서 끝나는 미션: 떠나는 대신 점수와 이 글을 보임 */
  ending?: Text
  /** 고르기가 정하지 않을 때 지구로 넘겨줄 길과 시간 */
  carry?: { way: string; hours: number }
  ship?:
    | { on: NonNullable<CraftInfo['on']> }
    | { near: string }
    /** 지구에서 그만큼(AU) 떨어진 소행성 */
    | { rock: Text; away: number }
}

export interface Mission {
  id: MissionId
  name: Text
  lead: Text
  /** 지구에서 시작하는 미션이면 먼저 넘길 값. 돌아온 뒤 cases가 이어짐 */
  depart?: { way: string; hours: number }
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
    carry: { way: id, hours },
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

/** 태양 폭풍의 한 판: 속도에서 닿는 시간이 나오고, 넓게 퍼진 구름을 그린 두 사진으로 지구로 오는 것을 가림 */
function storm(
  id: string,
  /** 구름의 빠르기(km/s)와 지구에 미치는 세기(Kp) */
  speed: number,
  kp: 7 | 8 | 9,
  /** 지구로 오는 구름의 차례(0~2). 판마다 자리가 다르게 */
  right: 0 | 1 | 2,
): Case {
  const hours = Math.round(1.496e8 / speed / 3600)
  /** 한 시간에 간 거리(만 km) */
  const perHour = Math.round((speed * 3600) / 1e5) * 10
  const halo: Option = {
    id: 'middle',
    name: both('한가운데에서 터진 것', 'The one from the middle of the disc'),
    note: both(
      '구름이 해를 고리처럼 빙 두르며 커짐',
      'The cloud grows as a ring all round the Sun',
    ),
    points: 12,
    why: both(
      '맞습니다. 우리 쪽으로 곧장 오는 구름은 해를 빙 두른 고리로 보입니다. 천문학자는 헤일로라고 부릅니다.',
      'Right. A cloud coming straight at us looks like a ring round the Sun. Astronomers call it a halo.',
    ),
  }
  const miss = both(
    '그 구름은 옆으로 지나갑니다. 우리에게 오는 것은 해를 고리처럼 빙 두르며 커지는 구름입니다.',
    'That one passes us by. The cloud coming for us is the one that grows as a ring round the Sun.',
  )
  const others: Option[] = [
    {
      id: 'left',
      name: both('왼쪽 가장자리에서 터진 것', 'The one from the left edge'),
      note: both(
        '구름이 왼쪽으로만 멀리 뻗어 나감',
        'The cloud stretches far out to the left',
      ),
      points: 4,
      why: miss,
    },
    {
      id: 'right',
      name: both('오른쪽 가장자리에서 터진 것', 'The one from the right edge'),
      note: both(
        '셋 가운데 가장 밝고 오른쪽으로 부채처럼 펴짐',
        'The brightest of the three, fanning out to the right',
      ),
      points: 2,
      why: miss,
    },
  ]
  const clouds = [...others]
  clouds.splice(right, 0, halo)
  const when = (n: number, points: number, why: Text): Option => ({
    id: `h${n}`,
    name: both(`${n}시간 뒤`, `In ${n} hours`),
    points,
    why,
  })
  const sum = both(
    `1억 5천만을 ${perHour}만으로 나누면 ${hours}시간쯤입니다.`,
    `150 million divided by ${(perHour / 100).toFixed(1)} million is about ${hours} hours.`,
  )
  const times = [
    when(hours, 12, both(`맞습니다. ${sum.ko}`, `Right. ${sum.en}`)),
    when(
      Math.round(hours * 2.4),
      4,
      both(`그보다 빨리 옵니다. ${sum.ko}`, `Sooner than that. ${sum.en}`),
    ),
    {
      id: 'light',
      name: both('8분 20초 뒤', 'In 8 minutes 20 seconds'),
      points: 0,
      why: both(
        `그것은 빛이 오는 시간입니다. 폭발은 그만큼 뒤에 보이지만, 구름은 훨씬 느립니다. ${sum.ko}`,
        `That is how long light takes. We see the flash then, but the cloud is far slower. ${sum.en}`,
      ),
    },
  ]
  // 답이 늘 맨 위에 오지 않게
  const turned = [...times.slice(3 - right), ...times.slice(0, 3 - right)]
  return {
    id,
    carry: { way: `k${kp}`, hours },
    leave: both(
      `폭풍은 ${hours}시간 뒤 지구에 닿습니다. 날씨 지구본에서 경보를 낼 도시를 고르고, 실제 구름 예보를 읽어 오로라를 볼 자리를 찾으세요.`,
      `The storm arrives in ${hours} hours. On the weather globe, choose which cities to warn and read the real cloud forecast to find where to watch the aurora.`,
    ),
    steps: [
      {
        kind: 'ask',
        go: 'sun',
        title: both('지구로 오는 구름 고르기', 'Spot the one heading for us'),
        story: both(
          '태양의 세 곳이 거의 한꺼번에 터졌습니다. 뜨거운 구름 셋 가운데 하나만 지구로 옵니다. 관측선이 본 모습을 읽고 골라 보세요.',
          'Three places on the Sun have erupted almost at once. Only one of the three clouds is coming to Earth. Read what the observatory saw and choose.',
        ),
        options: clouds,
      },
      {
        kind: 'ask',
        title: both('닿는 때 셈하기', 'Work out when it arrives'),
        story: both(
          `한 시간 사이에 찍은 두 사진에서 구름 앞머리가 ${perHour}만 km 나아갔습니다. 지구까지는 1억 5천만 km입니다. 언제 닿을까요?`,
          `In two pictures an hour apart, the front of the cloud moved ${(perHour / 100).toFixed(1)} million km. Earth is 150 million km away. When does it arrive?`,
        ),
        options: turned,
      },
      {
        kind: 'ride',
        title: both('구름을 따라 지구로', 'Ride the cloud to Earth'),
        story: both(
          '해를 떠난 구름이 부풀며 지구로 갑니다. 뒤에서 따라갑니다.',
          'The cloud swells as it leaves the Sun. You are right behind it.',
        ),
        done: both(
          '구름이 지구를 덮쳤습니다. 이제 지구의 자기장이 흔들리고, 극지방의 하늘이 빛나기 시작합니다.',
          'The cloud has reached Earth. Its magnetic field is starting to shake, and the polar skies are lighting up.',
        ),
      },
    ],
  }
}

/** 소행성 막기의 한 판: 크기와 남은 해에 따라 맞는 방법이 다르고, 떨어져 나온 조각이 지구의 어느 곳으로 감 */
function asteroid(
  id: string,
  name: string,
  /** 지름(m)과 남은 해 */
  size: number,
  years: number,
  makeup: [string, string],
  best: 'hit' | 'pull' | 'blast',
  why: [string, string],
  /** 조각이 터지는 곳. TerraNova의 SITES와 같은 이름 */
  site: { id: string; name: [string, string]; hours: number },
): Case {
  const way = (
    key: 'hit' | 'pull' | 'blast',
    title: [string, string],
    note: [string, string],
  ): Option => ({
    id: key,
    name: both(...title),
    note: both(...note),
    points: key === best ? 12 : 4,
    why: both(
      key === best ? `맞습니다. ${why[0]}` : why[0],
      key === best ? `Right. ${why[1]}` : why[1],
    ),
  })
  const push = both(
    '궤도에서는 나아가는 쪽으로 민 것이 해마다 쌓입니다. 초속 1cm만 바꿔도 10년이면 1만 km가 벌어져 지구를 비켜 갑니다. 해에 가까이 지날 때가 가장 잘 듣습니다.',
    'In orbit, a push along the direction of travel adds up year after year. Just 1 cm a second becomes 10,000 km in ten years, enough to miss Earth. It works best when passing close to the Sun.',
  )
  return {
    id,
    ship: { rock: both(`소행성 ${name}`, `Asteroid ${name}`), away: 0.22 },
    carry: { way: site.id, hours: site.hours },
    leave: both(
      `조각은 ${site.hours}시간 뒤 ${site.name[0]} 하늘에서 터집니다. 사는 사람은 거의 없지만 먼지가 바람을 타고 퍼집니다. 날씨 지구본에서 실제 바람을 읽어 먼지가 어디로 갈지 맞혀 보세요.`,
      `In ${site.hours} hours the fragment will burst over ${site.name[1]}. Hardly anyone lives there, but the dust will ride the wind. On the weather globe, read the real wind and work out where it goes.`,
    ),
    steps: [
      {
        kind: 'ask',
        go: 'ship',
        title: both('어떻게 밀까요?', 'How do you push it?'),
        story: both(
          `소행성 ${name}이 ${years}년 뒤 지구에 부딪힙니다. 지름 ${size}m, ${makeup[0]}. 방법을 고르세요.`,
          `Asteroid ${name} will hit Earth in ${years} years. It is ${size} m across, ${makeup[1]}. Choose how to stop it.`,
        ),
        options: [
          way(
            'hit',
            ['우주선을 부딪히기', 'Ram it with a spacecraft'],
            [
              '초속 6km로 부딪혀 한 번에 밀어냄. 2022년에 성공한 방법',
              'One hard shove at 6 km a second. It worked in 2022',
            ],
          ),
          way(
            'pull',
            ['곁에서 중력으로 끌기', 'Tow it with gravity'],
            [
              '무거운 우주선이 곁에 머물며 아주 조금씩 끔. 부서질 걱정이 없지만 느림',
              'A heavy craft hovers beside it and tugs ever so gently. No risk of breakup, but slow',
            ],
          ),
          way(
            'blast',
            ['곁에서 핵폭발 일으키기', 'Set off a nuclear blast nearby'],
            [
              '겉면을 끓여 그 힘으로 밀어냄. 가장 세지만 마지막 수단',
              'Boils its surface so the jet pushes it. The strongest way, and the last resort',
            ],
          ),
        ],
      },
      {
        kind: 'ask',
        title: both('언제, 어느 쪽으로?', 'When, and which way?'),
        story: both(
          '같은 힘이라도 미는 때와 방향에 따라 빗나가는 거리가 크게 달라집니다.',
          'The same push can move it a little or a lot, depending on when and which way.',
        ),
        options: [
          {
            id: 'late',
            name: both(
              '지구에 다 왔을 때 옆으로',
              'Sideways, when it is almost here',
            ),
            points: 0,
            why: push,
          },
          {
            id: 'near',
            name: both(
              '해에 가장 가까울 때 나아가는 쪽으로',
              'Along its path, when closest to the Sun',
            ),
            points: 12,
            why: push,
          },
          {
            id: 'far',
            name: both(
              '해에서 가장 멀 때 옆으로',
              'Sideways, when farthest from the Sun',
            ),
            points: 4,
            why: push,
          },
        ],
      },
      {
        kind: 'strike',
        title: both('밀어내는 중', 'Pushing'),
        story: both('충격이 소행성에 닿았습니다.', 'The push has landed.'),
        done: both(
          `${name}은 지구를 비켜 갑니다. 그런데 지름 20m쯤 되는 조각 하나가 떨어져 나와 지구로 가고 있습니다.`,
          `${name} will miss Earth. But a piece about 20 m across has broken off and is still coming.`,
        ),
      },
    ],
  }
}

/** 보이저 2호가 들른 행성 하나: 그곳에서 알아낸 것을 묻고 까닭을 들려줌 */
function flyby(
  planet: string,
  title: [string, string],
  story: [string, string],
  /** 첫째가 맞는 답. 화면에서는 right 자리로 옮김 */
  answers: readonly [[string, string], [string, string], [string, string]],
  why: [string, string],
  right: 0 | 1 | 2,
): AskStep {
  const options = answers.map((name, i): Option => ({
    id: `${planet}-${i}`,
    name: both(...name),
    points: i === 0 ? 12 : 3,
    why: both(
      i === 0 ? `맞습니다. ${why[0]}` : why[0],
      i === 0 ? `Right. ${why[1]}` : why[1],
    ),
  }))
  const [answer, ...others] = options
  others.splice(right, 0, answer)
  return {
    kind: 'ask',
    go: `planet:${planet}`,
    title: both(...title),
    story: both(...story),
    options: others,
  }
}

const VOYAGE: Case = {
  id: 'launch',
  leave: both('', ''),
  ending: both(
    '보이저 2호는 지금도 초속 15km로 멀어지며 신호를 보냅니다. 약 4만 년 뒤에는 다른 별 곁을 지나갑니다. 여기서 본 지구는 너무 작아 보이지 않습니다. 우리가 아는 모두가 그곳에 있습니다.',
    'Voyager 2 is still sending its signal as it leaves at 15 km a second. In about 40,000 years it will pass near another star. From here Earth is too small to see. Everyone we know is there.',
  ),
  steps: [
    flyby(
      'jupiter',
      ['1979년 7월 9일, 목성', '9 July 1979, Jupiter'],
      [
        '떠난 지 23개월, 목성을 스칩니다. 목성은 보이저 2호에게 무엇을 주었을까요?',
        'Twenty-three months out, it sweeps past Jupiter. What did Jupiter give Voyager 2?',
      ],
      [
        ['더 빠른 속도', 'More speed'],
        ['새 연료', 'Fresh fuel'],
        ['햇빛을 모은 전기', 'Power from sunlight'],
      ],
      [
        '행성의 중력에 끌려 돌아 나오면 행성이 태양을 도는 빠르기를 조금 얻습니다. 그래서 연료 없이도 토성까지 갈 수 있었습니다.',
        'Swinging through a planet’s gravity borrows a little of its speed round the Sun. That carried it on to Saturn with no extra fuel.',
      ],
      1,
    ),
    flyby(
      'saturn',
      ['1981년 8월 26일, 토성', '26 August 1981, Saturn'],
      [
        '고리를 가까이서 찍습니다. 저 넓은 고리는 무엇으로 이루어졌을까요?',
        'It photographs the rings up close. What are those wide rings made of?',
      ],
      [
        ['수많은 얼음 조각', 'Countless pieces of ice'],
        ['단단한 바위 판', 'A solid sheet of rock'],
        ['빛나는 기체', 'Glowing gas'],
      ],
      [
        '모래알만 한 것부터 집채만 한 것까지, 거의 물 얼음입니다. 너비는 27만 km가 넘지만 두께는 대부분 몇십 m뿐입니다.',
        'They are almost all water ice, from grains of sand to pieces as big as a house. The rings are over 270,000 km across, yet mostly only tens of metres thick.',
      ],
      2,
    ),
    flyby(
      'uranus',
      ['1986년 1월 24일, 천왕성', '24 January 1986, Uranus'],
      [
        '천왕성을 가까이서 본 탐사선은 지금까지 보이저 2호뿐입니다. 천왕성은 무엇이 남다를까요?',
        'No other probe has ever seen Uranus up close. What sets it apart?',
      ],
      [
        ['옆으로 누워서 돔', 'It spins on its side'],
        ['스스로 빛을 냄', 'It makes its own light'],
        ['달이 하나도 없음', 'It has no moons'],
      ],
      [
        '자전축이 98도나 기울어 구르듯 태양을 돕니다. 그래서 극지방은 42년 동안 낮, 42년 동안 밤입니다.',
        'Its axis is tipped by 98 degrees, so it rolls round the Sun. Each pole gets 42 years of day, then 42 years of night.',
      ],
      0,
    ),
    flyby(
      'neptune',
      ['1989년 8월 25일, 해왕성', '25 August 1989, Neptune'],
      [
        '마지막 행성입니다. 햇빛이 지구의 900분의 1뿐인 이곳에서 무엇을 만났을까요?',
        'The last planet. Sunlight here is 900 times weaker than on Earth. What did it find?',
      ],
      [
        ['태양계에서 가장 빠른 바람', 'The fastest winds in the Solar System'],
        ['바람 한 점 없는 고요', 'Perfect stillness'],
        ['얼지 않은 물의 바다', 'An open ocean of water'],
      ],
      [
        '바람이 시속 2,000km까지 붑니다. 햇빛은 약해도 안쪽에서 올라오는 열이 바람을 일으킵니다.',
        'Winds blow at up to 2,000 km/h. Sunlight is faint, but heat rising from inside drives them.',
      ],
      1,
    ),
    {
      kind: 'find',
      craft: true,
      title: both('지금 보이저 2호 찾기', 'Find Voyager 2 today'),
      story: both(
        '네 행성을 지난 뒤에도 멈추지 않았습니다. 단서를 읽고 지금 있는 곳을 지도에서 누르거나 찾기로 찾아가세요.',
        'After four planets it kept going. Read the clue, then click it on the map or search for it.',
      ),
      clues: [
        both(
          '신호가 지구까지 오는 데 꼬박 20시간이 걸립니다. 꼭 하루 걸리는 형제보다는 가깝습니다.',
          'Its signal takes a full 20 hours to reach Earth. Its sibling, a whole day away, is farther.',
        ),
        both(
          '형제보다 16일 먼저 떠났지만, 행성 넷을 들르느라 뒤처졌습니다.',
          'It left 16 days before its sibling, but fell behind by visiting four planets.',
        ),
        both(
          '이름에 2가 들어갑니다. 찾기에 “보이저”라고 적어 보세요.',
          'There is a 2 in its name. Try typing “Voyager” in the search box.',
        ),
      ],
      answer: 'craft:voyager-2',
      found: both(
        '찾았습니다. 태양에서 지구보다 145배 먼 곳, 태양의 바람이 더는 닿지 않는 별들 사이입니다.',
        'Found it: 145 times farther from the Sun than Earth, out between the stars where the solar wind no longer reaches.',
      ),
    },
  ],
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
  {
    id: 'storm',
    name: both('태양 폭풍 추적', 'Chase the solar storm'),
    lead: both(
      '지구로 오는 태양의 구름을 가려내 따라가고, 도시에 경보를 낸 뒤 실제 구름 예보로 오로라를 볼 자리를 찾습니다.',
      'Spot the solar cloud heading for Earth and ride it in, warn the cities, then use the real cloud forecast to find the aurora.',
    ),
    cases: [
      storm('strong', 2000, 9, 1),
      storm('middle', 1300, 8, 2),
      storm('slow', 800, 7, 0),
    ],
  },
  {
    id: 'voyager',
    name: both('보이저의 길', 'The Voyager road'),
    lead: both(
      '케이프커내버럴의 실제 예보를 읽어 로켓을 쏘고, 보이저 2호가 들른 네 행성을 지나 지금 있는 곳까지 갑니다.',
      'Read the real forecast at Cape Canaveral and launch, then follow Voyager 2 past four planets to where it is now.',
    ),
    depart: { way: 'launch', hours: 24 },
    cases: [VOYAGE],
  },
  {
    id: 'asteroid',
    name: both('소행성 막기', 'Turn the asteroid aside'),
    lead: both(
      '지구로 오는 소행성을 알맞은 방법으로 밀어내고, 떨어져 나온 조각의 먼지가 실제 바람을 타고 어디로 갈지 맞힙니다.',
      'Push an incoming asteroid aside the right way, then use the real wind to predict where the dust of a stray fragment will drift.',
    ),
    cases: [
      asteroid(
        'early',
        '2027 XB',
        160,
        12,
        ['단단한 바위', 'solid rock'],
        'hit',
        [
          '이 크기에 12년이 남았으면 한 번의 충돌로 충분합니다. 2022년 NASA의 DART가 지름 160m의 디모르포스에 부딪혀 궤도를 33분 줄였습니다.',
          'At this size, with 12 years left, one hit is enough. In 2022 NASA’s DART rammed 160 m Dimorphos and shortened its orbit by 33 minutes.',
        ],
        {
          id: 'siberia',
          name: ['시베리아 퉁구스카', 'Tunguska in Siberia'],
          hours: 30,
        },
      ),
      asteroid(
        'long',
        '2027 YK',
        90,
        30,
        ['자갈이 느슨하게 뭉친 돌무더기', 'a loose pile of rubble'],
        'pull',
        [
          '느슨한 돌무더기는 세게 치면 부서져 조각이 흩어질 수 있습니다. 작고 30년이나 남았으니, 부서질 걱정 없이 천천히 끄는 것이 낫습니다.',
          'A loose pile could shatter and scatter if you hit it hard. It is small and you have 30 years, so a slow, gentle tow is the safer choice.',
        ],
        {
          id: 'sahara',
          name: ['사하라 사막', 'the Sahara'],
          hours: 48,
        },
      ),
      asteroid(
        'late',
        '2027 ZQ',
        420,
        2,
        ['단단한 바위', 'solid rock'],
        'blast',
        [
          '크고 2년밖에 남지 않아 충돌이나 중력으로는 힘이 모자랍니다. 이런 때만 쓰는 마지막 수단입니다.',
          'It is big and there are only two years left, so neither a collision nor gravity can do enough. This last resort exists for cases like this.',
        ],
        {
          id: 'patagonia',
          name: ['파타고니아 벌판', 'the plains of Patagonia'],
          hours: 72,
        },
      ),
    ],
  },
]

export const missionById = (id: string | null) =>
  MISSIONS.find((mission) => mission.id === id)

/** 지어낸 우주선의 기본값. 지도 목록에는 넣지 않음 */
const SHIP = {
  key: 'craft:dawn-7',
  id: 'dawn-7',
  kind: 'craft',
  name: both('귀환선 새벽 7호', 'Return ship Dawn 7'),
  r: 4e-15,
  craft: {
    agency: '',
    year: 2027,
    group: '',
    shape: 'orbiter',
    state: 'on',
    launch: '2027-01-01',
    stops: [],
    now: ['', ''],
    more: '',
  },
} satisfies Omit<Thing, 'at'>

/** 미션의 판마다 그 곁에 그릴 배나, 밀어낼 소행성 */
export function shipOf(
  place: NonNullable<Case['ship']>,
  catalog: Catalog,
  now: () => number,
): Thing | undefined {
  if ('rock' in place) {
    const earth = catalog.planets.find((one) => one.id === 'earth')
    if (!earth) return undefined
    return {
      ...SHIP,
      key: 'craft:rock',
      id: 'rock',
      name: place.rock,
      // 지구 궤도 바로 바깥, 해가 비스듬히 비치는 자리
      at: () => {
        const at = earth.at()
        const side = normalize(cross(at, [0, 0, 1]))
        return add(scale(at, 1 + place.away), scale(side, place.away * AU))
      },
      craft: { ...SHIP.craft, shape: 'rock' },
    }
  }
  const near =
    'near' in place
      ? catalog.craft.find((thing) => thing.key === place.near)
      : undefined
  const on = 'on' in place ? place.on : near?.craft?.on
  if (!on && !near) return undefined
  return {
    ...SHIP,
    // 곁의 것과 겹치지 않게: 둘레를 도는 것은 경도로, 아니면 해 쪽으로 비켜 둠
    at: on
      ? () => landedAt({ ...on, lon: on.lon + (near ? 14 : 0) }, now())
      : () => {
          const at = near?.at() ?? [0, 0, 0]
          return scale(at, 1 - (30000 * KM) / Math.max(1e-9, Math.hypot(...at)))
        },
    craft: {
      ...SHIP.craft,
      on: on && { ...on, lon: on.lon + (near ? 14 : 0) },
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

/** 지구에서 쏘아 올리고 얻은 점수(launch.<점수>, 32점까지). 발사하고 온 것이 아니면 없음 */
export function launchedWith(run: string | null): number | undefined {
  const points = Number(/^launch\.(\d{1,2})$/.exec(run ?? '')?.[1] ?? NaN)
  return points <= 32 ? points : undefined
}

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

/** 더 좋은 점수면 남기고, 지금까지의 가장 좋은 점수를 돌려줌 */
export function keepBest(id: MissionId, score: number): number {
  const best = Math.max(score, bestOf(id) ?? 0)
  try {
    const saved: unknown = JSON.parse(localStorage.getItem(BEST) ?? '{}')
    const all = typeof saved === 'object' && saved !== null ? saved : {}
    localStorage.setItem(BEST, JSON.stringify({ ...all, [id]: best }))
  } catch {
    // 저장이 막히거나 깨졌어도 이번 점수는 보임
  }
  return best
}
