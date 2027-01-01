/**
 * 브라우저 쪽 진입점입니다. index.html의 <script>가 이 파일을 불러옵니다.
 *
 * 이 프로젝트는 빌드할 때 첫 화면을 HTML로 미리 그려 두고(사전 렌더링),
 * 브라우저에서는 그 HTML에 이벤트와 반응성만 붙입니다. 이 "이어받기"를 hydrate라고 부릅니다.
 * 빈 화면에서 처음부터 그리는 것(render)보다 첫 화면이 빨리 보입니다.
 */
// hydrate: 이미 있는 HTML을 이어받음, render: 빈 요소에 새로 그림 (둘 다 Solid의 웹 렌더러)
import { hydrate, render } from 'solid-js/web'
// 영문·숫자 글꼴(Audiowide). CSS 파일을 import하면 Vite가 묶음 CSS에 넣어 줍니다
import '@fontsource/audiowide/latin-400.css'
// 한글 글꼴(프리젠테이션) 중 화면에 실제로 쓰는 글자만 담은 파일 (pnpm fonts가 만듦)
import './styles/fonts/freesentation.css'
// 한글 큰 제목 글꼴(학교안심 별빛하늘) 중 제목 글자만 담은 파일. 제목이 화면에 나올 때 받습니다
import './styles/fonts/byeolbichhaneul.css'
// 디자인 토큰(색·간격·글꼴 변수)과 전역 스타일
import './styles/global.css'
// 끝에 ?url을 붙이면 CSS 내용이 아니라 "그 파일의 주소(문자열)"를 받습니다.
// 나머지 한글 글꼴 CSS는 지금 넣지 않고, 아래에서 나중에 <link>로 붙이려고 주소만 받아 둡니다
import restFontsCss from './styles/fonts/freesentation-rest.css?url'
import { App } from './App'
import { attachRestFonts } from './lib/attachRestFonts'

// 앱을 그릴 자리. 끝의 !는 "null이 아님"을 TypeScript에 알리는 표시입니다 (index.html에 #app이 늘 있음)
const root = document.getElementById('app')!
// 자식 요소가 있으면 사전 렌더링한 HTML이 들어 있다는 뜻이므로 이어받고(hydrate),
// 개발 서버처럼 비어 있으면 새로 그립니다(render). 첫 인자는 "컴포넌트를 돌려주는 함수"여야 합니다
// 우주 지도(/cosmos/)는 따로 받는 페이지입니다. 첫 화면 묶음에 넣지 않으려고 주소를 보고 그때 불러옵니다
if (window.location.pathname.endsWith('/cosmos/'))
  void import('@/pages/cosmos').then(({ CosmosPage }) => {
    root.replaceChildren()
    render(() => <CosmosPage />, root)
  })
else if (root.firstElementChild) hydrate(() => <App />, root)
else render(() => <App />, root)
// 화면 글자 파일에 없는 한글(사용자가 입력한 글자 등)을 위한 글꼴 조각은 첫 화면을 그린 뒤 한가할 때 붙입니다
attachRestFonts(restFontsCss)
