import { whenIdle } from '@/shared/lib'
import { createChunk, lazyChunk } from './lazyChunk'

/** 천체 설명 묶음 (첫 화면 묶음에 넣지 않고 처음 부를 때 따로 받음) */
export const loadSkyDetails = lazyChunk(() => import('../model/details'))

/** 컴포넌트에서 쓰는 천체 설명: 마운트한 뒤 바로 받고, 받기 전에는 undefined */
export const createSkyDetails = () => createChunk(loadSkyDetails)

/** 한가할 때 미리 받아 둠 (다른 규모로 옮겨 정보 카드를 열 때 설명이 늦게 뜨지 않게) */
export function preloadSkyDetails() {
  whenIdle(() => void loadSkyDetails().catch(() => undefined), 4000)
}
