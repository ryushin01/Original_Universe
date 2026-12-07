/**
 * 우주적 존재의 전승 설명(94종 × 두 언어, 약 20KB)을 따로 받는 묶음으로 다룹니다.
 */
import type { Text } from '@/shared/i18n'
import { createChunk, lazyChunk } from './lazyChunk'

// 존재 id → 두 언어 설명
type Lore = Record<string, Text>

/**
 * 전승 설명을 받음 (첫 화면 묶음에 넣지 않고 처음 부를 때 따로 받음).
 * import()는 Promise를 돌려주고, 그 모듈이 내보낸 LORE만 꺼냅니다
 */
export const loadLore = lazyChunk<Lore>(() =>
  import('../model/mythic/lore').then((m) => m.LORE),
)

/** 컴포넌트에서 쓰는 전승 설명: 화면을 그린 뒤 한가할 때 받고, 받기 전에는 undefined */
export const createLore = () => createChunk(loadLore, 2000)
