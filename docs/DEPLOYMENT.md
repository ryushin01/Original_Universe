# 배포

`main`에 올라가면 `.github/workflows/pages.yml`이 GitHub Pages에 배포합니다.

| 주소                                                     | 내용       |
| -------------------------------------------------------- | ---------- |
| https://ryushin01.github.io/Original_Universe/           | 시뮬레이터 |
| https://ryushin01.github.io/Original_Universe/storybook/ | Storybook  |

## 빌드 과정

`pnpm build`는 네 단계입니다.

1. `vite build`: 브라우저용 묶음 (`dist/client`)
2. `vite build --ssr src/app/entry-server.tsx --outDir dist/server`: 첫 화면을 그릴 서버 묶음
3. `node scripts/prerender.mjs`: 서버 묶음으로 그린 HTML과 hydration 스크립트를 `dist/client/index.html`에 넣고, 인라인 스크립트 해시로 meta CSP를 만들어 넣은 뒤(`SECURITY.md`) `dist/server`를 지움
4. `node scripts/finalize-sw.mjs`: `dist/client/sw.js`에 지금 묶음의 해시 파일 목록, 텍스처·3D 모델·아이콘 내용 해시, 설치 때 미리 받을 파일 목록을 넣음(아래 서비스 워커 캐시)

## 하위 경로

Pages 주소는 저장소 이름 아래(`/Original_Universe/`)라서, 빌드할 때 `BASE_PATH`로 경로 접두사를 넘깁니다.

```bash
BASE_PATH=/Original_Universe/ pnpm build:all
```

- `vite.config.ts`의 `base`가 이 값을 씁니다. 기본값은 `/`입니다.
- `index.html`의 아이콘·매니페스트는 `%BASE_URL%`, 텍스처처럼 `public`에 있는 파일은 `import.meta.env.BASE_URL`을 앞에 붙여 부릅니다(`src/shared/config`).
- 사전 렌더링한 `index.html`을 `404.html`로도 복사해, 없는 주소로 들어와도 앱이 열립니다.
- 공유 링크(`?s=`)는 현재 주소를 바탕으로 만들므로 하위 경로에서도 그대로 동작합니다.
- 서비스 워커(`public/sw.js`)는 등록 범위를 기준으로 경로를 계산하므로 하위 경로에서도 같은 파일을 씁니다.

## 서비스 워커 캐시

- 페이지는 네트워크 먼저(성공한 응답만 저장), 끊기면 저장해 둔 페이지를 씁니다.
- `assets/`(파일 이름에 해시가 붙은 코드·글꼴 조각), `textures/`, `textures-hd/`, `models/`, 맨 위 아이콘·매니페스트는 캐시 먼저입니다.
- **설치 때 미리 받기:** 서비스 워커가 설치될 때 `assets/` 전체(첫 화면 코드, 지연 불러오기 조각, 글꼴 조각), 텍스처, 3D 모델, 아이콘을 한 번에 6개씩 받아 둡니다(약 10MB, 1.20.0 기준). 첫 방문은 서비스 워커가 켜지기 전에 파일을 받으므로, 미리 받아 두지 않으면 완전히 끊긴 다시 방문에서 3D와 처음에 열지 않은 화면(신화 모드의 존재 모델 등)이 뜨지 않습니다. 하나가 실패해도 설치는 끝나고 그 파일은 쓸 때 다시 받습니다.
- **고해상도 지도(`textures-hd/`, 약 4MB)는 미리 받지 않습니다.** 카메라가 천체에 다가가 처음 쓸 때 받아 `universe-textures-hd-<해시>` 캐시에 남기고, 오프라인이면 앱이 캐시에 있는 파일만 요청합니다(설치 용량을 늘리지 않으면서 오프라인 E2E의 '실패한 요청 없음'을 지키려고).
- **우주 지도 자료(`cosmos/`, 약 15MB)도 미리 받지 않고** 처음 쓸 때 `universe-cosmos-<해시>` 캐시에 남깁니다. 지도 페이지는 첫 화면과 다른 이름으로 담아 서로 덮어쓰지 않습니다.
- 미리 받은 파일은 `Origin` 헤더 없이 받으므로 캐시를 찾을 때 `Vary`를 보지 않습니다(`ignoreVary`).
- 새 서비스 워커가 켜질 때 빌드에서 넣은 목록에 없는 옛 `assets/` 파일을 지웁니다. 지우지 않으면 배포마다 바뀐 해시 파일이 쌓여 재방문 사용자의 저장 공간을 계속 차지합니다.
- 텍스처·3D 모델·아이콘은 파일 이름에 해시가 없으므로 캐시 이름에 내용 해시를 붙입니다(`universe-textures-<해시>`, `universe-models-<해시>`, `universe-static-<해시>`). 바꿔 올리면 해시가 바뀌어 옛 캐시가 지워지므로 손댈 것이 없습니다.
- 옛 버전 캐시(`universe-pages-v1`, `universe-assets-v1`)는 이름이 달라 처음 켜질 때 지워집니다.

## 검색·공유 미리보기

- `index.html`에 canonical, Open Graph(제목·설명·그림 1200×630·주소·언어), 트위터 카드를 둡니다. 주소는 운영 주소(`https://ryushin01.github.io/Original_Universe/`)로 고정입니다.
- 공유 그림 `public/og-image.jpg`는 실제 소개 화면을 찍은 것입니다. 화면이 바뀌면 `pnpm build`·`pnpm preview` 뒤 `ONLY=og BASE_URL=http://localhost:4183 pnpm screenshots`로 다시 찍습니다.
- 우주 지도(`/cosmos/`)는 제목·설명·그림(`public/cosmos/og.jpg`)이 따로 있습니다(`scripts/prerender.mjs`).
- GitHub Pages 프로젝트 사이트라 `robots.txt`는 도메인 맨 위에서만 읽힙니다. 이 저장소에는 두지 않습니다.

## 직접 실행

Actions 탭에서 **Pages** 워크플로를 고르고 **Run workflow**를 누르면 `main`을 다시 배포합니다. 다른 브랜치를 골라 실행하면 배포 작업을 건너뜁니다(`main`에서만 배포).

## 배포 뒤 자동 확인

배포 작업의 마지막 단계가 운영 주소를 확인합니다. 운영의 `sw.js`가 방금 만든 것과 같은지(새 배포 반영), 첫 페이지 제목과 `storybook/`이 열리는지를 10초 간격으로 2분까지 보고, 안 되면 작업이 실패합니다. 실패하면 [`RUNBOOK.md`](RUNBOOK.md)대로 대응합니다.

## 되돌리는 방법

GitHub Pages에는 이전 배포로 돌리는 단추가 없습니다. 문제 커밋을 되돌리는 PR을 병합해 다시 배포합니다(`main`에 직접 푸시하지 않음). 배포 직후 문제가 생기면 원인을 고치기 전에 먼저 되돌립니다.

1. 문제 배포의 커밋을 찾습니다: `gh run list -w pages.yml -L 10`
2. 되돌리는 PR을 만들어 병합합니다.

   ```bash
   git fetch origin && git switch -c fix/revert-<PR 번호> origin/main
   git revert --no-commit <커밋>      # 여러 개면 최신 것부터
   git commit -m "fix: <무엇>을 되돌림"
   git push -u origin fix/revert-<PR 번호>
   gh pr create --fill && gh pr checks --watch
   gh pr merge --squash
   ```

3. `main`에 올라가면 `Pages`가 다시 배포합니다.

옛 `Pages` 실행을 다시 돌리는 방법(`gh run rerun`)은 기대지 않습니다. 같은 실행에 산출물이 둘이 되어 배포가 실패할 수 있고, 되더라도 다음 병합 때 문제 코드가 다시 올라갑니다.

### 되돌린 뒤 확인

- `gh run list -w pages.yml -L 3`: 되돌린 커밋의 `Pages`가 성공했는지. 마지막 단계 "배포 뒤 운영 확인"이 운영 `sw.js`가 새 결과와 같은지, 첫 페이지와 Storybook이 열리는지 봅니다
- 시뮬레이터 https://ryushin01.github.io/Original_Universe/ 를 열어 3D와 문제였던 화면이 정상인지
- 버전: 화면에 버전 표시가 없습니다. `Pages` 실행의 커밋(`gh run view <실행 번호> --json headSha`)과 그 커밋의 `package.json`으로 확인합니다
