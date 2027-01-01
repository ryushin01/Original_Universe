# 아키텍처

결정 배경은 `docs/adr/001-prerendered-solid-with-render-worker.md`, 구조·상태·모델·렌더링의 자세한 설명은 `docs/DEVELOPMENT.md`, 흐름별 그림은 `docs/sequence-diagrams.md`, 빌드·배포는 `docs/DEPLOYMENT.md`, 성능은 `docs/performance.md`에 있습니다.

## 구성

Solid.js 1.9, Vite 8, three.js(렌더링 Web Worker + OffscreenCanvas), TypeScript 6. FSD 2.1 pages-first(`app` → `pages` → `shared`)이며 `pnpm lint:fsd`(Steiger)로 검사합니다.

| 위치                        | 역할                                                                                                                                                                                      |
| --------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `src/app/`                  | 진입점(`entry-client` hydrate, `entry-server` 사전 렌더링), 전역 CSS 디자인 토큰                                                                                                          |
| `src/pages/universe/model/` | 시뮬레이션 모델: 궤도·태양 진화·기후, 충돌·태양 폭풍·별 폭발·N체, 세계 엔진(`tick`), 신화 모드·우주 대전·문명 단계, 규모별 천체 자료                                                      |
| `src/pages/universe/lib/`   | GLSL 셰이더, 은하·우주 거미줄 생성기                                                                                                                                                      |
| `src/pages/universe/ui/`    | 소개, 뷰포트, 규모 사다리, 목적지 띠, 패널, 정보 카드, 3D 엔진(`ui/scene`), 따로 받는 묶음(`lazyChunk.ts`)                                                                                |
| `src/shared/`               | 공용 UI(Button, Tabs, RangeField, SelectField, ChoiceGroup, StatusMessage, ToggleButton, Logotype), i18n, 설정, 도우미(`lib`: 수학·좌표, 브라우저 `browser.ts`, 객체 `object.ts`, 저장소) |
| `public/`                   | 텍스처·3D 모델·아이콘·서비스 워커(`sw.js`)                                                                                                                                                |

## 데이터 흐름

```
조작(패널·키보드) ─▶ 세계 엔진 tick(순수 함수, 불변 WorldState) ─▶ Solid 신호(0.2초마다) ─▶ 패널·카드
                                         │
                                         └─▶ 뷰포트가 바뀐 프레임만 렌더링 워커로 전송 ─▶ three.js(OffscreenCanvas)
```

- 화면 상태(규모·선택·카메라 대상·보기 설정)는 `model/view.ts`에 따로 둡니다
- 0.2초마다 바뀌는 상태로 목록을 그릴 때는 값이나 자리로 그려(`SelectField`·`ChoiceGroup`·`Index`) DOM을 지우고 다시 만들지 않습니다. 우주 관리 패널의 탭은 고른 탭만 먼저 그리고 나머지는 한가할 때 하나씩 미리 그립니다(`shared/ui/tabs`)
- 공유 링크(`?s=`)와 브라우저 저장은 시각·예산·구조물·바뀐 궤도·사라진 천체·지구와 기지 상태만 담습니다(진행 중인 사건이 있으면 막음)

## 렌더링 경로

워커 경로가 기본이고 OffscreenCanvas·모듈 워커·WebGL을 쓸 수 없으면 같은 엔진(`Engine.ts`)을 메인 스레드에서 돌립니다. 숨은 탭에서는 엔진 루프를 멈춥니다.

태양계 장면(`ui/scene/solar/SolarScene.ts`)은 천체·재해·구조물을 직접 그리고, 우주적 존재(`beings/BeingLayer.ts`)·우주 대전(`war/WarLayer.ts`)·문명 함대(`civ/CivFleetLayer.ts`)는 층으로 나눠 붙입니다. 존재의 3D 몸·모델 해독기는 처음 나타날 때 따로 받습니다(`beings/bodies.ts`).

## 지연 불러오기

첫 화면 묶음을 가볍게 하려고 다음은 필요할 때 따로 받습니다: 처음 고르지 않는 패널 8개(`ControlPanel`의 `lazy`, 한가할 때 미리 받음), 3D 엔진(워커 안 또는 대체 경로), 우주적 존재 전승 설명(`mythicLore.ts`), 별·은하 설명(`skyDetails.ts`, 둘 다 `lazyChunk.ts`로 한 번만 받고 실패하면 다음에 다시), 존재 3D 몸과 GLTFLoader, 작은 천체의 실제 모양, 나머지 한글 글꼴 조각(`attachRestFonts`).

## 우주 지도 (`/cosmos/`)

시뮬레이터와 따로 받는 두 번째 페이지입니다(`src/pages/cosmos`). `scripts/prerender.mjs`가 같은 틀에 제목과 소개만 담은 `cosmos/index.html`을 만들고, `entry-client`가 주소를 보고 지도를 그때 불러옵니다.

- 좌표는 태양을 가운데 둔 적도 좌표(파섹)입니다. 수백 km에서 400억 광년까지 한 장면에 담으려고 카메라를 원점에 두고 천체가 반대로 움직입니다. 깊이 검사 없이 그리는 순서로 겹칩니다.
- 이동은 van Wijk·Nuij의 확대·이동 곡선(`model/flight.ts`)을 따릅니다. 거리 눈금(`model/scale.ts`)과 카메라 거리는 서로 바꿀 수 있어 손잡이·굴리기·키보드가 함께 움직입니다.
- 별 목록과 이름을 먼저 받고, 먼 은하·퀘이사·배경 복사는 그 거리에 다가갈 때 받습니다. HYG에 없는 별(`hosts.json`)과 왜소은하(`dwarfs.json`)는 지도를 연 뒤에 더하고, 외계 행성(`worlds.json`)과 우주선의 길(`paths/`)은 그 정보 창을 열 때 받습니다.
- 정보 창의 본문은 종류마다 `ui/StarBody`·`PlanetBody`·`CraftBody`로 나눴고, 창을 열 때 받는 자료는 `ui/parts.tsx`의 `createLoad`·`Loaded`(받는 중·실패·다시 시도)를 함께 씁니다.
- 주소: `?at=<0~8>`(눈금), `?go=<종류:이름>`(천체). 시뮬레이터는 `?open=<탭>`으로 재해 탭을 바로 엽니다.

## 언어

화면 문구는 `[한국어, 영어]` 쌍(`ui/messages.ts`, `ui/panels/messages.ts`)으로 적고 `t(키, 값)`으로 씁니다. 자료 이름·설명은 `both(한국어, 영어)`입니다.

## 오프라인

실행 중 외부 요청이 없고, 서비스 워커가 설치 때 `assets/`·텍스처·모델·아이콘(약 10 MB)을 받아 둡니다. 다가갈 때만 쓰는 고해상도 지도(`textures-hd/`, 약 4 MB)는 처음 쓸 때 받아 캐시에 남깁니다. 우주 지도 자료(`cosmos/`, 약 15 MB)도 같아서, 오프라인에서는 본 적 있는 것만 나옵니다. 서버까지 끊긴 다시 방문에서도 3D가 뜹니다(`docs/DEPLOYMENT.md`).

첫 화면에서 바로 쓰는 앱 코드는 `vite.config.ts`의 `codeSplitting.groups`로 한 조각(`app-*.js`)에 모읍니다. 그대로 두면 Rolldown이 따로 받는 조각과 함께 쓰는 모듈을 작은 조각 여러 개로 나눠 압축 효율이 떨어집니다. 새로 뗄 모듈은 그 설정의 `LATER` 목록에도 더합니다.

## 주석

소스는 신입 프론트엔드 개발자가 따라 읽을 수 있게 파일 머리말과 줄별 설명 주석을 둡니다(1.15.1). GLSL 문자열 안에는 한글 주석을 넣지 않고 문자열 밖 주석에 씁니다(문자열 안 글자는 묶음과 화면 글꼴 글자 수에 들어감).
