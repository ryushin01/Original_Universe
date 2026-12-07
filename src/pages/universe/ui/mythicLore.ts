import type { Text } from '@/shared/i18n'
import { createChunk, lazyChunk } from './lazyChunk'

type Lore = Record<string, Text>

/** 우주적 존재의 전승 설명 (첫 화면 묶음에 넣지 않고 처음 부를 때 따로 받음) */
export const loadLore = lazyChunk<Lore>(() =>
  import('../model/mythic/lore').then((m) => m.LORE),
)

/** 컴포넌트에서 쓰는 전승 설명: 화면을 그린 뒤 한가할 때 받고, 받기 전에는 undefined */
export const createLore = () => createChunk(loadLore, 2000)
