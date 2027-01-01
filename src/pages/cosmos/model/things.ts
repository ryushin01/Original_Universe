/**
 * 우주 모드에서 이름표를 달고 찾아갈 수 있는 모든 것(천체·우주선·거대 구조)의 한 가지 모양입니다.
 * 종류마다 크기·창 내용이 달라도 카메라와 이름표는 이 모양만 봅니다.
 */
import type { Vec3 } from '@/shared/lib'
import { length } from '@/shared/lib'
import type { Text } from '@/shared/i18n'
import { both } from '@/shared/i18n'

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
  shape: 'dish' | 'orbiter' | 'scope' | 'lander' | 'rover' | 'shield'
  on?: { body: string; lat: number; lon: number; km: number }
  /** 마지막 위치 자료의 날짜 (임무가 끝난 것) */
  end?: string
  /** 지나온 길: [율리우스일, x, y, z(AU)] */
  path?: readonly (readonly number[])[]
}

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
