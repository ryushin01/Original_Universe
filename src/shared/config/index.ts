/**
 * 앱 설정 값입니다 (배포 경로, 저장소 주소, 기기 조건).
 */
/** 배포 경로 접두사 (GitHub Pages에서는 /Original_Universe/). Vite가 빌드할 때 값으로 바꿔 넣습니다 */
export const BASE = import.meta.env.BASE_URL

/** public 폴더의 파일 주소. 하위 경로에 배포해도 맞도록 BASE를 앞에 붙입니다 (앞의 /는 떼고 붙임) */
export const asset = (path: string) => `${BASE}${path.replace(/^\//, '')}`

/** 화면이 좁거나 기기 메모리가 적으면 작은 텍스처를 씁니다 (모바일에서 메모리와 전송량을 아끼려고) */
export function prefersSmallTextures(): boolean {
  // 사전 렌더링에서는 기기를 알 수 없음
  if (typeof window === 'undefined') return false
  // navigator.deviceMemory는 일부 브라우저에만 있어 타입 정의에 없습니다.
  // "Navigator에 이 속성이 있을 수도 있다"는 뜻으로 타입을 넓혀 읽습니다 (& 는 교차 타입)
  const memory = (navigator as Navigator & { deviceMemory?: number })
    .deviceMemory
  return (
    // 화면 폭이 767px 이하이거나, 기기 메모리가 2GB 이하
    window.matchMedia('(max-width: 767px)').matches ||
    (memory !== undefined && memory <= 2)
  )
}

// 출처·저장소 링크에 쓰는 주소
export const REPOSITORY_URL = 'https://github.com/ryushin01/Original_Universe'
