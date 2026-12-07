# ADR-001: 사전 렌더링한 Solid 화면과 Web Worker(OffscreenCanvas)의 three.js 렌더링

- 상태: 승인됨
- 작성일: 2026-11-13

## 배경

3D 우주 시뮬레이터는 three.js 묶음이 크고 셰이더 컴파일이 오래 걸려, 메인 스레드에서 그리면 첫 화면과 조작이 멈춥니다. 서버 없는 정적 사이트(GitHub Pages)로 공개하고, 인터넷이 끊겨도 다시 방문하면 열려야 합니다.

## 검토한 대안

1. 메인 스레드에서 three.js를 그리는 클라이언트 렌더링 앱
2. 메인 스레드에서 그리되 첫 화면만 사전 렌더링
3. 화면은 사전 렌더링 + hydrate하고, 3D는 Web Worker에서 OffscreenCanvas로 그리는 방식(대체로 메인 스레드 엔진)

## 결정

3번. Solid.js 화면을 빌드 때 `vite build --ssr`로 HTML로 그려 두고(`scripts/prerender.mjs`) 브라우저에서 hydrate합니다. 뷰포트가 캔버스를 `transferControlToOffscreen()`으로 렌더링 워커(`ui/scene/render.worker.ts`)에 넘기고, 메인 스레드는 화면 글자와 조작만 맡습니다. OffscreenCanvas·모듈 워커를 쓸 수 없거나 WebGL을 못 열면 같은 엔진을 메인 스레드에서 돌립니다. 서비스 워커가 설치 때 모든 자산을 받아 둡니다.

## 이유

- 메인 스레드가 three.js 묶음을 받지도 셰이더를 컴파일하지도 않아 첫 화면과 조작이 멈추지 않습니다(`docs/performance.md`)
- 사전 렌더링한 HTML이 첫 페인트를 책임지고, 서버가 필요 없어 정적 호스팅으로 충분합니다
- 시뮬레이션 상태(`WorldState`)는 불변 객체이고 엔진(`tick`)은 순수 함수라 워커로 상태를 복사해 보내기 쉽고 테스트하기 쉽습니다

## 결과와 주의

- 워커에는 DOM이 없어 OrbitControls는 대리 요소(`inputProxy.ts`)를 듣고, 이름표 위치만 워커가 계산해 메인이 DOM을 옮깁니다
- 상태가 매 프레임 워커로 복사되므로 끝난 사건을 지웁니다(`pruneFinished`)
- E2E는 GPU 없이 SwiftShader로 돌고, 시각 회귀는 3D 캔버스를 가립니다
- 하위 경로 배포(`BASE_PATH`) 때문에 `public` 파일은 `import.meta.env.BASE_URL`을 붙여 부릅니다

## 이후 변경

- 2026-12-08(1.15.0): 결정은 그대로이고, 사전 렌더링 HTML에는 우주 관리 패널의 고른 탭만 넣습니다. 나머지 탭은 hydrate 뒤 한가할 때 하나씩 그립니다. `index.html`이 174.8 KB → 79.5 KB로 줄고, hydrate 때 만드는 패널이 9개 → 1개가 됐습니다(`docs/performance.md`).
