/**
 * 별·은하 천체의 설명(별자리, 동양 이름, 신화, 폭발 기록)을 따로 받는 묶음으로 다룹니다.
 */
import { whenIdle } from '@/shared/lib'
import { createChunk, lazyChunk } from './lazyChunk'

/** 천체 설명 묶음을 받음 (첫 화면 묶음에 넣지 않고 처음 부를 때 따로 받음) */
export const loadSkyDetails = lazyChunk(() => import('../model/details'))

/** 컴포넌트에서 쓰는 천체 설명: 마운트한 뒤 바로 받고, 받기 전에는 undefined */
export const createSkyDetails = () => createChunk(loadSkyDetails)

/**
 * 한가할 때 미리 받아 둠 (다른 규모로 옮겨 정보 카드를 열 때 설명이 늦게 뜨지 않게).
 * 실패해도 괜찮으므로(카드를 열 때 다시 받음) 오류는 삼킵니다. void는 "Promise 결과를 일부러 쓰지 않음"을 뜻합니다
 */
export function preloadSkyDetails() {
  whenIdle(() => void loadSkyDetails().catch(() => undefined), 4000)
}
