/**
 * 태양계 천체의 날씨와 사실: 기온·중력·바람·하루, 공기와 그곳에서만 볼 수 있는 일.
 * 값은 NASA 행성 자료표(NSSDC)와 임무 결과에서 옮겼습니다. 기온의 평균은 땅이 있으면 땅, 없으면 1기압 높이의 값입니다.
 */
import { both } from '@/shared/i18n'
import type { Text } from '@/shared/i18n'

export interface PlanetFacts {
  /** 평균 기온(°C). 가장 낮은·높은 기온은 알려진 것만 */
  mean: number
  low?: number
  high?: number
  where: Text
  /** 겉면 중력(m/s²) */
  gravity: number
  /** 해가 뜨고 다시 뜰 때까지 */
  day: Text
  wind: Text
  pressure: Text
  air: Text
  happens: readonly Text[]
  missions: Text
}

const SURFACE = both('땅 위', 'at the surface')
const LEVEL = both('1기압 높이', 'at the 1-bar level')
const GUESS = both('땅 위, 셈한 평균', 'at the surface, calculated average')
const NO_GROUND = both(
  '땅이 없고, 깊이 들어갈수록 끝없이 높아집니다',
  'No surface. It keeps rising the deeper you go',
)
const NONE = both('없음', 'None')
const NOT_FOUND = both('찾지 못함', 'None found')
const TOO_THIN = both(
  '공기가 너무 옅어 바람이 없습니다',
  'None. The gas is too thin to blow',
)

export const PLANET_FACTS: Record<string, PlanetFacts> = {
  mercury: {
    mean: 167,
    low: -180,
    high: 430,
    where: SURFACE,
    gravity: 3.7,
    day: both('지구의 176일', '176 Earth days'),
    wind: both('공기가 없어 바람도 없습니다', 'None. There is no air to move'),
    pressure: both('거의 없음', 'Almost none'),
    air: both(
      '산소·나트륨·수소·헬륨이 아주 옅게',
      'A bare trace of oxygen, sodium, hydrogen and helium',
    ),
    happens: [
      both(
        '낮에는 땅이 납을 녹일 만큼 뜨겁습니다',
        'By day the ground is hot enough to melt lead',
      ),
      both(
        '극의 그늘진 분화구에는 물 얼음이 있습니다',
        'Shadowed craters at the poles hold water ice',
      ),
      both(
        '햇빛에 밀린 나트륨이 꼬리처럼 뻗습니다',
        'Sunlight pushes its sodium out into a long tail',
      ),
    ],
    missions: both('메신저, 베피콜롬보', 'MESSENGER, BepiColombo'),
  },
  venus: {
    mean: 464,
    where: both(
      '땅 위, 밤낮과 극까지 거의 같음',
      'at the surface, much the same day and night, pole to equator',
    ),
    gravity: 8.87,
    day: both('지구의 117일, 거꾸로 돎', '117 Earth days, spinning backwards'),
    wind: both(
      '땅에서는 시속 몇 km, 구름 꼭대기에서는 시속 약 360km',
      'A few km/h at the surface, about 360 km/h at the cloud tops',
    ),
    pressure: both(
      '지구의 92배. 바닷속 900m와 비슷합니다',
      '92 times the Earth’s, like being 900 m under the sea',
    ),
    air: both(
      '이산화탄소 96.5%, 질소 3.5%. 구름은 황산',
      '96.5% carbon dioxide and 3.5% nitrogen, with clouds of sulphuric acid',
    ),
    happens: [
      both('걷잡을 수 없이 커진 온실 효과', 'A runaway greenhouse effect'),
      both(
        '황산 비가 땅에 닿기 전에 마릅니다',
        'Acid rain that dries up before it reaches the ground',
      ),
      both(
        '위쪽 공기가 나흘 만에 행성을 한 바퀴 돕니다',
        'Upper air that races round the planet in four days',
      ),
    ],
    missions: both('베네라, 마젤란, 아카쓰키', 'Venera, Magellan, Akatsuki'),
  },
  earth: {
    mean: 15,
    low: -89,
    high: 57,
    where: both(
      '땅 위, 가장 낮고 높은 기록',
      'at the surface, with the record extremes',
    ),
    gravity: 9.81,
    day: both('24시간', '24 hours'),
    wind: both(
      '제트 기류는 시속 400km까지, 태풍은 땅에서 시속 250km 넘게',
      'Jet streams up to 400 km/h. Hurricanes top 250 km/h at the surface',
    ),
    pressure: both('바다 높이에서 1,013hPa', '1,013 hPa at sea level'),
    air: both(
      '질소 78%, 산소 21%, 아르곤 약 1%, 이산화탄소 0.04%',
      '78% nitrogen, 21% oxygen, about 1% argon and 0.04% carbon dioxide',
    ),
    happens: [
      both(
        '물이 구름과 비와 눈이 되어 돕니다',
        'Water going round as cloud, rain and snow',
      ),
      both('태풍과 회오리바람', 'Hurricanes and tornadoes'),
      both('태양풍이 일으키는 오로라', 'Auroras lit by the solar wind'),
    ],
    missions: both('지금 여기', 'You are on it'),
  },
  mars: {
    mean: -63,
    low: -140,
    high: 20,
    where: SURFACE,
    gravity: 3.71,
    day: both('24시간 40분', '24 h 40 min'),
    wind: both(
      '보통 시속 10~30km, 폭풍 때 시속 100km 가까이. 공기가 옅어 살랑바람처럼 느껴집니다',
      'Usually 10 to 30 km/h, near 100 in storms. The air is so thin it would feel like a breeze',
    ),
    pressure: both(
      '약 6hPa로 지구의 1%가 안 됩니다. 극이 얼고 녹으며 30%쯤 오르내립니다',
      'About 6 hPa, under 1% of the Earth’s. It swings by 30% as the poles freeze and thaw',
    ),
    air: both(
      '이산화탄소 95%, 질소 2.6%, 아르곤 1.9%',
      '95% carbon dioxide, 2.6% nitrogen and 1.9% argon',
    ),
    happens: [
      both(
        '몇 해마다 행성을 다 덮는 먼지 폭풍',
        'Dust storms that cover the whole planet every few years',
      ),
      both('키가 수 km인 회오리 먼지', 'Dust devils kilometres tall'),
      both('극에 내리는 드라이아이스 눈', 'Snow of dry ice at the poles'),
      both('푸른 노을', 'Blue sunsets'),
    ],
    missions: both(
      '바이킹, 큐리오시티, 퍼서비어런스, 인사이트',
      'Viking, Curiosity, Perseverance, InSight',
    ),
  },
  jupiter: {
    mean: -108,
    where: LEVEL,
    gravity: 24.79,
    day: both(
      '9시간 56분. 행성 가운데 가장 빠름',
      '9 h 56 min, the fastest of any planet',
    ),
    wind: both(
      '제트 기류는 시속 540km까지, 대적점은 시속 400km 넘게 돎',
      'Jet streams up to 540 km/h. The Great Red Spot turns at over 400',
    ),
    pressure: NO_GROUND,
    air: both(
      '수소 약 90%, 헬륨 약 10%. 구름은 암모니아와 물',
      'About 90% hydrogen and 10% helium, with clouds of ammonia and water',
    ),
    happens: [
      both(
        '지구보다 큰 폭풍 대적점이 150년 넘게 돌고 있습니다',
        'The Great Red Spot, a storm wider than the Earth, seen for over 150 years',
      ),
      both(
        '서로 반대로 흐르는 띠와 대',
        'Belts and zones blowing in opposite directions',
      ),
      both(
        '번개와, 암모니아와 물이 섞인 우박',
        'Lightning, and hail of ammonia and water',
      ),
      both(
        '태양계에서 가장 밝은 오로라',
        'The brightest auroras in the Solar System',
      ),
    ],
    missions: both('보이저, 갈릴레오, 주노', 'Voyager, Galileo, Juno'),
  },
  saturn: {
    mean: -139,
    where: LEVEL,
    gravity: 10.44,
    day: both('10시간 33분', '10 h 33 min'),
    wind: both('적도에서 시속 약 1,800km', 'About 1,800 km/h at the equator'),
    pressure: NO_GROUND,
    air: both(
      '수소 약 96%, 헬륨 약 3%. 구름은 암모니아 얼음',
      'About 96% hydrogen and 3% helium, with clouds of ammonia ice',
    ),
    happens: [
      both(
        '북극을 도는 육각형 제트 기류. 한 변이 지구보다 깁니다',
        'A six-sided jet stream round the north pole, each side longer than the Earth is wide',
      ),
      both(
        '토성의 한 해에 한 번쯤 크게 번지는 흰 폭풍',
        'A giant white storm about once in every Saturn year',
      ),
      both(
        '폭이 수천 km인 번개 폭풍',
        'Lightning storms thousands of kilometres across',
      ),
    ],
    missions: both('보이저, 카시니', 'Voyager, Cassini'),
  },
  uranus: {
    mean: -197,
    low: -224,
    where: LEVEL,
    gravity: 8.87,
    day: both('17시간 14분', '17 h 14 min'),
    wind: both('시속 약 900km까지', 'Up to about 900 km/h'),
    pressure: NO_GROUND,
    air: both(
      '수소 약 83%, 헬륨 약 15%, 메탄 약 2%. 메탄이 청록빛을 냅니다',
      'About 83% hydrogen, 15% helium and 2% methane, which makes it blue-green',
    ),
    happens: [
      both(
        '98도 누워 있어 극마다 42년은 낮, 42년은 밤',
        'Tipped over by 98°, so each pole has 42 years of day, then 42 of night',
      ),
      both(
        '밝게 피어오르는 메탄 얼음 구름',
        'Bright storm clouds of methane ice',
      ),
      both(
        '행성의 공기에서 잰 가장 낮은 기온, 영하 224도',
        'The coldest air measured on any planet: −224 °C',
      ),
    ],
    missions: both('보이저 2호', 'Voyager 2'),
  },
  neptune: {
    mean: -201,
    where: LEVEL,
    gravity: 11.15,
    day: both('16시간 6분', '16 h 6 min'),
    wind: both(
      '시속 2,000km 넘게. 알려진 행성 바람 가운데 가장 빠름',
      'Over 2,000 km/h, the fastest in the Solar System',
    ),
    pressure: NO_GROUND,
    air: both(
      '수소 약 80%, 헬륨 약 19%, 메탄 약 1.5%',
      'About 80% hydrogen, 19% helium and 1.5% methane',
    ),
    happens: [
      both(
        '몇 해 만에 생겼다 사라지는 지구만 한 검은 폭풍',
        'Dark storms as big as the Earth that come and go within years',
      ),
      both('빠르게 흘러가는 흰 메탄 구름', 'Fast white clouds of methane'),
      both(
        '햇빛보다 안에서 올라오는 열로 움직이는 날씨',
        'Weather driven by heat from inside more than by sunlight',
      ),
    ],
    missions: both('보이저 2호', 'Voyager 2'),
  },
  pluto: {
    mean: -229,
    low: -240,
    high: -218,
    where: SURFACE,
    gravity: 0.62,
    day: both('지구의 6.4일', '6.4 Earth days'),
    wind: both(
      '약하지만 서리와 안개를 옮깁니다',
      'Light, but enough to carry frost and haze',
    ),
    pressure: both(
      '지구의 10만분의 1쯤',
      'About a hundred-thousandth of the Earth’s',
    ),
    air: both(
      '질소에 메탄과 일산화탄소가 조금. 푸른 안개가 겹겹이',
      'Nitrogen with a little methane and carbon monoxide, in layers of blue haze',
    ),
    happens: [
      both(
        '하트 모양 벌판을 흐르는 질소 얼음 빙하',
        'Glaciers of nitrogen ice in its heart-shaped plain',
      ),
      both(
        '태양에서 멀어지면 공기가 얼어 땅에 내려앉을 것으로 보입니다',
        'Its air is expected to freeze onto the ground as it moves away from the Sun',
      ),
      both('스무 겹이 넘는 안개', 'More than twenty layers of haze'),
    ],
    missions: both('뉴허라이즌스', 'New Horizons'),
  },
  ceres: {
    mean: -108,
    where: GUESS,
    gravity: 0.28,
    day: both('9시간 4분', '9 h 4 min'),
    wind: NONE,
    pressure: both('거의 없음', 'Almost none'),
    air: both(
      '허셜 망원경이 본 물 수증기 조금',
      'Puffs of water vapour, seen by the Herschel telescope',
    ),
    happens: [
      both(
        '땅 두 군데에서 물 수증기가 새어 나옵니다',
        'Water vapour escapes from two patches of ground',
      ),
      both(
        '오카토르 분화구에 소금물이 남긴 밝은 소금',
        'Bright salts in Occator crater, left by salty water',
      ),
    ],
    missions: both('돈, 허셜', 'Dawn, Herschel'),
  },
  eris: {
    mean: -231,
    where: GUESS,
    gravity: 0.82,
    day: both(
      '지구의 15.8일. 위성과 늘 마주 봄',
      '15.8 Earth days, locked face to face with its moon',
    ),
    wind: NONE,
    pressure: NOT_FOUND,
    air: both(
      '땅에 서리로 얼어붙어 있는 듯합니다. 태양에 다가오면 기체가 될 수 있습니다',
      'Probably frozen to the ground as frost. It may turn to gas when Eris comes closer to the Sun',
    ),
    happens: [
      both(
        '갓 내린 눈보다 밝은 땅. 얼어붙은 공기일지 모릅니다',
        'Ground brighter than fresh snow, perhaps its own frozen air',
      ),
      both(
        '위성 디스노미아가 늘 같은 자리에 떠 있습니다',
        'Its moon Dysnomia hangs always in the same place',
      ),
    ],
    missions: both(
      '망원경으로만 봄. 찾아간 탐사선은 없음',
      'Seen only by telescope. Nothing has ever visited',
    ),
  },
  makemake: {
    mean: -240,
    where: GUESS,
    gravity: 0.4,
    day: both('22시간 50분', '22 h 50 min'),
    wind: both('알려지지 않음', 'None known'),
    pressure: both(
      '행성을 감싸는 두꺼운 공기는 없음',
      'No thick air round the whole world',
    ),
    air: both(
      '제임스 웹 망원경이 2025년에 본 메탄 기체',
      'Methane gas, seen by the Webb telescope in 2025',
    ),
    happens: [
      both(
        '해왕성 너머에서 명왕성 다음으로 기체가 새는 것이 잡힌 두 번째 천체',
        'The second world beyond Neptune, after Pluto, caught letting gas escape',
      ),
      both(
        '햇빛이 메탄 얼음을 붉은 물질로 바꿉니다',
        'Sunlight turns its methane ice into reddish stuff',
      ),
    ],
    missions: both(
      '허블, 제임스 웹. 찾아간 탐사선은 없음',
      'Hubble, James Webb. Nothing has ever visited',
    ),
  },
  haumea: {
    mean: -238,
    where: GUESS,
    gravity: 0.4,
    day: both('3시간 55분', '3 h 55 min'),
    wind: NONE,
    pressure: NOT_FOUND,
    air: NOT_FOUND,
    happens: [
      both(
        '빨리 돌아 달걀처럼 길쭉해졌습니다',
        'It spins so fast that it has stretched into an egg',
      ),
      both(
        '중심에서 약 2,290km 떨어진 폭 70km의 고리',
        'A ring 70 km wide, about 2,290 km from the centre',
      ),
    ],
    missions: both(
      '망원경으로만 봄. 찾아간 탐사선은 없음',
      'Seen only by telescope. Nothing has ever visited',
    ),
  },
  moon: {
    mean: -20,
    low: -173,
    high: 127,
    where: both('적도의 땅 위', 'at the surface near the equator'),
    gravity: 1.62,
    day: both('지구의 29.5일', '29.5 Earth days'),
    wind: NONE,
    pressure: both('거의 없음', 'Almost none'),
    air: both(
      '헬륨·아르곤·네온·나트륨의 흔적',
      'Traces of helium, argon, neon and sodium',
    ),
    happens: [
      both(
        '두 주 동안 낮, 두 주 동안 밤',
        'Two weeks of day, then two weeks of night',
      ),
      both(
        '극의 영원한 그늘에 숨은 물 얼음',
        'Water ice hidden in permanent shadow at the poles',
      ),
      both(
        '낮과 밤의 경계에서 정전기로 떠오르는 먼지',
        'Dust lifted by static electricity along the line between day and night',
      ),
    ],
    missions: both(
      '아폴로, 달 정찰 궤도선, 창어, 찬드라얀, 다누리, 아르테미스',
      'Apollo, LRO, Chang’e, Chandrayaan, Danuri, Artemis',
    ),
  },
  io: {
    mean: -143,
    where: both(
      '땅 위. 화산은 1,200도가 넘음',
      'at the surface. Its volcanoes top 1,200 °C',
    ),
    gravity: 1.8,
    day: both('지구의 1.8일', '1.8 Earth days'),
    wind: both(
      '화산 기둥이 400km까지 솟습니다',
      'Volcanic plumes rise up to 400 km',
    ),
    pressure: both('지구의 10억분의 몇', 'A few billionths of the Earth’s'),
    air: both('이산화황', 'Sulphur dioxide'),
    happens: [
      both('타오르는 화산이 400개 넘게', 'Over 400 active volcanoes'),
      both(
        '목성의 그늘에 들 때마다 공기가 얼어 땅에 내립니다',
        'Its air freezes and falls each time it enters Jupiter’s shadow',
      ),
      both('용암 호수', 'Lakes of lava'),
    ],
    missions: both('갈릴레오, 주노', 'Galileo, Juno'),
  },
  europa: {
    mean: -160,
    low: -220,
    where: both(
      '적도의 땅 위. 극은 영하 220도',
      'at the equator. The poles fall to −220 °C',
    ),
    gravity: 1.31,
    day: both('지구의 3.6일', '3.6 Earth days'),
    wind: TOO_THIN,
    pressure: both('지구의 1조분의 1쯤', 'About a trillionth of the Earth’s'),
    air: both('아주 옅은 산소', 'A bare trace of oxygen'),
    happens: [
      both(
        '얼음 15~25km 아래의 짠 바다',
        'A salty ocean under 15 to 25 km of ice',
      ),
      both(
        '이따금 물기둥이 솟는 듯합니다',
        'Perhaps, now and then, plumes of water',
      ),
      both('세찬 방사선을 맞는 얼음', 'Ice bathed in fierce radiation'),
    ],
    missions: both(
      '갈릴레오, 유로파 클리퍼(가는 중)',
      'Galileo, Europa Clipper (on its way)',
    ),
  },
  ganymede: {
    mean: -162,
    where: GUESS,
    gravity: 1.43,
    day: both('지구의 7.2일', '7.2 Earth days'),
    wind: TOO_THIN,
    pressure: both('거의 없음', 'Almost none'),
    air: both(
      '빛으로 드러난 산소의 흔적',
      'A trace of oxygen, given away by its glow',
    ),
    happens: [
      both(
        '위성 가운데 혼자 자기장이 있어 오로라가 생깁니다',
        'The only moon with its own magnetic field, and so its own auroras',
      ),
      both(
        '오로라가 덜 흔들리는 것으로 알아낸 얼음 밑 바다',
        'An ocean under the ice, found because those auroras sway so little',
      ),
    ],
    missions: both(
      '보이저, 갈릴레오, 허블, 주노. 주스가 가는 중',
      'Voyager, Galileo, Hubble, Juno. JUICE is on its way',
    ),
  },
  callisto: {
    mean: -139,
    where: GUESS,
    gravity: 1.24,
    day: both('지구의 16.7일', '16.7 Earth days'),
    wind: TOO_THIN,
    pressure: both(
      '지구의 1천억분의 1쯤',
      'About a hundred-billionth of the Earth’s',
    ),
    air: both('이산화탄소', 'Carbon dioxide'),
    happens: [
      both(
        '무엇인가 채워 주지 않으면 네 해 만에 사라질 공기',
        'Air that would be gone in about four years if nothing topped it up',
      ),
      both(
        '깊은 곳에 짠 바다가 있다는 자기장의 흔적',
        'Magnetic signs of a salty ocean deep below',
      ),
    ],
    missions: both(
      '보이저, 갈릴레오. 주스가 가는 중',
      'Voyager, Galileo. JUICE is on its way',
    ),
  },
  titan: {
    mean: -179,
    where: SURFACE,
    gravity: 1.35,
    day: both('지구의 16일', '16 Earth days'),
    wind: both(
      '땅에서는 시속 몇 km, 높은 곳은 셉니다',
      'A few km/h near the ground, strong higher up',
    ),
    pressure: both('지구의 1.5배', '1.5 times the Earth’s'),
    air: both(
      '땅 가까이 질소 약 95%, 메탄 약 5%. 주황빛 안개',
      'About 95% nitrogen and 5% methane near the ground, under orange haze',
    ),
    happens: [
      both(
        '메탄 비와 철마다 오는 폭풍',
        'Rain of methane, and seasonal storms',
      ),
      both('메탄과 에탄의 호수와 바다', 'Lakes and seas of methane and ethane'),
      both('유기물 알갱이로 된 모래 언덕', 'Dunes of organic grains'),
    ],
    missions: both(
      '카시니, 하위헌스, 드래건플라이(2028년 출발 예정)',
      'Cassini, Huygens, Dragonfly (due to launch in 2028)',
    ),
  },
  enceladus: {
    mean: -198,
    high: -128,
    where: both(
      '땅 위. 가장 높은 곳은 남극의 갈라진 틈',
      'at the surface. Warmest in the cracks at the south pole',
    ),
    gravity: 0.11,
    day: both('지구의 1.4일', '1.4 Earth days'),
    wind: NONE,
    pressure: both('물기둥 말고는 없음', 'None, apart from its plume'),
    air: both(
      '남극 위로 솟는 수증기와 얼음',
      'A plume of water vapour and ice over the south pole',
    ),
    happens: [
      both(
        '남극의 긴 틈에서 뿜어 나오는 물과 얼음',
        'Jets of water and ice from long cracks at the south pole',
      ),
      both(
        '얼음 밑을 다 감싸는 바다',
        'An ocean that wraps the whole world under the ice',
      ),
      both(
        '새어 나간 얼음이 토성의 E 고리가 됩니다',
        'The ice that escapes feeds Saturn’s E ring',
      ),
    ],
    missions: both('보이저, 카시니', 'Voyager, Cassini'),
  },
  triton: {
    mean: -235,
    where: SURFACE,
    gravity: 0.78,
    day: both(
      '지구의 5.9일. 거꾸로 돎',
      '5.9 Earth days, going round backwards',
    ),
    wind: both(
      '약하지만 간헐천 기둥을 옆으로 눕힙니다',
      'Weak, but enough to bend its geysers sideways',
    ),
    pressure: both(
      '지구의 7만분의 1쯤',
      'About a seventy-thousandth of the Earth’s',
    ),
    air: both('질소와 메탄의 흔적', 'Nitrogen with traces of methane'),
    happens: [
      both('8km까지 솟는 질소 간헐천', 'Geysers of nitrogen about 8 km tall'),
      both('멜론 껍질 같은 땅', 'Ground wrinkled like a cantaloupe melon'),
      both(
        '철마다 옮겨 다니는 질소 서리',
        'Nitrogen frost that moves with the seasons',
      ),
    ],
    missions: both('보이저 2호', 'Voyager 2'),
  },
  charon: {
    mean: -220,
    where: GUESS,
    gravity: 0.29,
    day: both('지구의 6.4일', '6.4 Earth days'),
    wind: NONE,
    pressure: NOT_FOUND,
    air: both(
      '없음. 명왕성에서 온 기체가 겨울 극에 얼어붙습니다',
      'None. Gas from Pluto freezes onto its winter pole',
    ),
    happens: [
      both(
        '명왕성의 메탄이 얼고 방사선에 그을려 붉어진 북극',
        'A dark red north pole, where methane from Pluto freezes and is cooked by radiation',
      ),
      both(
        '명왕성과 늘 마주 보아 서로의 하늘에 멈춰 있습니다',
        'Locked face to face with Pluto, each hanging still in the other’s sky',
      ),
    ],
    missions: both('뉴허라이즌스', 'New Horizons'),
  },
}
