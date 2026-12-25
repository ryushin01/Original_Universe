# 운영 런북

서버가 없는 정적 사이트(GitHub Pages)라 서버 장애는 없고, 배포·서비스 워커 캐시·브라우저 호환 문제를 다룹니다.

## 확인할 곳

- 운영: https://ryushin01.github.io/Original_Universe/ · Storybook: https://ryushin01.github.io/Original_Universe/storybook/
- 배포: GitHub Actions의 `Pages`, CI: `CI` 워크플로
- 오류 수집·원격 측정은 없습니다

## 심각도

| 등급  | 정의                                          | 목표        | 예시                                          |
| ----- | --------------------------------------------- | ----------- | --------------------------------------------- |
| SEV-1 | 운영 주소가 열리지 않거나 3D가 전혀 뜨지 않음 | 즉시        | 배포 뒤 빈 화면, 서비스 워커가 옛 코드로 고정 |
| SEV-2 | 주요 기능 일부 오류, 우회 가능                | 1시간       | 특정 규모·모드 오류, 저장·공유 링크 실패      |
| SEV-3 | 사소한 화면 깨짐                              | 다음 릴리스 | 좁은 화면 정렬 어긋남                         |

## 대응 절차

1. 두 주소가 200인지, 최근 `Pages` 실행 시각과 발생 시각이 맞는지 확인
2. 배포 직후 문제면 수정보다 되돌리기가 먼저입니다: 문제 커밋을 `git revert`한 PR을 병합하면 `Pages`가 다시 배포합니다(`main`에 직접 푸시하지 않음). 순서와 확인할 것은 [배포 문서](DEPLOYMENT.md#되돌리는-방법)에 있습니다
3. 로컬에서 `pnpm build && pnpm preview`(http://localhost:4183)로 재현하고, 고치기 전에 실패하는 테스트를 넣습니다

## 자주 겪는 상황

- **3D가 안 뜸**: 브라우저가 WebGL이나 OffscreenCanvas·모듈 워커를 지원하지 않거나 하드웨어 가속이 꺼진 경우입니다. 앱은 같은 엔진을 메인 스레드에서 대신 돌립니다(워커가 20초 안에 WebGL을 열지 못해도 마찬가지, `docs/DEVELOPMENT.md`의 렌더링)
- **배포 뒤에도 옛 화면**: 서비스 워커 캐시입니다. 페이지는 네트워크 먼저이므로 새로 고치면 새 판이 열리고, 새 서비스 워커가 켜질 때 옛 `assets/`를 지웁니다. 계속되면 서비스 워커 등록 해제 뒤 새로 고칩니다
- **`Pages`의 "배포 뒤 운영 확인" 단계 실패**: 배포는 끝났는데 2분 안에 운영 `sw.js`·첫 페이지·Storybook이 새 결과로 확인되지 않은 것입니다. 두 주소를 직접 열어 보고, 정상이면(CDN 반영 지연) `Pages`를 다시 실행하고, 아니면 위 대응 절차대로 되돌립니다(`docs/DEPLOYMENT.md`의 배포 뒤 자동 확인)
- **없는 주소가 404**: 사전 렌더링한 `index.html`을 `404.html`로도 복사하는지(`docs/DEPLOYMENT.md`의 하위 경로) 확인합니다
- **하위 경로에서 자산이 깨짐**: `BASE_PATH=/Original_Universe/`로 빌드했는지, `public` 파일을 `import.meta.env.BASE_URL`로 불렀는지 확인합니다
- **시각 회귀 실패**: 기준 그림은 Linux Docker에서만 만들고 비교합니다. 의도한 변경이면 `pnpm check:visual --update-snapshots`(`docs/DEVELOPMENT.md`의 시각 회귀)
- **번들 예산 초과**: `pnpm size`. 숫자를 올리는 것은 이유와 함께 사용자 결정이 필요합니다(`.size-limit.cjs`, `docs/performance.md`)
- **콘솔에 `Content Security Policy` 위반이 뜨거나 3D·글꼴이 안 불러짐**: 운영 HTML의 meta CSP(`scripts/prerender.mjs`, `SECURITY.md`)가 막은 것입니다. 새 외부 출처를 쓰지 않는 것이 원칙이고, 같은 출처의 새 자원 종류(예: 새 인라인 스크립트)면 사전 렌더링이 해시를 다시 계산하므로 다시 빌드하면 됩니다. E2E가 CSP 위반을 잡습니다
- **화면 글자가 깨짐**: 화면 글자를 바꾼 뒤 `pnpm fonts`를 빠뜨린 경우입니다

## 사후 분석

SEV-1·2는 복구 뒤 48시간 안에 발생·복구 시각, 근본 원인, 재발 방지(테스트·CI 보강)를 PR 본문과 `CHANGELOG.md`에 남깁니다.
