/**
 * 천체 정보 카드의 덧붙임 설명 묶음 (별·우리 은하·이웃 은하).
 * 첫 화면 묶음과 3D 워커에 싣지 않고 정보 카드가 처음 필요할 때 한 조각으로 받습니다.
 * 이 파일을 동적 import(`import('../model/details')`)의 대상으로 삼아, 세 자료가 한 파일로 묶이게 합니다.
 */
export { STAR_DETAILS } from './stars/details'
export type { StarDetail } from './stars/details'
export { GALAXY_DETAILS } from './galaxy/details'
export type { GalaxyDetail } from './galaxy/details'
export { LOCAL_DETAILS } from './local/details'
export type { LocalDetail } from './local/details'
