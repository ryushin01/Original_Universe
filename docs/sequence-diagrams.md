# 시퀀스 다이어그램

주요 흐름을 차례대로 그립니다. 구조와 까닭은 [아키텍처](ARCHITECTURE.md), 자세한 설명은 [개발 가이드](DEVELOPMENT.md)에 있습니다. GitHub는 Mermaid 그림을 바로 보여 줍니다.

## 1. 처음 열기: 사전 렌더링 → hydrate → 3D 준비

빌드 때 그려 둔 HTML이 먼저 보이고, Solid가 이어받은 뒤 뷰포트가 캔버스를 렌더링 워커에 넘깁니다. 소개 화면의 불러오기 표시는 워커가 보내는 `context`·`progress`·`ready`로 채웁니다.

```mermaid
sequenceDiagram
  autonumber
  actor U as 사용자
  participant B as 브라우저
  participant M as 메인 스레드<br/>(Solid 화면)
  participant W as 렌더링 워커<br/>(render.worker.ts)
  participant E as Engine<br/>(three.js)

  U->>B: 주소 열기
  B-->>U: 사전 렌더링한 index.html<br/>(소개 화면·패널 첫 탭, 글자 파일 글꼴)
  B->>M: entry-client가 hydrate
  M->>M: useClock 시작, attachRestFonts(1초 뒤 나머지 글꼴)
  M->>M: Tabs가 나머지 탭 패널을 한가할 때 하나씩 미리 그림
  M->>W: new Worker + init(OffscreenCanvas, 크기, smallTextures)
  W->>E: new Engine(canvas, 대리 입력 요소)
  E-->>W: WebGL 렌더러 생성
  W-->>M: context (WebGL을 열었음)
  M->>W: state(화면 상태)
  loop 텍스처를 받는 동안
    E-->>W: 받은 수 / 받기 시작한 수
    W-->>M: progress(loaded, total)
    M-->>U: 불러오기 진행률
  end
  E->>E: 셰이더 병렬 컴파일(compileAsync)
  E-->>W: 첫 장면을 그림
  W-->>M: ready
  M-->>U: 불러오기 화면을 닫고 스크롤 둘러보기로
```

## 2. 워커를 쓸 수 없을 때: 메인 스레드 대체 경로

```mermaid
sequenceDiagram
  autonumber
  participant M as 뷰포트(Viewport.tsx)
  participant R as renderClient.ts
  participant W as 렌더링 워커
  participant E as Engine(메인 스레드)

  M->>R: canUseWorker(canvas)?
  alt OffscreenCanvas·모듈 워커 없음
    R->>E: import('../scene/Engine') 후 같은 엔진을 메인 스레드에서
  else 워커 사용
    R->>W: init
    alt 20초 안에 context도 ready도 없음
      M->>W: dispose
      M->>E: 새 캔버스로 메인 스레드 엔진
    else context가 옴
      Note over M,W: 셰이더 컴파일이 느린 기기라도 60초까지 기다림
      W-->>M: ready
    else error
      M->>E: 메인 스레드 엔진으로 바꿈
    end
  end
```

## 3. 한 프레임: 시간 진행 → 화면 신호 → 3D

엔진(`tick`)은 순수 함수라 새 상태 객체를 돌려주고, 화면 신호는 0.2초마다만 바뀝니다. 3D는 최신 상태를 바뀐 프레임에만 워커로 보냅니다.

```mermaid
sequenceDiagram
  autonumber
  participant C as useClock<br/>(requestAnimationFrame)
  participant S as world store
  participant T as tick(순수 함수)
  participant P as 패널·정보 카드
  participant V as 뷰포트
  participant W as 렌더링 워커

  C->>S: worldActions.tick(dt)
  S->>T: tick(prev, dt)
  T-->>S: 새 WorldState (바뀐 부분만 새 객체)
  S->>S: live = next (매 프레임)
  alt 사건 기록이 늘었거나, 재생·멈춤이 바뀌었거나, 0.2초가 지남
    S-->>P: world() 신호 갱신 → 바뀐 글자만 다시 그림
  end
  V->>S: currentWorld()
  V->>W: state(사건 기록을 뺀 상태, 규모, 선택, 보기 설정)
  W->>W: 장면 update → 카메라 → 그리기
  W-->>V: labels(보이는 이름표의 화면 위치)
  V->>V: 위치가 바뀐 이름표만 style 수정
```

## 4. 3D에서 천체 고르기

```mermaid
sequenceDiagram
  autonumber
  actor U as 사용자
  participant V as 뷰포트(실제 캔버스)
  participant W as 렌더링 워커
  participant I as InputProxy
  participant E as Engine

  U->>V: 포인터 누르기·끌기
  V->>W: input(포인터 값만 골라 보냄)
  W->>I: dispatch → OrbitControls가 돌림
  U->>V: 거의 움직이지 않고 떼기
  V->>W: pick(x, y, seq)
  W->>E: raycaster로 고르기용 구 찾기
  W-->>V: picked(id, seq)
  V->>V: seq로 그 요청의 Promise를 풀어 선택·카메라 대상 변경
  V-->>U: 정보 카드·이름표·목적지 띠 갱신
```

## 5. 재해 일으키기 (예: 태양 폭풍)

```mermaid
sequenceDiagram
  autonumber
  actor U as 사용자
  participant P as StormPanel
  participant S as world store
  participant A as actions.launchStorm
  participant L as 사건 기록·현황

  U->>P: 등급·표적 고르고 '폭풍 일으키기'
  P->>S: worldActions.launchStorm(cls, target)
  S->>A: 지금 상태로 조작 함수 호출
  A-->>S: 새 상태(폭풍 추가) 또는 오류
  S-->>P: 결과 → role="status" 안내
  Note over S: 이후 프레임마다 tick이 다음 사건 시각까지 적분
  S-->>L: 도착하면 사건 기록·오로라·피해
```

## 6. 저장·공유 링크

진행 중인 사건이 있으면 버튼을 막고 이유를 알립니다. 주소와 브라우저 저장 값은 외부 입력이라 읽을 때 형식을 검사합니다.

```mermaid
sequenceDiagram
  autonumber
  actor U as 사용자
  participant SS as ScenarioShare
  participant SN as snapshot.ts
  participant B as 브라우저(주소·localStorage)

  U->>SS: '링크 복사' 또는 '저장'
  SS->>SN: toSnapshot(지금 상태) → encodeSnapshot
  alt 링크
    SS->>B: ?s=<코드> 주소를 클립보드로
    Note over SS,B: 클립보드에 쓰지 못하면 주소창을 그 주소로 바꿔 직접 복사하게 함
  else 저장
    SS->>B: localStorage(original-universe:saves, 최대 8개)
  end
  U->>B: 공유 주소로 열기
  B->>SS: UniversePage가 openSharedScenario() 호출, ?s= 읽기
  SS->>SN: decodeSnapshot(안에서 validateSnapshot)
  alt 형식이 맞음
    SN-->>SS: fromSnapshot → worldActions.replace
    SS-->>U: 소개 화면을 닫고 그 상태로 시작
  else 틀림
    SN-->>SS: null → 오늘 날짜의 처음 상태 그대로
  end
```

## 7. 우주 지도: 찾은 곳으로 광속 이동

```mermaid
sequenceDiagram
  autonumber
  actor U as 사용자
  participant P as CosmosPage
  participant S as 찾기(model/search)
  participant W as 광속 장면(ui/warp)
  participant E as CosmosEngine
  participant N as public/cosmos

  U->>P: '토'를 쓰고 토성을 고름
  P->>S: search(목록, '토')
  S-->>P: 앞 글자가 맞는 천체
  P->>W: 빛줄기 시작
  W->>E: 화면이 덮이면 jumpNear(토성)
  W-->>P: 걷힘
  P->>E: visit(토성): 마저 다가감
  opt 그 거리에서 처음 쓰는 자료
    E->>N: 사진·먼 은하 목록 받기(서비스 워커가 캐시에 남김)
  end
  E-->>P: 거리와 눈금 위치 → 정보 창
  opt 행성을 거느린 별이나 우주선의 창
    P->>N: 외계 행성 목록·지나온 길 받기(실패하면 다시 시도 단추)
  end
```

## 8. 오프라인: 서비스 워커 설치와 다시 방문

```mermaid
sequenceDiagram
  autonumber
  participant B as 브라우저
  participant SW as 서비스 워커(public/sw.js)
  participant N as 서버(GitHub Pages)
  participant C as Cache Storage

  B->>SW: register(sw.js)
  SW->>N: install: assets·텍스처·모델·아이콘 미리 받기(6개씩)
  N-->>SW: 응답
  SW->>C: 캐시에 저장 (하나가 실패해도 설치는 끝남)
  SW->>C: activate: 목록에 없는 옛 assets와 옛 캐시 지우기
  Note over B,N: 서버까지 끊긴 다시 방문
  B->>SW: fetch(페이지)
  SW->>N: 네트워크 먼저
  N--xSW: 실패
  SW->>C: 저장해 둔 페이지
  C-->>B: index.html
  B->>SW: fetch(assets·텍스처·모델)
  SW->>C: 캐시 먼저
  C-->>B: 응답 → 3D까지 뜸
  Note over B,C: 천체에 다가가면 고해상도 지도(textures-hd, 미리 받지 않음)
  B->>C: 오프라인이면 먼저 캐시에 있는지 확인(hdReachable)
  alt 예전에 받아 캐시에 있음
    B->>SW: fetch(textures-hd/…)
    SW->>C: 캐시 먼저
    C-->>B: 고해상도로 바꿔 끼움
  else 캐시에 없음
    Note over B: 요청하지 않고 기본 지도 그대로 (실패한 요청 없음)
  end
```
