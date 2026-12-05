# 아키텍처

결정 배경은 `docs/adr/001-prerendered-solid-with-render-worker.md`, 구조·상태·모델·렌더링의 자세한 설명은 `docs/development.md`, 빌드·배포는 `docs/deployment.md`, 성능은 `docs/performance.md`에 있습니다.

## 구성

Solid.js 1.9, Vite 8, three.js(렌더링 Web Worker + OffscreenCanvas), TypeScript 6. FSD 2.1 pages-first(`app` → `pages` → `shared`)이며 `pnpm lint:fsd`(Steiger)로 검사합니다.

| 위치                        | 역할                                                                                                               |
| --------------------------- | ------------------------------------------------------------------------------------------------------------------ |
| `src/app/`                  | 진입점(`entry-client` hydrate, `entry-server` 사전 렌더링), 전역 CSS 디자인 토큰                                   |
| `src/pages/universe/model/` | 시뮬레이션 모델: 궤도·태양 진화·기후, 충돌·태양 폭풍·별 폭발·N체, 세계 엔진(`tick`), 신화·세력전, 규모별 천체 자료 |
| `src/pages/universe/lib/`   | GLSL 셰이더, 은하·우주 거미줄 생성기                                                                               |
| `src/pages/universe/ui/`    | 소개, 뷰포트, 규모 사다리, 목적지 띠, 패널, 정보 카드, 3D 엔진(`ui/scene`)                                         |
| `src/shared/`               | 공용 UI(Button, Tabs, RangeField, SelectField, ChoiceGroup, StatusMessage, ToggleButton), i18n, 설정               |
| `public/`                   | 텍스처·3D 모델·아이콘·서비스 워커(`sw.js`)                                                                         |

## 데이터 흐름

```
조작(패널·키보드) ─▶ 세계 엔진 tick(순수 함수, 불변 WorldState) ─▶ Solid 신호(0.2초마다) ─▶ 패널·카드
                                         │
                                         └─▶ 뷰포트가 바뀐 프레임만 렌더링 워커로 전송 ─▶ three.js(OffscreenCanvas)
```

- 화면 상태(규모·선택·카메라 대상·보기 설정)는 `model/view.ts`에 따로 둡니다
- 공유 링크(`?s=`)와 브라우저 저장은 시각·예산·구조물·바뀐 궤도·사라진 천체·지구와 기지 상태만 담습니다(진행 중인 사건이 있으면 막음)

## 렌더링 경로

워커 경로가 기본이고 OffscreenCanvas·모듈 워커·WebGL을 쓸 수 없으면 같은 엔진(`Engine.ts`)을 메인 스레드에서 돌립니다. 숨은 탭에서는 엔진 루프를 멈춥니다.

## 언어

화면 문구는 `[한국어, 영어]` 쌍(`ui/messages.ts`, `ui/panels/messages.ts`)으로 적고 `t(키, 값)`으로 씁니다. 자료 이름·설명은 `both(한국어, 영어)`입니다.

## 오프라인

실행 중 외부 요청이 없고, 서비스 워커가 설치 때 `assets/`·텍스처·모델·아이콘(약 8 MB)을 받아 둡니다. 서버까지 끊긴 다시 방문에서도 3D가 뜹니다(`docs/deployment.md`).
