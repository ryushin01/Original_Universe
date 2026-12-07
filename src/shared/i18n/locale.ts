/**
 * 지금 언어를 담는 전역 신호입니다.
 *
 * 사전 렌더링한 HTML은 한국어로 그려져 있으므로 처음 값은 늘 'ko'이고,
 * 브라우저에서 저장된 언어를 읽어 바꿉니다. 처음부터 저장값을 쓰면 서버 HTML과 달라져 이어받기가 어긋납니다.
 */
// createEffect: 안에서 읽은 신호가 바뀔 때마다 다시 실행되는 부수 효과
// createRoot: 컴포넌트 밖에서 반응형 코드를 돌릴 때 쓰는 "주인" 범위
import { createEffect, createRoot, createSignal } from 'solid-js'
import { moveStorageKey } from '../lib/storage'

// 지원하는 언어
export type Locale = 'ko' | 'en'

// 언어 전환 버튼을 그릴 때 쓰는 목록
export const LOCALES: Locale[] = ['ko', 'en']
// 언어를 기억해 두는 localStorage 키
const STORAGE_KEY = 'original-universe:locale'
/** 이름을 바꾸기 전(1.0.0까지)의 키. 처음 불러올 때 STORAGE_KEY로 옮깁니다 */
const LEGACY_STORAGE_KEY = 'universe-simulator:locale'

// 모듈 최상위에 만든 신호는 앱 전체가 함께 쓰는 전역 상태가 됩니다. 사전 렌더링은 한국어
const [locale, setLocaleSignal] = createSignal<Locale>('ko')

// 읽는 함수만 내보내고, 바꾸는 것은 아래 setLocale로만 하게 합니다
export { locale }

/** 언어를 바꾸고 브라우저에 기억해 둡니다 */
export function setLocale(next: Locale) {
  setLocaleSignal(next)
  // localStorage는 사생활 보호 모드 등에서 예외를 낼 수 있어 try로 감쌉니다
  try {
    window.localStorage.setItem(STORAGE_KEY, next)
  } catch {
    // 저장이 막혀 있어도 이번 화면에서는 바뀐 언어를 그대로 씁니다
  }
}

// syncLocale을 두 번 불러도 한 번만 실행되게 하는 표시
let synced = false

/** 저장된 언어를 불러오고 <html lang>을 맞춥니다 (브라우저에서 한 번 호출) */
export function syncLocale() {
  // 이미 했거나 서버(사전 렌더링)면 아무것도 하지 않음
  if (synced || typeof window === 'undefined') return
  synced = true
  try {
    // 옛 이름의 키에 저장된 값이 있으면 새 키로 옮김
    moveStorageKey(window.localStorage, LEGACY_STORAGE_KEY, STORAGE_KEY)
    const saved = window.localStorage.getItem(STORAGE_KEY)
    // 저장소 값은 누구나 고칠 수 있는 "외부 입력"이므로 아는 값일 때만 받아들입니다
    if (saved === 'ko' || saved === 'en') setLocaleSignal(saved)
  } catch {
    // 읽지 못하면 한국어 그대로 둠
  }
  // 언어가 바뀔 때마다 <html lang>을 맞춥니다. 화면 낭독기가 lang을 보고 발음을 고르므로 접근성에 중요합니다.
  // 컴포넌트 밖이라 createRoot로 감싸야 Solid가 "주인 없는 효과" 경고를 내지 않습니다
  createRoot(() => {
    createEffect(() => {
      document.documentElement.lang = locale()
    })
  })
}
