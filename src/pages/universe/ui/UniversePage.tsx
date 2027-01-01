/**
 * 페이지 전체를 짜는 컴포넌트입니다: 머리글, 소개 화면, 3D 장면, 규모 사다리, 목적지 띠, 우주 관리, 현황.
 *
 * 소개 화면이 떠 있는 동안에도 시뮬레이터 영역을 "그려 두기는" 합니다(3D를 미리 불러와야 하므로).
 * 대신 inert로 조작과 화면 낭독기에서 빼 둡니다.
 */
import { For, Show, createEffect, createSignal, onMount } from 'solid-js'
// isServer: 지금 서버(사전 렌더링)에서 실행 중인지
import { isServer } from 'solid-js/web'
import { syncLocale } from '@/shared/i18n'
import { cn } from '@/shared/lib'
import { REPOSITORY_URL, asset } from '@/shared/config'
import { intro, viewActions } from '../model/view'
import { startAtNow } from '../model/world/store'
import { t } from './i18n'
import { useClock } from './useClock'
import { Intro } from './intro/Intro'
import { IntroBar } from './intro/IntroBar'
import { stopElementId } from './intro/journey'
import { phase } from './intro/journeyState'
import { LanguageSwitch } from './LanguageSwitch'
import { Viewport } from './viewport/Viewport'
import { ScaleLadder } from './scale/ScaleLadder'
import { DestinationStrip } from './destinations/DestinationStrip'
import { ControlPanel } from './panels/ControlPanel'
import { requestedTab } from './panels/requestedTab'
import { TimeControls } from './status/TimeControls'
import { Dossier } from './status/Dossier'
import { MissionPanel } from './status/MissionPanel'
import { StatusBoard } from './status/StatusBoard'
import { EventLog } from './status/EventLog'
import { ScenarioShare, openSharedScenario } from './status/ScenarioShare'
import { SectionBoundary } from './boundary/SectionBoundary'
import styles from './UniversePage.module.css'

// 모바일 아래쪽 이동 메뉴의 링크. as const로 label이 "문구 키 그대로"의 타입이 됩니다
const MOBILE_LINKS = [
  { href: '#stage', label: 'page.viewport' },
  { href: '#controls', label: 'page.controls' },
  { href: '#status', label: 'page.status' },
] as const

/** 머리글 오른쪽: 우주 지도로 가는 링크와 언어 전환 */
function HeaderActions() {
  return (
    <div class={styles.headerActions}>
      <a href={asset('cosmos/')} class={styles.cosmos}>
        {t('page.cosmos')}
      </a>
      <LanguageSwitch />
    </div>
  )
}

export function UniversePage() {
  // 시뮬레이션 시계를 켬
  useClock()
  // 브라우저에서 한 번: 언어 맞추기, 오늘 날짜로 시작, 공유 링크 열기, 서비스 워커 등록
  onMount(() => {
    syncLocale()
    startAtNow()
    // 공유 링크로 열면 소개 화면 없이 바로 그 장면으로
    // 우주 지도에서 '시뮬레이터로 해 보기'로 온 경우(?open=)도 마찬가지
    if (openSharedScenario() || requestedTab()) viewActions.closeIntro()
    // 서비스 워커는 배포본에서만 등록 (개발 중에는 캐시가 방해됨). 오프라인에서도 열리게 파일을 미리 받아 둡니다.
    // 등록에 실패해도 화면은 그대로 쓰므로 오류는 삼킵니다 (.catch)
    if (import.meta.env.PROD && 'serviceWorker' in navigator) {
      const base = import.meta.env.BASE_URL
      navigator.serviceWorker
        .register(`${base}sw.js`, { scope: base })
        .catch(() => {})
    }
  })
  // 탭 제목을 지금 언어로. t()가 언어 신호를 읽으므로 언어가 바뀌면 다시 실행됩니다
  createEffect(() => {
    if (!isServer) document.title = `ORIGINAL UNIVERSE · ${t('page.tagline')}`
  })

  // 소개 화면 동안 붙일 inert 값 (아니면 속성을 빼야 하므로 undefined)
  const inertDuringIntro = () => (intro() ? true : undefined)
  /** 패널을 그리다 난 오류 안내 (알림 영역은 처음부터 두고 내용만 바꿈) */
  const [crash, setCrash] = createSignal('')

  // '탐사 시작': 둘러보기에서 옮겨 간 카메라를 태양계 전체 모습으로 되돌리고 지구를 고른 채로 시작
  const start = () => {
    viewActions.setScale('solar')
    viewActions.select('earth', false)
    viewActions.closeIntro()
    // 소개가 사라진 뒤 우주 관리 패널로 초점을 옮깁니다.
    // queueMicrotask는 "지금 하던 일(화면 갱신)을 마친 바로 다음"에 실행합니다
    queueMicrotask(() =>
      document.getElementById('controls')?.focus({ preventScroll: true }),
    )
  }

  return (
    <div class={cn(styles.page, intro() && styles.introOn)}>
      {/* 건너뛰기 링크: 키보드 사용자가 머리글을 지나 바로 본문으로 가게 합니다 (초점을 받을 때만 보임) */}
      <Show when={!intro()}>
        <a href="#controls" class={styles.skip}>
          {t('page.skip')}
        </a>
      </Show>
      {/* 둘러보기 중에는 첫 구간으로 가는 건너뛰기 링크 */}
      <Show when={intro() && phase() === 'journey'}>
        <a href={`#${stopElementId('earth')}`} class={styles.skip}>
          {t('intro.toContent')}
        </a>
      </Show>
      <Show
        when={intro()}
        // 소개가 닫히면 평범한 머리글
        fallback={
          <header class={styles.header}>
            <div class={styles.brand}>
              <h1 class={styles.title}>Original Universe</h1>
              <p class={styles.tagline}>{t('page.tagline')}</p>
            </div>
            <HeaderActions />
          </header>
        }
      >
        {/* 소개 화면에서는 소개용 머리말 */}
        <IntroBar languages={<HeaderActions />} />
      </Show>

      {/* 소개 화면 동안 main 랜드마크는 남기고 시뮬레이터 영역만 inert로 둡니다 */}
      <main class={styles.main}>
        <Show when={intro()}>
          <Intro onStart={start} />
        </Show>
        <section
          id="stage"
          // 영역마다 제목으로 이름을 줘 화면 낭독기의 랜드마크 목록에 나오게 합니다
          aria-labelledby="stage-title"
          class={styles.stage}
          inert={inertDuringIntro()}
        >
          {/* 보이지 않는 제목 (화면 낭독기용) */}
          <h2 id="stage-title" class="sr-only">
            {t('page.viewport')}
          </h2>
          {/* 3D를 그리다 오류가 나도 다른 영역은 그대로 쓰도록 오류 경계로 감쌈 */}
          <SectionBoundary name={t('page.viewport')} onCrash={setCrash}>
            <Viewport hintId="viewport-hint" controls={!intro()} />
          </SectionBoundary>
          {/* 3D 조작 방법 안내 (장면 영역의 aria-describedby가 가리킴) */}
          <p id="viewport-hint" class={styles.hint}>
            {t('viewport.hint')}
          </p>
        </section>
        {/* 규모 사다리 */}
        <div class={styles.ladder} inert={inertDuringIntro()}>
          <ScaleLadder />
        </div>
        {/* 목적지 띠 */}
        <div class={styles.destinations} inert={inertDuringIntro()}>
          <DestinationStrip />
        </div>
        {/* 왼쪽 우주 관리, 오른쪽 현황 */}
        <div class={styles.panels} inert={inertDuringIntro()}>
          <section
            id="controls"
            // 건너뛰기 링크와 '탐사 시작'이 이 영역으로 초점을 옮길 수 있게
            tabIndex={-1}
            aria-labelledby="controls-title"
            class={cn(styles.panel, styles.left)}
          >
            <h2 id="controls-title" class={styles.panelTitle}>
              {t('page.controls')}
            </h2>
            <SectionBoundary name={t('page.controls')} onCrash={setCrash}>
              <ControlPanel />
            </SectionBoundary>
          </section>
          <section
            id="status"
            tabIndex={-1}
            aria-labelledby="status-title"
            class={cn(styles.panel, styles.right)}
          >
            <h2 id="status-title" class={styles.panelTitle}>
              {t('page.status')}
            </h2>
            <SectionBoundary name={t('page.status')} onCrash={setCrash}>
              {/* 현황: 시간, 정보 카드, 미션, 수치, 사건 기록, 공유·저장 */}
              <TimeControls />
              <Dossier />
              <MissionPanel />
              <StatusBoard />
              <EventLog />
              <ScenarioShare />
            </SectionBoundary>
            {/* 외부 자료의 출처는 README에 밝히고, 화면에는 그곳으로 가는 링크만 둡니다 */}
            <p class={styles.credits}>
              <a
                href={`${REPOSITORY_URL}#출처`}
                // 저장하지 않은 시뮬레이션이 사라지지 않도록 새 탭으로 엽니다 (링크 글자에 '새 탭'이라고 미리 알림).
                // rel="noopener noreferrer"는 새 탭이 이 페이지를 조작하지 못하게 하는 보안 설정입니다
                target="_blank"
                rel="noopener noreferrer"
              >
                {t('page.credits')}
              </a>
            </p>
          </section>
        </div>
        {/* 오류 알림 영역: 처음부터 비워 두고, 오류가 나면 글자를 넣어 화면 낭독기가 바로 읽게 합니다 */}
        <p role="alert" class="sr-only">
          {crash()}
        </p>
      </main>
      {/* 좁은 화면 아래쪽의 영역 이동 메뉴 */}
      <nav
        aria-label={t('page.mobileNav')}
        class={styles.mobileNav}
        inert={inertDuringIntro()}
      >
        <ul>
          <For each={MOBILE_LINKS}>
            {(link) => (
              <li>
                <a href={link.href}>{t(link.label)}</a>
              </li>
            )}
          </For>
        </ul>
      </nav>
    </div>
  )
}
