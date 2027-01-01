/**
 * 어떤 이름표를 어디에 보일지 고르는 규칙입니다. 중요한 것부터 겹치지 않게 놓고,
 * 화면 글자 묶음·정보 창·큰 천체의 원반 위에는 놓지 않습니다.
 */
import { clamp } from '@/shared/lib'

/** 이름표 후보 하나 (화면 좌표는 천체의 가운데) */
export interface Candidate {
  key: string
  x: number
  y: number
  /** 천체 가장자리까지 오른쪽으로 민 거리, 아래로 민 거리 */
  dx: number
  dy: number
  /** 글자 폭 어림에 쓰는 글자 수 */
  letters: number
  score: number
  /** 점 대신 가운데에 놓는 이름표(거대 구조) */
  centered: boolean
  /** 자리가 남을 때만 보이는 이름표 */
  spare: boolean
  /** 글자 크기를 11px로 고정 */
  small: boolean
}

export interface Placed extends Candidate {
  size: number
  alpha: number
}

/** [왼쪽, 위, 오른쪽, 아래] */
export type Box = readonly [number, number, number, number]
export interface Disc {
  x: number
  y: number
  r: number
}

export interface LabelRoom {
  width: number
  height: number
  /** 이름표를 놓지 않을 자리 */
  blocked: readonly Box[]
  discs: readonly Disc[]
  /** 모두 몇 개까지, 남는 자리용은 몇 개까지 */
  most: number
  mostSpare: number
}

const hits = (a: Box, b: Box, gap: number) =>
  a[0] < b[2] + gap &&
  a[2] + gap > b[0] &&
  a[1] < b[3] + gap &&
  a[3] + gap > b[1]

/** 이름표의 네모. 글자 폭은 크기의 0.56배(한글은 1배)로 어림해 letters에 이미 반영돼 있음 */
export function labelBox(c: Candidate, size: number, width: number): Box {
  const w = c.letters * size + 18
  // 누르는 크기는 글자 크기와 상관없이 24px(CosmosPage.module.css의 줄 높이 16 + 여백 6 + 테두리 2)
  const h = 24
  const x = c.centered
    ? clamp(c.x, w / 2 + 6, width - w / 2 - 6) - w / 2
    : c.x + c.dx + 7
  const y = c.y + c.dy
  return [x, y - h / 2, x + w, y + h / 2]
}

/** 글자 수를 폭으로: 한글은 한 칸, 영문·숫자는 0.56칸 */
export const lettersOf = (text: string) =>
  [...text].reduce(
    (sum, c) => sum + (c.charCodeAt(0) > 0x1100 ? 0.94 : 0.56),
    0,
  )

export function placeLabels(
  candidates: readonly Candidate[],
  room: LabelRoom,
): Placed[] {
  const narrow = room.width < 768
  const taken: Box[] = [...room.blocked]
  const placed: Placed[] = []
  for (const c of [...candidates].sort((a, b) => b.score - a.score)) {
    if (placed.length >= (c.spare ? room.mostSpare : room.most)) continue
    const size = c.small ? 11 : Math.round(clamp(9 + 0.4 * c.score, 11, 13))
    const box = labelBox(c, size, room.width)
    // 다음에 다시 놓을 때까지 카메라가 움직여도 서로 덮지 않을 만큼 띄움
    const gap = c.spare ? (narrow ? 10 : 26) : 5
    // 남는 자리용은 화면 가장자리에 걸치지 않게
    const edge = narrow ? 112 : 70
    if (
      c.spare &&
      (box[0] < 4 ||
        box[2] > room.width - 4 ||
        box[1] < 4 ||
        box[3] > room.height - edge)
    )
      continue
    const covered = room.discs.some(
      (disc) =>
        Math.hypot(
          disc.x - clamp(disc.x, box[0], box[2]),
          disc.y - clamp(disc.y, box[1], box[3]),
        ) <
          disc.r + 2 &&
        // 자기 원반 옆에 붙는 것은 괜찮음
        Math.hypot(disc.x - c.x, disc.y - c.y) > 1,
    )
    if (covered || taken.some((other) => hits(box, other, gap))) continue
    taken.push(box)
    placed.push({ ...c, size, alpha: clamp(0.4 + 0.08 * c.score, 0.92, 1) })
  }
  return placed
}
