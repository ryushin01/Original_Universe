/** 황도 열두 별자리: 기호, 이름, 실제로 태양이 지나는 날과 별점의 날짜. 자료 파일(zodiac.json)과 같은 차례 */
import { both } from '@/shared/i18n'
import type { Text } from '@/shared/i18n'

export interface Sign {
  id: string
  symbol: string
  name: Text
  real: Text
  horoscope: Text
  about: Text
}

// 기호 뒤의 U+FE0E는 그림 문자(이모지)가 아니라 글자 모양으로 그리라는 표시
const sign = (
  id: string,
  symbol: string,
  ko: string,
  en: string,
  real: [string, string],
  horoscope: [string, string],
  about: [string, string],
): Sign => ({
  id,
  symbol: `${symbol}\uFE0E`,
  name: both(ko, en),
  real: both(...real),
  horoscope: both(...horoscope),
  about: both(...about),
})

export const SIGNS: readonly Sign[] = [
  sign(
    'Ari',
    '♈',
    '양자리',
    'Aries',
    ['4월 19일~5월 13일', '19 Apr – 13 May'],
    ['3월 21일~4월 19일', '21 Mar – 19 Apr'],
    [
      '황금 털을 가진 양입니다. 아르고호의 영웅들이 이 털을 찾아 떠났습니다.',
      'The ram with the golden fleece that the Argonauts set out to find.',
    ],
  ),
  sign(
    'Tau',
    '♉',
    '황소자리',
    'Taurus',
    ['5월 14일~6월 20일', '14 May – 20 June'],
    ['4월 20일~5월 20일', '20 Apr – 20 May'],
    [
      '제우스가 변한 흰 소입니다. 붉은 눈은 알데바란입니다.',
      'The white bull that Zeus became. Its red eye is Aldebaran.',
    ],
  ),
  sign(
    'Gem',
    '♊',
    '쌍둥이자리',
    'Gemini',
    ['6월 21일~7월 19일', '21 June – 19 July'],
    ['5월 21일~6월 21일', '21 May – 21 June'],
    [
      '카스토르와 폴룩스, 떨어지지 않으려 함께 하늘에 오른 형제입니다.',
      'Castor and Pollux, brothers who would not be parted.',
    ],
  ),
  sign(
    'Cnc',
    '♋',
    '게자리',
    'Cancer',
    ['7월 20일~8월 9일', '20 July – 9 Aug'],
    ['6월 22일~7월 22일', '22 June – 22 July'],
    [
      '헤라클레스의 발을 문 게입니다. 가장 어두운 별자리입니다.',
      'The crab that nipped Hercules. The faintest of the twelve.',
    ],
  ),
  sign(
    'Leo',
    '♌',
    '사자자리',
    'Leo',
    ['8월 10일~9월 15일', '10 Aug – 15 Sept'],
    ['7월 23일~8월 22일', '23 July – 22 Aug'],
    [
      '헤라클레스가 맨손으로 쓰러뜨린 사자입니다.',
      'The lion Hercules fought with his bare hands.',
    ],
  ),
  sign(
    'Vir',
    '♍',
    '처녀자리',
    'Virgo',
    ['9월 16일~10월 30일', '16 Sept – 30 Oct'],
    ['8월 23일~9월 22일', '23 Aug – 22 Sept'],
    [
      '곡식 이삭을 든 여신입니다. 그 이삭이 스피카입니다.',
      'The goddess with an ear of wheat: the star Spica.',
    ],
  ),
  sign(
    'Lib',
    '♎',
    '천칭자리',
    'Libra',
    ['10월 31일~11월 22일', '31 Oct – 22 Nov'],
    ['9월 23일~10월 22일', '23 Sept – 22 Oct'],
    [
      '열둘 가운데 유일하게 살아 있지 않은 것입니다. 옛날에는 전갈의 집게였습니다.',
      'The only one that isn’t alive. It used to be the scorpion’s claws.',
    ],
  ),
  sign(
    'Sco',
    '♏',
    '전갈자리',
    'Scorpius',
    ['11월 23일~11월 29일', '23 Nov – 29 Nov'],
    ['10월 23일~11월 21일', '23 Oct – 21 Nov'],
    [
      '오리온을 쏜 전갈입니다. 둘이 함께 뜨지 않게 하늘의 반대편에 놓였습니다.',
      'The scorpion that killed Orion, set on the opposite side of the sky so the two never meet.',
    ],
  ),
  sign(
    'Sgr',
    '♐',
    '궁수자리',
    'Sagittarius',
    ['12월 18일~1월 18일', '18 Dec – 18 Jan'],
    ['11월 22일~12월 21일', '22 Nov – 21 Dec'],
    [
      '활시위를 당긴 켄타우로스입니다. 화살 끝이 우리 은하의 한가운데를 가리킵니다.',
      'A centaur drawing his bow. The arrow points to the heart of our galaxy.',
    ],
  ),
  sign(
    'Cap',
    '♑',
    '염소자리',
    'Capricornus',
    ['1월 19일~2월 15일', '19 Jan – 15 Feb'],
    ['12월 22일~1월 19일', '22 Dec – 19 Jan'],
    [
      '물고기 꼬리를 단 염소입니다. 가장 오래된 별자리 가운데 하나입니다.',
      'A goat with the tail of a fish, one of the oldest of all.',
    ],
  ),
  sign(
    'Aqr',
    '♒',
    '물병자리',
    'Aquarius',
    ['2월 16일~3월 11일', '16 Feb – 11 Mar'],
    ['1월 20일~2월 18일', '20 Jan – 18 Feb'],
    [
      '신들의 물을 따르는 가니메데입니다.',
      'Ganymede, pouring water for the gods.',
    ],
  ),
  sign(
    'Psc',
    '♓',
    '물고기자리',
    'Pisces',
    ['3월 12일~4월 18일', '12 Mar – 18 Apr'],
    ['2월 19일~3월 20일', '19 Feb – 20 Mar'],
    [
      '끈으로 이어진 두 물고기입니다. 지금 봄의 첫날 태양이 여기에 있습니다.',
      'Two fish tied by a cord. The Sun is here on the first day of spring.',
    ],
  ),
]
