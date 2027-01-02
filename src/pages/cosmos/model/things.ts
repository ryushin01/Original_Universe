/**
 * 우주 모드에서 이름표를 달고 찾아갈 수 있는 모든 것(천체·우주선·거대 구조)의 한 가지 모양입니다.
 * 종류마다 크기·창 내용이 달라도 카메라와 이름표는 이 모양만 봅니다.
 */
import type { Vec3 } from '@/shared/lib'
import { length } from '@/shared/lib'
import type { Text } from '@/shared/i18n'
import { both } from '@/shared/i18n'
import { planetById } from './planets'

export type ThingKind =
  | 'sun'
  | 'planet'
  | 'craft'
  | 'star'
  | 'nebula'
  | 'cluster'
  | 'galaxy'
  | 'model'
  | 'structure'
  | 'far'
  | 'made'

export interface Thing {
  /** 종류를 앞에 붙인 겹치지 않는 이름 (예: planet:mars) */
  key: string
  id: string
  kind: ThingKind
  name: Text
  /** 지금 자리(파섹). 행성·우주선은 시간에 따라 움직이므로 함수 */
  at: () => Vec3
  /** 반지름(파섹) */
  r: number
  /** 절대 등급 (별·은하·성단) */
  M?: number
  about?: Text
  /** 색지수·분광형·겉보기 등급 (별) */
  ci?: number
  spectrum?: string
  mag?: number
  hip?: number
  planets?: number
  /** 거느린 은하 (왜소은하가 도는 큰 은하) */
  host?: Text
  /** 거대 구조 안의 은하 수 */
  count?: Text
  /** 더 좁은 갈래: 성운·거대 구조·먼 천체의 종류 */
  type?: string
  /** 그림의 반쪽 크기(파섹)와 출처 */
  half?: number
  file?: string
  credit?: string
  src?: string
  /** 은하 원반의 기울기와 방향각 */
  tilt?: { e: number; pa: number; flat: boolean }
  /** 적색이동 (먼 천체) */
  z?: number
  /** 이름난 은하(이름표를 먼저 달 만큼) */
  famous?: boolean
  craft?: CraftInfo
}

export interface CraftInfo {
  agency: string
  year: number
  group: string
  /** rock은 미션에서만 쓰는 소행성 */
  shape: 'dish' | 'orbiter' | 'scope' | 'lander' | 'rover' | 'shield' | 'rock'
  on?: { body: string; lat: number; lon: number; km: number }
  /** 마지막 위치 자료의 날짜 (임무가 끝난 것) */
  end?: string
  /** on 일하는 중, off 멈춤, gone 타 버렸거나 부딪혀 사라짐 */
  state: 'on' | 'off' | 'gone'
  /** 발사일(YYYY-MM-DD) */
  launch: string
  /** 들른 곳: 천체, 날짜(YYYY-MM-DD 또는 YYYY-MM), 1이면 머문 곳 */
  stops: readonly (readonly [string, string, number])[]
  now: readonly [string, string]
  next?: readonly [string, string]
  /** 임무 소개 주소 */
  more: string
  /** 태양에 대한 빠르기(km/s). 태양을 도는 것만 */
  speed?: number
}

/** 행성 목록에 없는, 우주선이 들른 곳의 이름 */
const PLACES: Record<string, Text> = {
  l1: both('라그랑주점 L1', 'Lagrange point L1'),
  l2: both('라그랑주점 L2', 'Lagrange point L2'),
  gaspra: both('소행성 가스프라', 'Asteroid Gaspra'),
  ida: both('소행성 이다', 'Asteroid Ida'),
  mathilde: both('소행성 마틸데', 'Asteroid Mathilde'),
  eros: both('소행성 에로스', 'Asteroid Eros'),
  vesta: both('소행성 베스타', 'Asteroid Vesta'),
  ryugu: both('소행성 류구', 'Asteroid Ryugu'),
  torifune: both('소행성 도리후네', 'Asteroid Torifune'),
  bennu: both('소행성 베누', 'Asteroid Bennu'),
  apophis: both('소행성 아포피스', 'Asteroid Apophis'),
  steins: both('소행성 슈타인스', 'Asteroid Šteins'),
  lutetia: both('소행성 루테티아', 'Asteroid Lutetia'),
  didymos: both('소행성 디디모스', 'Asteroid Didymos'),
  psyche: both('소행성 프시케', 'Asteroid Psyche'),
  dinkinesh: both('소행성 딩키네시', 'Asteroid Dinkinesh'),
  donaldjohanson: both('소행성 도널드요한슨', 'Asteroid Donaldjohanson'),
  eurybates: both('소행성 에우리바테스', 'Asteroid Eurybates'),
  polymele: both('소행성 폴리멜레', 'Asteroid Polymele'),
  leucus: both('소행성 레우쿠스', 'Asteroid Leucus'),
  orus: both('소행성 오루스', 'Asteroid Orus'),
  patroclus: both('소행성 파트로클로스', 'Asteroid Patroclus'),
  kamooalewa: both('소행성 카모오알레바', 'Asteroid Kamoʻoalewa'),
  arrokoth: both('아로코스', 'Arrokoth'),
  'comet-67p': both('혜성 67P', 'Comet 67P'),
  'giacobini-zinner': both('혜성 자코비니–지너', 'Comet Giacobini–Zinner'),
}
export const placeName = (id: string): Text | undefined =>
  planetById(id)?.name ?? PLACES[id]

/** 우리말로 적어 둔 나라 이름의 영어 */
const AGENCIES: Record<string, string> = { 소련: 'USSR', 영국: 'UK' }
export const agencyName = (agency: string): Text =>
  both(agency, AGENCIES[agency] ?? agency)

export const SUN: Thing = {
  key: 'sun',
  id: 'sun',
  kind: 'sun',
  name: both('태양', 'Sun'),
  at: () => [0, 0, 0],
  r: 2.2545e-8,
  M: 4.83,
  ci: 0.65,
  spectrum: 'G2V',
  mag: -26.7,
  about: both(
    '우리 별입니다. 지구가 백만 개 넘게 들어갈 만큼 크고, 빛이 지구까지 8분 걸려 옵니다.',
    'Our own star. Over a million Earths would fit inside, and its light takes eight minutes to reach us.',
  ),
}

/** 태양에서의 거리(파섹) */
export const distanceOf = (thing: Thing) => length(thing.at())

/** 이름표·창에 쓰는 종류 이름 */
export const KIND_NAMES: Record<ThingKind, Text> = {
  sun: both('우리 별', 'Our star'),
  planet: both('행성', 'Planet'),
  craft: both('우주선', 'Spacecraft'),
  star: both('별', 'Star'),
  nebula: both('성운', 'Nebula'),
  cluster: both('구상성단', 'Globular cluster'),
  galaxy: both('은하', 'Galaxy'),
  model: both('우리 은하', 'Our galaxy'),
  structure: both('거대 구조', 'Structure'),
  far: both('먼 천체', 'Far away'),
  made: both('지어낸 행성', 'Made-up planet'),
}

/** 태양계 천체의 갈래 */
export const PLANET_NAMES: Record<'planet' | 'dwarf' | 'moon', Text> = {
  planet: both('행성', 'Planet'),
  dwarf: both('왜행성', 'Dwarf planet'),
  moon: both('위성', 'Moon'),
}

/** 갈래 이름 (창 맨 위의 작은 글자) */
export const TYPE_NAMES: Record<string, Text> = {
  nursery: both('별이 태어나는 곳', 'Star nursery'),
  dying: both('죽은 별의 껍질', 'Dying star'),
  remnant: both('폭발한 별의 잔해', 'Exploded star'),
  dark: both('어두운 먼지', 'Dark cloud'),
  reflection: both('별빛을 비추는 먼지', 'Reflection'),
  wind: both('별 바람의 거품', 'Wind bubble'),
  group: both('은하군', 'Galaxy group'),
  cluster: both('은하단', 'Galaxy cluster'),
  supercluster: both('초은하단', 'Supercluster'),
  attractor: both('끌어당기는 곳', 'Attractor'),
  wall: both('은하의 벽', 'Galaxy wall'),
  void: both('빈 곳', 'Void'),
  quasar: both('퀘이사', 'Quasar'),
  dwarf: both('왜소은하', 'Dwarf galaxy'),
  galaxy: both('먼 은하', 'Distant galaxy'),
  afterglow: both('볼 수 있는 우주의 끝', 'The edge of what can be seen'),
}

/** 거대 구조의 이름표 색 */
export const STRUCTURE_COLORS: Record<string, string> = {
  group: '#c9d8ff',
  cluster: '#ffd9a3',
  supercluster: '#a9d3ff',
  attractor: '#ffb38a',
  wall: '#9fe8d8',
  void: '#9aa6bb',
}

/** 이름표 글자색 */
export function labelColor(thing: Thing): string {
  if (thing.kind === 'structure')
    return STRUCTURE_COLORS[thing.type ?? ''] ?? '#9fd0ff'
  if (thing.kind === 'star' || thing.kind === 'sun') return '#dfe8f7'
  if (thing.kind === 'cluster') return '#f3dcb3'
  // 원본의 분홍은 푸른 계열로 바꾼다는 결정(2026-12-28)에 따라 하늘색
  if (thing.kind === 'nebula') return '#a8dcff'
  return '#b9cdfa'
}
