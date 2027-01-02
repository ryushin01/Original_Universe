// 빌드한 서버 묶음으로 첫 화면을 HTML로 그려 dist/client/index.html에 넣고, 우주 지도 페이지(cosmos/index.html)를 만듭니다.
// (Solid가 브라우저에서 이 HTML을 이어받아 hydrate)
import { createHash } from 'node:crypto'
import { mkdir, readFile, readdir, rm, writeFile } from 'node:fs/promises'

const distUrl = new URL('../dist/', import.meta.url)
const htmlPath = new URL('client/index.html', distUrl)
const serverDir = new URL('server/', distUrl)

// Windows의 C:\ 같은 경로는 import()가 URL로 읽지 못하므로 file:// 주소로 불러옴
const { render } = await import(new URL('entry-server.js', serverDir).href)
const { html, head } = render()
const template = await readFile(htmlPath, 'utf8')
if (
  !template.includes('<!--app-html-->') ||
  !template.includes('<!--app-head-->')
)
  throw new Error('index.html에 사전 렌더링 자리 표시가 없습니다')

// 첫 화면 글꼴 미리 받기: 화면 글자 조각(*-ui-*.woff2)과 영문 제목 글꼴은 CSS를 읽고 그 글꼴을 쓰는
// 글자가 처음 그려질 때에야 요청됩니다. 그러면 대체 글꼴로 먼저 그린 뒤 바뀌면서(font-display: swap)
// 불러오기 화면 문구의 줄 수가 달라져 레이아웃 이동(CLS)이 생기므로, HTML 머리에서 바로 받기 시작합니다.
// 경로 앞부분(BASE_PATH)은 Vite가 넣은 첫 화면 CSS 링크에서 그대로 가져옵니다.
const assetBase = template.match(/href="([^"]*)assets\/[^"]+\.css"/)?.[1]
if (assetBase === undefined)
  throw new Error('index.html에서 첫 화면 CSS 링크를 찾지 못했습니다')
const fonts = (await readdir(new URL('client/assets/', distUrl)))
  .filter((name) =>
    /(-ui-|^audiowide-latin-400-normal-)[\w-]+\.woff2$/.test(name),
  )
  .sort()
const preloads = fonts
  .map(
    (name) =>
      `<link rel="preload" href="${assetBase}assets/${name}" as="font" type="font/woff2" crossorigin>`,
  )
  .join('\n    ')

/**
 * 보안 정책(CSP): GitHub Pages는 응답 헤더를 붙일 수 없어 HTML의 meta로 넣습니다.
 * 인라인 스크립트(Solid의 hydrate 준비 코드)는 내용 해시로만 허용해 'unsafe-inline'을 쓰지 않습니다.
 */
function withPolicy(page) {
  const inlineHashes = [...page.matchAll(/<script>([\s\S]*?)<\/script>/g)].map(
    ([, code]) =>
      `'sha256-${createHash('sha256').update(code).digest('base64')}'`,
  )
  const csp = [
    "default-src 'self'",
    // meshopt 해독기(모델)는 WebAssembly라 'wasm-unsafe-eval'이 필요(메인 스레드로 그릴 때)
    `script-src 'self' 'wasm-unsafe-eval' ${inlineHashes.join(' ')}`.trim(),
    // Solid가 쓰는 style 속성
    "style-src 'self' 'unsafe-inline'",
    // three.js가 모델 안 그림을 blob: 주소로 읽음
    "img-src 'self' data: blob:",
    "font-src 'self'",
    "connect-src 'self' data: blob:",
    "worker-src 'self' blob:",
    "manifest-src 'self'",
    "object-src 'none'",
    "base-uri 'self'",
    "form-action 'self'",
  ].join('; ')
  // 다른 스크립트보다 먼저 적용되도록 <meta charset> 바로 뒤에 둡니다.
  const secured = page.replace(
    /<meta charset="utf-8" \/>/,
    (charset) =>
      `${charset}\n    <meta http-equiv="Content-Security-Policy" content="${csp}" />`,
  )
  if (secured === page)
    throw new Error(
      'index.html에서 <meta charset>을 찾지 못해 CSP를 넣지 못했습니다',
    )
  return secured
}

await writeFile(
  htmlPath,
  withPolicy(
    template
      .replace('<!--app-head-->', `${preloads}\n    ${head}`)
      .replace('<!--app-html-->', html),
  ),
)

// 우주 지도(/cosmos/): 3D가 화면의 전부라 미리 그릴 것이 없으므로, 같은 틀에 제목과 소개만 담아 둡니다.
// 브라우저에서는 entry-client가 주소를 보고 이 글을 지우고 지도를 그립니다.
const COSMOS = {
  title: '우주 지도 · ORIGINAL UNIVERSE',
  description:
    '지구 둘레에서 관측 가능한 우주의 끝까지, 실제 별 10만 개와 은하 20만 개를 제자리에 놓은 3D 우주 지도. 행성·별·성운·은하·우주선을 이름으로 찾아 광속으로 날아갑니다',
  alt: '우주 거대 구조의 은하들이 실처럼 이어진 3D 우주 지도와 거리 눈금',
}
const HOME = 'https://ryushin01.github.io/Original_Universe/'
/** 바뀐 것이 없으면 틀이 달라진 것이므로 빌드를 멈춤 */
const swap = (page, pattern, value) => {
  const next = page.replace(pattern, value)
  if (next === page)
    throw new Error(`우주 지도 페이지에서 바꿀 곳이 없습니다: ${pattern}`)
  return next
}
const meta = (name, value) => [
  new RegExp(`(<meta\\s+(?:name|property)="${name}"\\s+content=")[^"]*`),
  `$1${value}`,
]
/**
 * 날씨 지구본에서 넘어왔을 때 첫 화면부터 덮는 것. 지도 코드가 뜨기 전에는 맨 화면이 잠깐 보이므로,
 * 문서를 읽는 동안 표시를 달고 떠난 화면의 마지막 그림(src/pages/cosmos/ui/warp/frame.ts)으로 덮습니다.
 */
const COVER = `<style>#arriving{display:none}html[data-arriving] #arriving{display:block;position:fixed;inset:0;z-index:1000;background:var(--warp-frame,linear-gradient(transparent,transparent)) center/100% 100%,radial-gradient(ellipse at center,#1d4273 0%,#16294a 9%,#0f1626 30%,#07080d 73%)}</style>
    <script>(function(){if(!/[?&]from=earth(&|$)/.test(location.search))return;var d=document.documentElement;d.setAttribute("data-arriving","");try{var f=sessionStorage.getItem("warp-frame");sessionStorage.removeItem("warp-frame");if(f&&f.indexOf("data:image/")===0)d.style.setProperty("--warp-frame",'url("'+f+'")')}catch(e){}})()</script>`
let cosmos = template.replace('<!--app-head-->', () => COVER)
for (const [pattern, value] of [
  [/<title>[^<]*/, `<title>${COSMOS.title}`],
  meta('description', COSMOS.description),
  meta('og:title', COSMOS.title),
  meta('og:description', COSMOS.description),
  meta('og:url', `${HOME}cosmos/`),
  meta('og:image', `${HOME}cosmos/og.jpg`),
  meta('og:image:alt', COSMOS.alt),
  [/(rel="canonical"\s+href=")[^"]*/, `$1${HOME}cosmos/`],
  [
    '<div id="app">',
    '<div id="arriving" aria-hidden="true"></div>\n    <div id="app">',
  ],
  [
    '<!--app-html-->',
    `<main><h1>${COSMOS.title}</h1><p>${COSMOS.description}</p></main>`,
  ],
])
  cosmos = swap(cosmos, pattern, value)
await mkdir(new URL('client/cosmos/', distUrl), { recursive: true })
await writeFile(
  new URL('client/cosmos/index.html', distUrl),
  withPolicy(cosmos),
)

await rm(serverDir, { recursive: true, force: true })
console.log('prerendered dist/client/index.html, dist/client/cosmos/index.html')
