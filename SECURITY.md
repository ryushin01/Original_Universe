# 보안 정책

## 취약점 제보

공개 이슈나 PR에 취약점 내용을 적지 말고, 저장소의 **Security 탭 → Report a vulnerability**(GitHub 비공개 취약점 신고)로 알려 주세요.

- 포함할 내용: 재현 단계(공유 링크 `?s=`나 저장 데이터가 관련되면 그 값), 예상 영향
- 확인 회신은 영업일 기준 3일 안을 목표로 하고, 고쳐진 버전을 낼 때까지 비공개로 다룹니다
- 지원 버전은 최신 릴리스입니다

## 데이터와 비밀값

서버·DB·로그인·유료 키가 없는 정적 사이트입니다. 환경 변수는 `BASE_PATH`(Pages 하위 경로)뿐이며 비밀값이 없습니다. `.env`를 커밋하지 않고 `VITE_*`에 비밀값을 넣지 않습니다. 시뮬레이션 상태는 이 브라우저(저장)와 공유 링크(`?s=`) 안에만 있습니다.

## 외부에서 들어오는 값

공유 링크의 `?s=`와 브라우저 저장 값은 외부 입력이므로 읽을 때 형식을 검사합니다(직렬화·공유 링크 코드는 커버리지 로직 계층 80% 대상). 진행 중인 사건이 있으면 저장·공유를 막아 불완전한 상태가 나가지 않게 합니다.

## 오프라인·외부 요청

실행 중 외부 요청이 없습니다. 글꼴·모델·텍스처를 저장소에 두고 서비스 워커가 설치 때 모두 받아 둡니다. 모든 E2E가 localhost 밖 요청을 막고 있으면 실패합니다(`e2e/helpers.ts`).

## 콘텐츠 보안 정책(CSP)

GitHub Pages는 응답 헤더를 붙일 수 없어, 빌드의 사전 렌더링 단계(`scripts/prerender.mjs`)가 `dist/client/index.html`의 `<meta charset>` 바로 뒤에 `<meta http-equiv="Content-Security-Policy">`를 넣습니다(1.23.2). 스크립트는 같은 출처와 인라인 스크립트(Solid의 hydrate 준비 코드)의 내용 해시(`sha256-…`)만, 연결·그림·글꼴·워커는 같은 출처(three.js가 쓰는 `blob:`·`data:` 포함)만 허용하고 `object-src 'none'`, `base-uri 'self'`, `form-action 'self'`를 둡니다. meshopt 해독기(WebAssembly) 때문에 `'wasm-unsafe-eval'`이 있습니다. `frame-ancestors`·`X-Frame-Options` 같은 헤더 전용 항목은 meta로 줄 수 없습니다. 모든 E2E가 콘솔의 CSP 위반을 찾으면 실패합니다(`e2e/helpers.ts`). 개발 서버(`pnpm dev`)와 Storybook에는 넣지 않습니다.

## 서비스 워커

`public/sw.js`는 같은 출처의 GET 응답만 저장하고, 새 서비스 워커가 켜질 때 옛 `assets/` 파일을 지웁니다. 텍스처·모델·아이콘은 내용 해시가 붙은 캐시 이름을 씁니다(`docs/DEPLOYMENT.md`).

## 의존성

- 빌드 도구의 하위 의존성 취약점은 `pnpm-workspace.yaml`의 `overrides`로 고친 버전에 맞춥니다
- Dependabot PR은 같은 변경을 ryushin01 커밋으로 다시 만들어 병합합니다
- 외부 자료(JPL·NASA PDS 등)의 출처와 라이선스는 `docs/data-sources.md`에 있습니다
