/**
 * 서버(정확히는 빌드할 때의 Node.js) 쪽 진입점입니다.
 *
 * `vite build --ssr`이 이 파일을 묶어 dist/server에 두고, scripts/prerender.mjs가 render()를 불러
 * 받은 HTML을 dist/client/index.html에 끼워 넣습니다. 실행 중인 서버는 없고 빌드 때 한 번만 돕니다.
 */
// renderToString: 컴포넌트를 HTML 문자열로, generateHydrationScript: 브라우저가 이어받을 때 필요한 작은 스크립트
import { generateHydrationScript, renderToString } from 'solid-js/web'
import { App } from './App'

/** 첫 화면 HTML과 <head>에 넣을 스크립트를 돌려줍니다 */
export function render() {
  return {
    // 본문에 들어갈 HTML (브라우저의 entry-client가 이 HTML을 이어받음)
    html: renderToString(() => <App />),
    // 이어받기 전에 일어난 클릭 같은 이벤트를 기억해 두는 스크립트. <head>에 넣습니다
    head: generateHydrationScript(),
  }
}
