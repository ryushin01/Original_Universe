# 디자인 시스템

[Space Advisor](https://www.cssdesignawards.com/sites/space-advisor/)(Akufen)를 참고한 짙은 남색 우주, 가는 궤도선, 자간을 넓힌 얇은 대문자 제목, 페리윙클 블루 포인트입니다. 토큰은 `src/app/styles/global.css`의 `:root`, 공용 컴포넌트는 `src/shared/ui`, 컴포넌트 시험은 Storybook(`pnpm storybook`, 운영 https://ryushin01.github.io/Original_Universe/storybook/)에 있습니다.

## 토큰(`global.css`)

| 종류        | 변수                                                                                                        |
| ----------- | ----------------------------------------------------------------------------------------------------------- |
| 배경·면     | `--space`, `--night`, `--panel`, `--panel-solid`, `--panel-raised`                                          |
| 선          | `--line`, `--line-strong`                                                                                   |
| 글자        | `--ice`, `--muted`, `--label`                                                                               |
| 포인트·상태 | `--accent`, `--accent-strong`, `--navy`, `--navy-strong`, `--glow`, `--sun`, `--warn`, `--danger`, `--safe` |
| 소개 화면   | `--intro-accent` 등(지금 구간 표시)                                                                         |

## 글꼴

| 변수             | 쓰는 곳                                                        | 글꼴                                                       |
| ---------------- | -------------------------------------------------------------- | ---------------------------------------------------------- |
| `--font-sans`    | 본문                                                           | Audiowide(영문·숫자) → 프리젠테이션(한글)                  |
| `--font-display` | 대문자 라벨·넓은 제목·숫자(`.label-caps`·`.title-wide`·`.num`) | Audiowide → 프리젠테이션                                   |
| `--font-title`   | 패널 제목, 천체 이름 카드, 결과 창 제목, `h1`                  | Audiowide → 학교안심 별빛하늘(한글 큰 제목) → 프리젠테이션 |
| `--font-mono`    | 소개 화면 좌표·진행 표시                                       | 시스템 고정폭 → 프리젠테이션                               |

우주 지도(`/cosmos/`)는 참고한 화면에 맞춰 Geist·Geist Mono·Sora(모두 SIL OFL 1.1, `src/pages/cosmos/ui/fonts/`)와 프리젠테이션(한글)을 씁니다. 색과 치수의 대조는 `docs/COSMOS-REFERENCE.md`에 있습니다.

필기체 로고는 글꼴 파일 없이 글자 윤곽 그림(`Logotype`)으로 씁니다. 만들고 나누는 방법은 `docs/DEVELOPMENT.md`의 글꼴에 있습니다.

## 색 대비와 숫자

색 대비는 WCAG 2.2 AA(4.5:1)를 지키며, Lighthouse 접근성 95점 하한과 axe E2E가 검사합니다. 숫자는 `font-variant-numeric: lining-nums tabular-nums`로 맞춥니다.

## 공용 컴포넌트(`src/shared/ui`)

`Button`, `Tabs`(APG 탭 패턴: 자동 활성화, 화살표·Home·End, roving tabindex), `RangeField`, `SelectField`, `ChoiceGroup`, `StatusMessage`(`role="status"`), `ToggleButton`, `Logotype`. 각각 CSS 모듈과 스토리가 있고 Storybook `a11y.test: 'error'`와 `e2e/visual.spec.ts`의 스토리 axe가 위반을 막습니다.

- `Tabs`는 패널을 만드는 함수(`content: () => …`)로 받아 고른 탭만 먼저 그리고, 나머지는 한가할 때 하나씩 미리 그립니다. 한 번 그린 패널은 가려도 남깁니다.
- `SelectField`는 값 타입을 고를 수 있는 제네릭(`SelectOption<T>`)이고, `SelectField`·`ChoiceGroup`은 목록이 새 배열로 바뀌어도 값이 같으면 `option`·라디오를 다시 만들지 않습니다(초점·선택 유지).

## 접근성 규칙

- 3D 장면도 키보드(화살표·`+`/`-`)와 버튼으로 조작하며 조작 영역은 `role="group"`에 이름을 붙입니다
- 조작 결과는 처음부터 DOM에 있는 `role="status"`(오류 경계 안내는 `role="alert"`), '동작 줄이기'를 존중합니다
- 접근성 린트는 `eslint-plugin-jsx-a11y` recommended(`eslint.config.js`)입니다
- CSS 클래스는 CSS 모듈 camelCase이고 Stylelint(`pnpm lint:css`)가 검사합니다
