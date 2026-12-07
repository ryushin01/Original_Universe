import { defineConfig } from 'vite'
import solid from 'vite-plugin-solid'

// GitHub Pages처럼 하위 경로에 올릴 때 BASE_PATH=/Original_Universe/ 로 빌드
const base = process.env.BASE_PATH ?? '/'

// Lightning CSS 대상 브라우저 (주 버전 << 16 | 부 버전 << 8)
const targets = {
  chrome: 111 << 16,
  edge: 111 << 16,
  firefox: 113 << 16,
  safari: (16 << 16) | (4 << 8),
}

/**
 * 첫 화면 묶음(app 조각)에 넣을 모듈인지. 3D 장면·셰이더(워커·엔진 조각), 처음 고르지 않는 패널,
 * 나중에 받는 설명(전승·천체 설명)은 빼서 따로 받는 조각으로 둠
 */
const LATER =
  /\/ui\/scene\/|\/lib\/(shaders|galaxyModel|cosmicWeb)\.ts|\/ui\/panels\/(Storm|Blast|BlackHole|Meteor|Sun|Build|Mythic|War)Panel\.tsx|\/ui\/panels\/DrakeCalculator\.tsx|\/galaxy\/drake\.ts|\/mythic\/lore\.ts|\/details\.ts/
const isFirstScreenModule = (id: string) =>
  (/\/src\/(app|shared|pages)\//.test(id) ||
    /\/node_modules\/solid-js\//.test(id)) &&
  !LATER.test(id)

export default defineConfig({
  base,
  // 첫 화면은 빌드 때 HTML로 그려 두고(scripts/prerender.mjs) 브라우저에서 이어받음
  plugins: [solid({ ssr: true })],
  resolve: { tsconfigPaths: true },
  css: {
    transformer: 'lightningcss',
    lightningcss: { targets },
  },
  build: {
    outDir: 'dist/client',
    // 한글 글꼴 조각(대부분 4KB 미만)을 CSS에 base64로 넣지 않고 파일로 둠.
    // 넣으면 쓰지 않는 글자까지 CSS에 실림
    assetsInlineLimit: (filePath) =>
      filePath.endsWith('.woff2') ? false : undefined,
    target: 'es2022',
    cssMinify: 'lightningcss',
    rolldownOptions: {
      output: {
        // 첫 화면에서 바로 쓰는 앱 코드를 한 조각(app)으로 모음. 그대로 두면 Rolldown이
        // 따로 받는 패널과 함께 쓰는 모듈을 작은 조각 여러 개로 나눠 brotli 압축 효율이 떨어짐
        codeSplitting: {
          groups: [{ name: 'app', test: isFirstScreenModule }],
        },
      },
    },
  },
  worker: { format: 'es' },
})
