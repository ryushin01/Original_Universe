# ORIGINAL UNIVERSE - 우주 환경·재해 대응 시뮬레이터

[![CI](https://github.com/ryushin01/Original_Universe/actions/workflows/ci.yml/badge.svg?branch=main)](https://github.com/ryushin01/Original_Universe/actions/workflows/ci.yml)
![version](https://img.shields.io/badge/version-1.29.0-7c9cff)

태양계에서 우주 거대 구조까지 오가며 소행성 충돌, 태양 폭풍, 초신성·감마선 폭발, 블랙홀 근접 통과, 유성우, 태양의 노화, 신화 속 우주적 존재의 격돌을 일으키고 다이슨 스웜·링월드·궤도 이동 같은 우주 구조물로 대응해 보는 3D 우주 시뮬레이터입니다. [TerraNova](https://github.com/ryushin01/TerraNova)의 우주판입니다.

**[데모 바로 보기](https://ryushin01.github.io/Original_Universe/)** · [우주 지도](https://ryushin01.github.io/Original_Universe/cosmos/) · [Storybook](https://ryushin01.github.io/Original_Universe/storybook/)

> **프로젝트 상태:** 1.0.0으로 정식 공개한 **개인 프로젝트**입니다. 행성 위치는 NASA JPL 궤도 요소로 계산하지만, 태양 진화·기후·피해 규모·우주 구조물은 단순화한 모델이라 교육·탐색용으로만 쓰세요. 디자인은 [Space Advisor](https://www.cssdesignawards.com/sites/space-advisor/28977/)(Akufen)를, 소개 화면은 [Árstraumur](https://arstraumur.music/)의 불러오기 화면과 스크롤 우주 여정 구성을, 우주 지도는 [Unknown Signal](https://unknownsignal.cloud/universe)을 참고했습니다(글·로고·그림·코드는 이 프로젝트에서 직접 만듦).

## 목차

- [핵심 화면](#핵심-화면)
- [주요 기능](#주요-기능)
- [기술 스택](#기술-스택)
- [시작하기](#시작하기)
- [프로젝트 구조](#프로젝트-구조)
- [문서](#문서)
- [웹 폰트](#웹-폰트)
- [출처](#출처)

## 핵심 화면

| 우주 지도: 초은하단                                                                                                                                  | 우주 지도: 찾아간 토성                                                                                                                |
| ---------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------- |
| ![수만 개의 은하가 실처럼 이어지고 라니아케아·페르세우스-물고기 초은하단 이름표와 아래쪽 거리 눈금 아홉 개가 있는 우주 지도](docs/images/cosmos.jpg) | ![고리를 두른 토성을 가까이 보고 오른쪽 창에 중력·하루·평균 기온과 펼쳐 보는 날씨 칸이 있는 우주 지도](docs/images/cosmos-saturn.jpg) |

| 우주 지도: 날씨 지구본과 오가는 미션                                                                                          |
| ----------------------------------------------------------------------------------------------------------------------------- |
| ![달 위에 떠 있는 귀환선과, 오른쪽 창에서 돌아올 길 셋 가운데 하나를 고르는 우주 지도의 미션](docs/images/cosmos-mission.jpg) |

| 소개 화면                                                                                                                                                                                              | 태양계와 목적지 정보                                                                                      |
| ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | --------------------------------------------------------------------------------------------------------- |
| ![오른쪽에 3D 지구, 왼쪽에 서울 좌표 표지와 필기체 Original Universe 로고, 소개 문장과 탐사 시작·둘러보기 버튼, 위쪽에 지구·달·태양·태양계·우리 은하 구간 메뉴가 있는 소개 화면](docs/images/home.jpg) | ![태양계 전체와 왼쪽 우주 관리 패널, 오른쪽 지구 정보 카드(질량·반지름·탐사 단계)](docs/images/solar.jpg) |

| 토성과 측지선 선택 표시                                                                           | 캐링턴급 태양 폭풍                                                                                             |
| ------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------- |
| ![고리가 행성에 그림자 띠를 드리운 토성을 정이십면체 선이 감싼 근접 화면](docs/images/saturn.jpg) | ![태양에서 퍼져 나간 캐링턴급 코로나 질량 방출 껍질이 금성과 지구 쪽으로 다가가는 모습](docs/images/storm.jpg) |

| 태양 근접 (홍염·활동 영역)                                                                                                                  | 핼리 혜성 핵 (땅콩 모양)                                                                                   |
| ------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------- |
| ![가운데는 따뜻한 흰빛, 가장자리는 주황으로 어두워지고 붉은 홍염이 솟으며 쌀알 무늬와 작은 흑점이 있는 태양 근접 화면](docs/images/sun.jpg) | ![울퉁불퉁한 땅콩 모양의 어두운 핼리 혜성 핵과 오른쪽 정보 카드(질량·반지름·자전)](docs/images/halley.jpg) |

| 블랙홀 근접 통과                                                                                                     | 우주적 존재의 격돌                                                                                                                                                                                                                 |
| -------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| ![태양계를 지나가는 태양 10배 질량의 블랙홀과 질량·거리·속도·단계를 보여 주는 정보 카드](docs/images/black-hole.jpg) | ![태양 곁에서 붉은 빛 면과 선으로 그린 3D 주작(불꽃 깃을 단 새)과 푸른 3D 현무(뱀 꼬리를 감은 거북)가 번개 선으로 맞붙고, 왼쪽 패널에 상성·승산·일으킬 재해 미리보기, 오른쪽에 주작 정보 카드가 있는 화면](docs/images/mythic.jpg) |

| 아펩의 강림과 태양 잠식                                                                                                                                   | 우리 은하                                                                           |
| --------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------- |
| ![아펩에게 물려 초승달처럼 한쪽이 어두워진 태양과 측지선 선택 표시, 왼쪽 패널에 아펩 강림 카드와 재앙까지 남은 시간이 있는 화면](docs/images/descent.jpg) | ![막대 나선 은하와 태양의 공전 궤도, 은하 중심 블랙홀 표지](docs/images/galaxy.jpg) |

| 우주 대전                                                                                                                                                                                                                                                                    | 은하 사이를 질러가는 레이저                                                                                         |
| ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------- |
| ![지구 곁에서 왼쪽 붉은 악시스 함대와 오른쪽 푸른 더 얼라이언스 함대가 붉은·푸른 레이저를 주고받고, 함대 뒤 위쪽에 붉은 수르트와 푸른 현무, 아래쪽에 붉은 전쟁 거신병과 푸른 방벽 거신이 떠 있으며, 정보 카드에 두 세력의 주포와 남은 전력이 있는 화면](docs/images/war.jpg) | ![우주 대전이 벌어지는 동안 국부 은하군의 은하들 사이를 붉고 푸른 레이저가 가로지르는 모습](docs/images/lasers.jpg) |

| 문명 단계 Ⅱ단계 (다이슨 구·함대)                                                                                                                                                        | 문명 단계 Ⅲ단계 (이웃 별의 다이슨 구)                                                                                                                           |
| --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| ![문명 단계를 Ⅱ단계 항성 문명으로 올려 금빛 측지선 다이슨 구와 다이슨 스웜·링월드가 태양을 감싸고, 그 바깥을 지구 연방 함대가 도는 태양계와 왼쪽 문명 단계 고르기](docs/images/civ.jpg) | ![문명 단계를 Ⅲ단계 은하 문명으로 올려 이웃 별들이 푸른 측지선 다이슨 구에 감싸이고 안에서 붉은 적외선빛만 새어 나오는 이웃 별 규모 화면](docs/images/civ3.jpg) |

| 우주 거대 구조                                                                          | 모바일                                                                                                                                      |
| --------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------- |
| ![젤도비치 근사로 그린 우주 거미줄과 라니아케아·슬론 장성 표지](docs/images/cosmic.jpg) | <img src="docs/images/mobile.jpg" alt="모바일 화면: 위쪽 3D 태양계와 카메라 버튼, 아래 규모 선택·목적지 목록과 하단 이동 메뉴" width="240"> |

## 주요 기능

버전별 세부 목록은 [버전 기록](CHANGELOG.md), 계산 모델은 [개발 가이드](docs/DEVELOPMENT.md)에 있습니다.

| 구분                    | 내용                                                                                                                                                                                                                                                                                                                                                       |
| ----------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 소개 화면               | 필기체 로고가 써지는 불러오기 화면(실제 진행률, 건너뛰기)과 스크롤로 지구 → 달 → 태양 → 태양계 → 우리 은하를 도는 둘러보기. 움직임 줄이기 대응                                                                                                                                                                                                             |
| 5단계 규모              | 태양계 → 이웃 별(1,000광년) → 우리 은하 → 국부 은하군 → 우주 거대 구조. 규모마다 3D 장면·목적지 목록·정보 카드, 이름은 한국어·영어 함께 표기                                                                                                                                                                                                               |
| 태양계                  | JPL 궤도 요소로 계산한 행성·위성·왜소 행성·혜성, IAU 자전축, 소행성대·카이퍼 벨트, 거주 가능 영역, 압축·실제 거리 보기                                                                                                                                                                                                                                     |
| 3D 천체 표현            | 지구 바다 반사·대기 산란·노을·구름 그림자·도시 불빛, 토성 고리 그림자, 일식·월식, 가스 행성 띠의 흐름, 실제 고도로 그린 지형(달·화성·지구·수성·세레스), 다가가면 바뀌는 고해상도 지도(지구 4K, 수성·달·화성·목성 2K)                                                                                                                                       |
| 이름난 별·천체          | 1등성과 별자리·동양 이름·동반성, 신성 5곳, 초신성 잔해 6곳, 국부 은하군 밖 이웃 은하 5곳, 견우·직녀 같은 신화·기록                                                                                                                                                                                                                                         |
| 시간                    | 1시간/초부터 10억 년/초까지. 태양 나이에 따른 광도·반지름·질량 변화(적색 거성 → 행성상 성운 → 백색 왜성)                                                                                                                                                                                                                                                   |
| 충돌·편향               | 지름 10m~100km 소행성·혜성의 에너지·크레이터·피해 단계, 운동 충돌체·중력 견인선·핵폭발 편향                                                                                                                                                                                                                                                                |
| 태양 폭풍               | 강한 폭풍~슈퍼 플레어 코로나 질량 방출의 확산·도착 시간·오로라·전력망 피해, 경보 위성·전력망 보호                                                                                                                                                                                                                                                          |
| 별 폭발                 | 초신성(베텔게우스 등 4곳)·감마선 폭발·킬로노바·마그네타 거대 플레어와 오존층 감소·잔해 도착                                                                                                                                                                                                                                                                |
| 블랙홀·떠돌이 별        | 별·떠돌이 행성·블랙홀의 근접 통과를 N체(요시다 4차)로 계산해 궤도 변화·방출·조석 파괴, 태양을 블랙홀로 바꾸는 사고 실험                                                                                                                                                                                                                                    |
| 유성우                  | 실제 9개 유성우의 극대 날짜와 모혜성 먼지 띠, 유성 폭풍                                                                                                                                                                                                                                                                                                    |
| 우주적 존재 (신화 모드) | 신화·전승·창작 속 존재 94종(아우터 갓부터 신수 40종·영수 12종·거대 로봇까지)의 격돌과 강림. 오행 상극·빛의 봉인·전승의 맞수로 승산이 정해지고 우주적 재해 15종을 일으킴. 빛나는 면과 선으로 그린 3D 몸                                                                                                                                                     |
| 우주 대전               | 스페이스 오페라 모드: 12세력의 함대 전쟁(란체스터 제곱 법칙, 특수 작전 21종), 한 편에 최대 20명까지 가세하는 신적 존재의 일격과 결투, 대형 병기 11종, 3D 함대와 은하 사이를 가로지르는 레이저                                                                                                                                                              |
| 우주 구조물·문명 단계   | 구조물 16종(행성 방위 요격망, L1 차양, 다이슨 스웜·구, 링월드, 항성 엔진 등). **문명 단계**(카르다쇼프: 고대·산업 혁명기·지금·Ⅰ·Ⅱ·Ⅲ단계)를 고르면 그 단계의 에너지·구조물·함대·폐열이 바뀜                                                                                                                                                                 |
| 문명                    | 지구·우주 인구, 쓰는 에너지와 카르다쇼프 척도(0\~Ⅵ단계 사다리, 다음 단계까지의 배수와 도달 해), 에너지에 따라 늘어나는 예산                                                                                                                                                                                                                                |
| 은하·우주               | 절차적 막대 나선 은하와 은하 1년, 안드로메다와의 충돌(제한된 N체), 우주 나이에 따라 자라는 우주 거미줄, 실제 거대 구조 17곳                                                                                                                                                                                                                                |
| 우주 지도               | 실제 별 109,401개와 은하 21만여 개를 제자리에 놓은 3D 지도(`/cosmos/`). 거리 눈금 아홉 개, 한국어·영어 찾기와 광속 이동, 성운 69곳·우주선 100대·황도 별자리, 천체마다 날씨와 사실(행성·위성 22곳, 외계 행성 6,461개, 우주선이 들른 곳과 날짜), 도시에서 떠나는 여행 영상, 날씨 지구본과 오가는 미션 넷(귀환선 구조·태양 폭풍 추적·보이저의 길·소행성 막기) |
| 미션                    | 충돌 회피 작전(2026 PDC), 태양 극대기 버티기, 붉은 행성의 봄, 지구를 옮겨라, 아펩을 막아라 — 결과 대화상자                                                                                                                                                                                                                                                 |
| 저장·공유·언어          | 주소 공유 링크(공유 미리보기 그림)와 브라우저 저장, 한국어·영어 전환, 홈 화면 설치와 오프라인 캐시                                                                                                                                                                                                                                                         |

## 기술 스택

![SolidJS, TypeScript, three.js, Vite, Vitest, pnpm, GitHub Actions](https://skillicons.dev/icons?i=solidjs,ts,threejs,vite,vitest,pnpm,githubactions)

| 구분       | 사용 기술                                                                                                                                                                        |
| ---------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| UI         | SolidJS 1.9 (Signals), 빌드 때 첫 화면을 HTML로 그리는 SSR 사전 렌더링, TypeScript 6                                                                                             |
| 3D         | three.js 0.187 (직접 제어)를 Web Worker(OffscreenCanvas)에서 렌더링, 직접 작성한 GLSL 셰이더                                                                                     |
| 시뮬레이션 | 케플러 궤도·N체 적분(요시다 4차 심플렉틱)·ΛCDM 성장 인자·젤도비치 근사를 직접 구현                                                                                               |
| 스타일     | CSS Modules + Lightning CSS(중첩, 컨테이너 쿼리), 웹 폰트(Audiowide, 프리젠테이션, 학교안심 별빛하늘)                                                                            |
| 품질       | ESLint(typescript-eslint, eslint-plugin-solid), Prettier, Steiger(FSD), Vitest + Testing Library(coverage-v8), Playwright + axe(시각 회귀·Web Vitals), Lighthouse CI, size-limit |
| 문서       | Storybook 10 (`storybook-solidjs-vite`, a11y 애드온)                                                                                                                             |
| 배포·CI    | GitHub Pages, GitHub Actions, Service Worker(PWA)                                                                                                                                |

## 시작하기

Node.js 26(`.nvmrc`)과 pnpm 12가 필요합니다.

```bash
nvm use
pnpm install
pnpm dev    # http://localhost:3100
```

`.env`나 비밀값 없이 바로 돌고, 글꼴·3D 모델·텍스처가 모두 저장소에 있어 인터넷 없이도 모든 화면이 뜹니다(E2E가 외부 요청을 막고 확인).

| 명령                                   | 설명                                                                                                  |
| -------------------------------------- | ----------------------------------------------------------------------------------------------------- |
| `pnpm build` / `pnpm preview`          | 정적 사이트 빌드와 첫 화면 사전 렌더링(`dist/client`) / 빌드 결과 실행                                |
| `pnpm build:all`                       | 사이트와 Storybook을 함께 빌드 (하위 경로는 `BASE_PATH=/Original_Universe/`)                          |
| `pnpm lint` / `lint:fsd` / `typecheck` | ESLint / FSD 구조 검사 / 타입 검사                                                                    |
| `pnpm check`                           | CI와 같은 검사를 한 번에 (`check:static`·`check:e2e`·`check:visual`·`check:lighthouse`)               |
| `pnpm test`                            | 천체 역학·재해·엔진 단위 테스트와 컴포넌트 테스트                                                     |
| `pnpm test:coverage`                   | 커버리지(로직 계층 80%, 전체 기준선)                                                                  |
| `pnpm size`                            | 묶음 크기 예산 검사 (먼저 `build` 필요)                                                               |
| `pnpm check:visual`                    | 시각 회귀: Playwright 공식 Docker 이미지에서 화면·스토리 비교 (Docker 필요)                           |
| `pnpm test:e2e`                        | 프로덕션 빌드 E2E·접근성 검사 (먼저 `build` 필요)                                                     |
| `pnpm lighthouse`                      | Lighthouse CI 점수 검사 (먼저 `build` 필요)                                                           |
| `pnpm storybook`                       | Storybook 개발 서버 (`http://localhost:6106`)                                                         |
| `pnpm fonts`                           | 한글 웹 폰트 다시 만들기 (화면 글자를 바꾼 뒤)                                                        |
| `pnpm logotype`                        | 소개 화면의 필기체 로고 윤곽 다시 만들기                                                              |
| `pnpm models`                          | 우주적 존재 3D 모델 받아 가공하기 (`scripts/models/sources.json`)                                     |
| `pnpm textures`                        | 위성·왜행성·태양 텍스처 받아 가공하기 (libwebp의 `cwebp`·`dwebp` 필요)                                |
| `pnpm textures:hd`                     | 고해상도·구름 지도 받아 만들기 (다가갈 때만 받는 `public/textures-hd/`)                               |
| `pnpm heights`                         | 실제 고도로 높이 지도 만들기 (달·화성·지구·수성·세레스, `HEIGHTS_DIR`로 받아 둔 원본 사용)            |
| `pnpm bodies`                          | `models/bodies/`에 넣은 천체 3D 모델 줄이기(선택, 정점 줄이기·meshopt·WebP, `brew install webp` 필요) |
| `pnpm screenshots`                     | README 화면 다시 찍기 (`build` 뒤 `preview`를 띄운 다음 `BASE_URL` 지정)                              |

### 천체 3D 모델 바꾸기

지구·달·화성 같은 천체(또는 블랙홀)를 직접 구한 3D 모델로 바꿀 수 있습니다. 모델의 **모양과 텍스처**만 쓰고 빛·그림자·구름·일식 같은 효과는 그대로 입힙니다.

1. 모델을 `models/bodies/<천체 id>.glb`(또는 `.gltf`)로 넣습니다. 등록이나 스크립트 없이 dev·build가 알아봅니다.
2. `models/bodies/sources.json`과 아래 [출처](#출처) 표에 출처를 적습니다(빠지면 테스트 실패).
3. `pnpm dev`로 확인하고, 파일이 크면(권장 5 MB 이하) `pnpm bodies`로 줄입니다.

천체 id 목록, 방향 맞추기(`turn`·`tilt`), 지원 형식, 블랙홀 모델(`blackhole.glb`), 없거나 깨졌을 때의 동작은 [docs/3d-models.md](docs/3d-models.md)에 있습니다.

## 프로젝트 구조

```
e2e/                     E2E 테스트 (화면 폭, axe, 키보드, 흐름, 오프라인, 성능, 시각 회귀)
public/                  텍스처(WebP)·3D 모델(glb)·아이콘·서비스 워커(sw.js)
scripts/                 사전 렌더링·서비스 워커 목록, 한글 웹 폰트·로고·아이콘·3D 모델·텍스처 만들기, README 화면 촬영
src/
├─ app/                  진입점(hydrate·SSR), 전역 스타일과 디자인 토큰
├─ pages/universe/       시뮬레이터 페이지 (FSD pages-first)
│  ├─ model/             천체 역학·태양 진화·기후, 재해·N체, 구조물, 엔진·스토어, 별·은하·우주 자료
│  ├─ lib/               GLSL 셰이더, 은하·우주 거미줄 생성기
│  └─ ui/                소개, 뷰포트, 3D 장면(규모별·렌더링 워커), 패널, 현황·정보 카드
├─ pages/cosmos/         우주 지도 페이지(`/cosmos/`, 따로 받음): 눈금·비행·찾기, 3D 장면, 여행 영상
└─ shared/               공통 UI(버튼, 탭, 슬라이더 등), 수학·시간·서식·브라우저 도우미, 다국어
```

## 문서

| 문서                                                              | 내용                                                                                 |
| ----------------------------------------------------------------- | ------------------------------------------------------------------------------------ |
| [개발 가이드](docs/DEVELOPMENT.md)                                | 구조, 상태, 시뮬레이션 모델, 신화 모드·우주 대전, 렌더링, 글꼴, 주석, 테스트, 접근성 |
| [아키텍처](docs/ARCHITECTURE.md)                                  | 구성, 데이터 흐름, 렌더링 경로, 지연 불러오기, 오프라인                              |
| [시퀀스 다이어그램](docs/sequence-diagrams.md)                    | 처음 열기, 대체 경로, 한 프레임, 고르기, 재해, 저장·공유, 오프라인                   |
| [디자인 시스템](docs/DESIGN_SYSTEM.md)                            | 토큰, 글꼴, 공용 컴포넌트, 접근성 규칙                                               |
| [배포](docs/DEPLOYMENT.md)                                        | GitHub Pages 배포, 하위 경로, 서비스 워커 캐시                                       |
| [운영 런북](docs/RUNBOOK.md)                                      | 확인할 곳, 심각도, 되돌리기, 자주 겪는 상황                                          |
| [성능](docs/performance.md)                                       | 묶음 크기 예산, Lighthouse 측정 결과, 메모리                                         |
| [기술 결정](docs/adr/001-prerendered-solid-with-render-worker.md) | 사전 렌더링한 Solid 화면과 워커 렌더링을 고른 까닭                                   |
| [로드맵](ROADMAP.md) · [보안](SECURITY.md)                        | 마일스톤과 다음 후보 · 취약점 제보와 비밀값 기준                                     |
| [우주 지도 대조표](docs/COSMOS-REFERENCE.md)                      | 참고한 화면과 기능·모양을 견준 표                                                    |
| [데이터 출처](docs/data-sources.md)                               | 궤도 요소·텍스처·천체 자료·3D 모델과 라이선스                                        |
| [버전 기록](CHANGELOG.md)                                         | 버전별 변경 내용                                                                     |

## 웹 폰트

| 글꼴                  | 쓰는 곳                                                                      | 굵기                | 저작자                                                    | 라이선스    | 원본                                                                                             |
| --------------------- | ---------------------------------------------------------------------------- | ------------------- | --------------------------------------------------------- | ----------- | ------------------------------------------------------------------------------------------------ |
| Audiowide             | 영문·숫자 (제목·본문)                                                        | 400                 | Astigmatic                                                | SIL OFL 1.1 | [Google Fonts](https://fonts.google.com/specimen/Audiowide)                                      |
| 프리젠테이션          | 한글 (본문·작은 제목)                                                        | 200·300·400·600·700 | 이주임, 피티앤                                            | SIL OFL 1.1 | [배포처](https://freesentation.blog) · [눈누](https://noonnu.cc/font_page/1369)                  |
| 학교안심 별빛하늘     | 한글 큰 제목 (패널 제목, 천체 이름, 결과 창 제목)                            | Bold                | 한국교육학술정보원(KERIS), 디자인 헤움디자인(허원준)      | SIL OFL 1.1 | [학교 안심폰트](https://copyright.keris.or.kr/wft/fntDwnld)                                      |
| Herr Von Muellerhoff  | 소개 화면의 필기체 로고 (글자 윤곽만 그림으로 씀, 글꼴 파일은 배포하지 않음) | Regular             | Alejandro Paul (Sudtipos)                                 | SIL OFL 1.1 | [Google Fonts](https://fonts.google.com/specimen/Herr+Von+Muellerhoff)                           |
| Geist·Geist Mono·Sora | 우주 지도의 영문·숫자와 제목                                                 | 가변                | Vercel·Basement.studio, Jonathan Barnbrook·Julián Moncada | SIL OFL 1.1 | [Geist](https://fonts.google.com/specimen/Geist), [Sora](https://fonts.google.com/specimen/Sora) |

모든 글꼴을 저장소에 넣어 같은 사이트에서 제공합니다(외부 글꼴 CDN 없음). 화면에 쓰는 글자만 담은 작은 파일을 먼저 받고 나머지는 조각으로 나눠 필요할 때 받습니다([개발 가이드](docs/DEVELOPMENT.md#글꼴)). 라이선스 전문은 `scripts/fonts/freesentation/OFL.txt`, `scripts/fonts/byeolbichhaneul/OFL.txt`에 있습니다.

## 출처

| 자료                                                                                                                                                                                | 저작자                                                                                           | 사용 허락                                                                                                                             | 원본                                                                                                                                                                             |
| ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 행성·태양 텍스처 (수성·금성·달·화성·목성·토성과 고리·천왕성·해왕성·태양, 가까이 볼 때 쓰는 2K·지구 8K 낮·밤·구름 지도)                                                              | Solar System Scope                                                                               | [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/)                                                                             | [Solar System Scope Textures](https://www.solarsystemscope.com/textures/)                                                                                                        |
| 세레스 텍스처 (돈 탐사선 프레이밍 카메라 전 지구 모자이크, 400 m/픽셀, 경도 0°를 가운데로 돌리고 옅은 잿빛 갈색을 입힘)                                                             | NASA/JPL-Caltech/UCLA/MPS/DLR/IDA, DLR (Roatsch 외 2016)                                         | 저작자 표기                                                                                                                           | [USGS Astrogeology](https://astrogeology.usgs.gov/search/map/ceres_dawn_fc_global_mosaic_400m)                                                                                   |
| 지구 텍스처 (색·밤 불빛)                                                                                                                                                            | three.js authors                                                                                 | MIT                                                                                                                                   | [three.js 예제 텍스처 (r160)](https://github.com/mrdoob/three.js/tree/r160/examples/textures/planets)                                                                            |
| 위성·명왕성 텍스처 (이오·유로파·가니메데·칼리스토·타이탄·명왕성, 빛깔을 맞추고 빈 곳을 채움)                                                                                        | NASA                                                                                             | NASA 미디어 이용 지침 (출처 표기)                                                                                                     | [NASA 3D Resources](https://github.com/nasa/NASA-3D-Resources)                                                                                                                   |
| 달 높이 지도 (LRO LOLA 고도, 4픽셀/도)                                                                                                                                              | NASA Scientific Visualization Studio, LRO LOLA 팀                                                | NASA 미디어 이용 지침 (출처 표기)                                                                                                     | [CGI Moon Kit](https://svs.gsfc.nasa.gov/4720)                                                                                                                                   |
| 화성 높이 지도 (MGS MOLA MEGDR, 4픽셀/도)                                                                                                                                           | NASA, MOLA Science Team (Smith et al. 2003)                                                      | 퍼블릭 도메인                                                                                                                         | [PDS Geosciences](https://pds-geosciences.wustl.edu/missions/mgs/megdr.html)                                                                                                     |
| 지구 높이 지도 (ETOPO5, 5분 격자)                                                                                                                                                   | NOAA National Centers for Environmental Information                                              | 퍼블릭 도메인                                                                                                                         | [ETOPO5](https://www.ngdc.noaa.gov/mgg/global/etopo5.HTML)                                                                                                                       |
| 수성 높이 지도 (MESSENGER 전 지구 DEM, 665 m/픽셀)                                                                                                                                  | USGS Astrogeology, NASA/JHUAPL (Becker et al. 2016)                                              | 퍼블릭 도메인                                                                                                                         | [Mercury MESSENGER Global DEM](https://astrogeology.usgs.gov/search/map/mercury_messenger_global_dem_665m)                                                                       |
| 세레스 높이 지도 (Dawn HAMO DTM, 60픽셀/도)                                                                                                                                         | NASA/JPL-Caltech/UCLA/MPS/DLR/IDA, DLR (Preusker et al. 2016)                                    | 저작자 표기                                                                                                                           | [Ceres Dawn HAMO DTM](https://astrogeology.usgs.gov/search/map/ceres_dawn_fc_hamo_dtm_dlr_global_60ppd_oct2016)                                                                  |
| 행성 근사 궤도 요소                                                                                                                                                                 | E. M. Standish, NASA JPL                                                                         | 공개 과학 자료                                                                                                                        | [Approximate Positions of the Planets](https://ssd.jpl.nasa.gov/planets/approx_pos.html)                                                                                         |
| 아포피스 모양 모델 (레이더, 꼭짓점 2000·면 3996)                                                                                                                                    | Lawrence·Benner, NASA JPL (Brozović 외 2018)                                                     | 출처 표기 (DOI 10.26033/ydyq-5756)                                                                                                    | [NASA PDS SBN](https://sbn.psi.edu/pds/resource/apophis_shape.html)                                                                                                              |
| 핼리 혜성 핵 모양 모델 (Giotto·Vega)                                                                                                                                                | Philip Stooke, Alain Abergel                                                                     | 출처 표기 (DOI 10.26033/yt84-5y91)                                                                                                    | [NASA PDS SBN](https://sbn.psi.edu/pds/resource/stkshape.html)                                                                                                                   |
| 달 3D 모델 (🌑 NASA CGI Moon Kit, 정점을 줄이고 텍스처를 4096 WebP로 바꿈)                                                                                                          | Thomas Flynn                                                                                     | [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/)                                                                             | [Sketchfab](https://sketchfab.com/3d-models/nasa-cgi-moon-kit-1c496b3b57304526b5b9d1cf9c1087fc)                                                                                  |
| 블랙홀 3D 모델 (Theia Prime F - The Black Hole, 텍스처를 WebP로 바꾸고 meshopt로 압축)                                                                                              | ADITYA 3D                                                                                        | [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/)                                                                             | [Sketchfab](https://sketchfab.com/3d-models/theia-prime-f-the-black-hole-ebe9353f4766419e8b52ff0243e749a2)                                                                       |
| 소천체 궤도 요소 (세레스·아포피스·핼리 혜성·유성우 모천체)                                                                                                                          | NASA JPL Solar System Dynamics                                                                   | 공개 과학 자료                                                                                                                        | [Small-Body Database API](https://ssd-api.jpl.nasa.gov/doc/sbdb.html)                                                                                                            |
| 별·신성·초신성 잔해·이웃 은하의 위치·시차·분광형 (폴룩스·레굴루스, 신성 5곳, 초신성 잔해 5곳, 이웃 은하 5곳)                                                                        | CDS SIMBAD (Sesame 이름 해석), Hipparcos 신판(van Leeuwen 2007), Gaia DR3                        | 공개 과학 자료                                                                                                                        | [SIMBAD](https://simbad.cds.unistra.fr/)                                                                                                                                         |
| three.js (3D)                                                                                                                                                                       | three.js authors                                                                                 | MIT                                                                                                                                   | [three.js](https://github.com/mrdoob/three.js)                                                                                                                                   |
| SolidJS (화면)                                                                                                                                                                      | Ryan Carniato                                                                                    | MIT                                                                                                                                   | [solid](https://github.com/solidjs/solid)                                                                                                                                        |
| 아우터 갓·옛 지배자·우주에서 온 색채 (이름과 원작 설정)                                                                                                                             | H. P. Lovecraft                                                                                  | 퍼블릭 도메인                                                                                                                         | 러브크래프트 원작 단편 (설명은 이 프로젝트에서 직접 씀)                                                                                                                          |
| 노란 옷의 왕                                                                                                                                                                        | Robert W. Chambers                                                                               | 퍼블릭 도메인                                                                                                                         | 『The King in Yellow』(1895)                                                                                                                                                     |
| 신수 후보 (이름과 전승 참고)                                                                                                                                                        | 나무위키 기여자                                                                                  | CC BY-NC-SA 2.0 KR (문장은 옮기지 않음)                                                                                               | [상상의 동물/목록](https://namu.wiki/w/%EC%83%81%EC%83%81%EC%9D%98%20%EB%8F%99%EB%AC%BC/%EB%AA%A9%EB%A1%9D)                                                                      |
| 우주적 존재·우주 대전 3D 모델 26종 (새·짐승·거미·지네·그림자 인간, 문어·오징어·해파리·거북, 거대 로봇, 비행접시·정찰선·화물선·우주선). 색·텍스처를 빼고 면을 줄여 홀로그램으로 그림 | Google Data Arts Team, Poly by Google, Dann Beeson, Aaron Clifford, Yogoshimo 2.0, Jason Neufeld | [CC BY 3.0](https://creativecommons.org/licenses/by/3.0/)                                                                             | [Poly Pizza](https://poly.pizza), 모델별 원본은 [데이터 출처](docs/data-sources.md#3d-모델-publicmodels)                                                                         |
| 우주적 존재·우주 대전 3D 모델 19종 (용·사람·왕·마법사·기계·고래·아귀·말벌, 전투기·호위함·구축함·무인기·쾌속선)                                                                      | AliceCassie, Quaternius, Kenney                                                                  | [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/)                                                                         | [Poly Pizza](https://poly.pizza)                                                                                                                                                 |
| 우주 지도의 별 목록                                                                                                                                                                 | David Nash (HYG: Hipparcos·Yale·Gliese)                                                          | [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/) (`stars.bin`·`star-names.json`도 같음)                                | [HYG](https://codeberg.org/astronexus/hyg)                                                                                                                                       |
| 우주 지도의 은하·퀘이사·성단·외계 행성·탐사선 길                                                                                                                                    | 2MRS, SDSS DR18, Milliquas v8, Harris(1996), NASA Exoplanet Archive, JPL Horizons                | 출처 표기                                                                                                                             | [데이터 출처](docs/data-sources.md)의 우주 지도                                                                                                                                  |
| 우주 지도의 성운·은하 사진                                                                                                                                                          | ESO, NASA·ESA·Hubble Heritage(STScI/AURA), Adam Evans(안드로메다은하)                            | [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/), 안드로메다은하는 [CC BY 2.0](https://creativecommons.org/licenses/by/2.0/) | [ESO](https://www.eso.org/public/images/), [ESA/Hubble](https://esahubble.org/images/) (한 장마다의 출처는 정보 창)                                                              |
| 우주 지도의 온 하늘·우리 은하 그림·배경 복사                                                                                                                                        | NASA/Goddard SVS와 Gaia DR2, NASA/JPL-Caltech/R. Hurt, ESA와 Planck Collaboration                | 출처 표기                                                                                                                             | [Deep Star Maps 2020](https://svs.gsfc.nasa.gov/4851), [PIA10748](https://images.nasa.gov/details/PIA10748), [Planck 2018](https://irsa.ipac.caltech.edu/data/Planck/release_3/) |
| 우주 지도의 출발 도시                                                                                                                                                               | EOX(Copernicus Sentinel-2 2016), OpenStreetMap 기여자                                            | [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/), [ODbL](https://www.openstreetmap.org/copyright)                            | [Sentinel-2 cloudless](https://s2maps.eu), [OpenStreetMap](https://www.openstreetmap.org/)                                                                                       |

자전축·천체 목록·모델 근거, 우주적 존재 94종의 출전 같은 자세한 자료 출처는 [데이터 출처](docs/data-sources.md)에 있습니다. 아이콘, 셰이더로 그린 태양·블랙홀·은하·우주 거미줄, 우주적 존재의 별자리 모습과 계산으로 만든 3D 몸(뱀·용·공허·눈·바퀴 등)과 설명, 화면 사진은 이 프로젝트에서 직접 만들었습니다. 엘더 갓 진영과 거대 로봇은 이 프로젝트의 창작이며, 오거스트 덜레스 이후의 설정 문장이나 특정 게임의 이름·모습·설정은 쓰지 않았습니다.
