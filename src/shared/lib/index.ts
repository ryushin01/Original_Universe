/**
 * shared/lib의 공개 API입니다. 다른 층에서는 '@/shared/lib'로만 불러옵니다.
 * `export * from`은 그 파일이 내보낸 것을 모두 다시 내보냅니다 (이런 파일을 배럴이라고 부릅니다).
 */
// 수학·벡터·좌표 변환
export * from './math'
// 시뮬레이션 시간(소수 연도)과 율리우스일 변환
export * from './time'
// 숫자 서식
export * from './format'
// 이름을 골라 내보낼 때는 중괄호 안에 적습니다
export { cn } from './cn'
export { moveStorageKey } from './storage'
// 객체·배열 도우미
export { keysOf, sameList } from './object'
// 브라우저 환경 도우미 (미디어 쿼리, 유휴 실행, 화면 전환)
export {
  REDUCED_MOTION_QUERY,
  createMediaQuery,
  prefersReducedMotion,
  whenIdle,
  withViewTransition,
} from './browser'
