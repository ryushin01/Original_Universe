// 빌드한 서버 묶음으로 첫 화면을 HTML로 그려 dist/client/index.html에 넣습니다.
// (Solid가 브라우저에서 이 HTML을 이어받아 hydrate)
import { createHash } from 'node:crypto'
import { readFile, readdir, rm, writeFile } from 'node:fs/promises'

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

const rendered = template
  .replace('<!--app-head-->', `${preloads}\n    ${head}`)
  .replace('<!--app-html-->', html)

// 보안 정책(CSP): GitHub Pages는 응답 헤더를 붙일 수 없어 HTML의 meta로 넣습니다.
// 인라인 스크립트(Solid의 hydrate 준비 코드)는 내용 해시로만 허용해 'unsafe-inline'을 쓰지 않습니다.
const inlineHashes = [
  ...rendered.matchAll(/<script>([\s\S]*?)<\/script>/g),
].map(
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
const withCsp = rendered.replace(
  /<meta charset="utf-8" \/>/,
  (charset) =>
    `${charset}\n    <meta http-equiv="Content-Security-Policy" content="${csp}" />`,
)
if (withCsp === rendered)
  throw new Error(
    'index.html에서 <meta charset>을 찾지 못해 CSP를 넣지 못했습니다',
  )

await writeFile(htmlPath, withCsp)
await rm(serverDir, { recursive: true, force: true })
console.log('prerendered dist/client/index.html')
