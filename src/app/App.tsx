/**
 * 앱의 최상위 컴포넌트입니다. 화면이 한 페이지뿐이라 그 페이지를 그대로 그립니다.
 * FSD(Feature-Sliced Design)에서 app 층은 "앱 전체 설정과 진입점"만 맡고, 화면은 pages 층에 둡니다.
 */
// '@/'는 src 폴더를 가리키는 경로 별칭입니다 (tsconfig.json의 paths).
// 슬라이스는 index.ts(공개 API)로만 불러옵니다. 안쪽 파일을 직접 가리키지 않는 것이 FSD 규칙입니다
import { UniversePage } from '@/pages/universe'

// Solid의 컴포넌트는 "한 번만 실행되는 함수"입니다. React와 달리 상태가 바뀌어도 이 함수가 다시 돌지 않습니다
export function App() {
  return <UniversePage />
}
