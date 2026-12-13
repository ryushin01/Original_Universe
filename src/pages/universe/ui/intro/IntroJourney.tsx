/**
 * 소개 둘러보기입니다. 스크롤하면 지구 → 달 → 토성 → 해왕성 → 우리 은하 → 다시 지구로 카메라가 옮겨 갑니다.
 *
 * 스크롤 위치를 직접 계산하지 않고 IntersectionObserver로 "어느 구간이 화면에 들어왔는지"만 듣습니다.
 * 스크롤 이벤트마다 계산하는 것보다 훨씬 가볍습니다.
 */
import {
  For,
  Show,
  createEffect,
  createSignal,
  on,
  onCleanup,
  onMount,
} from 'solid-js'
import { Button, Logotype } from '@/shared/ui'
import { cn, prefersReducedMotion } from '@/shared/lib'
import { viewActions } from '../../model/view'
import { t } from '../i18n'
import { JOURNEY, stopElementId } from './journey'
import type { JourneyStop, StopId } from './journey'
import { activeStop, journeyActions, phase } from './journeyState'
import styles from './IntroJourney.module.css'

/** 빠르게 스크롤해 지나가는 구간으로는 카메라를 보내지 않음 (밀리초) */
const SETTLE_MS = 160

// 첫 구간(로고가 제목인 첫 화면)과 마지막 구간. 구간 순서를 바꿔도 처음·마지막 구간에 시작 버튼이 남게 id가 아닌 순서로 정함
const FIRST = JOURNEY[0]!
const LAST = JOURNEY[JOURNEY.length - 1]!

// 1 → '01'처럼 두 자리로 맞춤
const pad = (n: number) => String(n).padStart(2, '0')

/** 구간의 천체(또는 규모 전체)로 카메라를 보냄 */
function flyTo(stop: JourneyStop) {
  if (stop.focus) viewActions.selectIn(stop.scale, stop.focus)
  else viewActions.setScale(stop.scale)
}

/**
 * 소개 둘러보기: 스크롤하면 태양 → 지구 → 달 → 태양계 → 우리 은하로 카메라가 옮겨 가고,
 * 구간마다 천체 좌표 표지와 기능 소개가 나옵니다. 오른쪽 아래에서 구간을 오갈 수 있음
 */
export function IntroJourney(props: { onStart: () => void }) {
  // 스크롤되는 요소. 이름 뒤의 !는 "쓰기 전에 꼭 채워진다"는 표시입니다 (아래 ref가 채움)
  let scroller!: HTMLDivElement
  /** 구간 요소 → 구간 id (관찰자가 알려 준 요소가 어느 구간인지 찾음) */
  const stopOf = new Map<Element, StopId>()
  // 스크립트가 붙었는지. 붙은 뒤에만 나타나는 효과를 켭니다 (스크립트 없이도 글은 보이게)
  const [enhanced, setEnhanced] = createSignal(false)
  // 한 번이라도 화면에 들어온 구간 (나타나는 효과를 한 번만 주려고)
  const [seen, setSeen] = createSignal(new Set<StopId>([FIRST.id]))
  // 지금 구간의 순서
  const index = () => JOURNEY.findIndex((stop) => stop.id === activeStop())

  onMount(() => {
    setEnhanced(true)
    // 요소가 화면(여기서는 scroller)에 얼마나 들어왔는지 알려 주는 브라우저 API
    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          // 화면에서 나간 알림은 건너뜀
          if (!entry.isIntersecting) continue
          const id = stopOf.get(entry.target)
          if (!id) continue
          journeyActions.setActiveStop(id)
          // 새 Set을 만들어 넣어야 신호가 바뀐 것을 압니다
          setSeen((before) => new Set(before).add(id))
        }
      },
      // 구간의 55%가 보이면 "들어왔다"고 봅니다
      { root: scroller, threshold: 0.55 },
    )
    // 모든 구간을 지켜봄
    for (const section of stopOf.keys()) observer.observe(section)
    onCleanup(() => observer.disconnect())
  })

  // 머문 구간이 바뀌면 잠깐 기다렸다가 카메라를 보냅니다.
  // on(신호, 함수)는 "이 신호가 바뀔 때만 실행"하라고 추적 대상을 정해 주는 Solid 도우미입니다
  createEffect(
    on(activeStop, (id) => {
      const stop = JOURNEY.find((item) => item.id === id)
      if (!stop) return
      // 그사이 다른 구간으로 넘어가면 아래 onCleanup이 이 타이머를 지워 지나친 구간으로는 가지 않습니다
      const timer = setTimeout(() => flyTo(stop), SETTLE_MS)
      onCleanup(() => clearTimeout(timer))
    }),
  )

  // 오른쪽 아래 버튼: 이전·다음 구간으로 스크롤
  const scrollToStop = (next: number) => {
    const stop = JOURNEY[next]
    if (!stop) return
    document
      .getElementById(stopElementId(stop.id))
      ?.scrollIntoView({ behavior: prefersReducedMotion() ? 'auto' : 'smooth' })
  }

  return (
    <div
      ref={scroller}
      class={cn(styles.journey, enhanced() && styles.enhanced)}
      // 불러오기 화면이 덮고 있는 동안에는 조작할 수 없게
      inert={phase() === 'loading' ? true : undefined}
    >
      <For each={JOURNEY}>
        {(stop) => {
          // 구간과 제목을 잇는 id
          const headingId = `${stopElementId(stop.id)}-title`
          return (
            <section
              // 요소가 만들어질 때 "이 요소는 이 구간"이라고 적어 둠
              ref={(el) => stopOf.set(el, stop.id)}
              id={stopElementId(stop.id)}
              // -1이면 Tab으로는 닿지 않지만 스크립트로 초점을 줄 수 있습니다 (#링크·건너뛰기로 이동했을 때)
              tabIndex={-1}
              aria-labelledby={headingId}
              class={cn(
                styles.stop,
                stop === FIRST && styles.hero,
                seen().has(stop.id) && styles.seen,
              )}
            >
              <div class={styles.copy}>
                <p class={styles.place}>{t(stop.place)}</p>
                <Show
                  when={stop.title}
                  // 제목이 없는 첫 구간은 로고가 제목(h1)
                  fallback={
                    <h1 id={headingId} class={styles.logo}>
                      <span class="sr-only">Original Universe</span>
                      <Logotype decorative />
                    </h1>
                  }
                >
                  {/* Show의 자식을 함수로 쓰면 when의 값(여기서는 제목 키)을 받습니다. null이 아님이 보장됩니다 */}
                  {(title) => (
                    <h2 id={headingId} class={styles.title}>
                      {t(title())}
                    </h2>
                  )}
                </Show>
                <p class={styles.body}>{t(stop.body)}</p>
                {/* 처음과 마지막 구간에만 시작 버튼 */}
                <Show when={stop === FIRST || stop === LAST}>
                  <div class={styles.actions}>
                    <Button variant="primary" chevron onClick={props.onStart}>
                      {t('page.start')}
                    </Button>
                    {/* 첫 구간에는 둘러보기로 내려가는 링크도 */}
                    <Show when={stop === FIRST}>
                      <a
                        href={`#${stopElementId(JOURNEY[1]!.id)}`}
                        class={styles.tour}
                      >
                        {t('intro.tour')}
                        <svg viewBox="0 0 12 12" aria-hidden="true">
                          <path d="M6 2v8M2.5 6.5 6 10l3.5-3.5" />
                        </svg>
                      </a>
                    </Show>
                  </div>
                </Show>
              </div>
            </section>
          )
        }}
      </For>
      {/* 오른쪽 아래: 이전·다음 버튼과 지금 구간 표시 */}
      <div class={styles.dock}>
        <button
          type="button"
          class={styles.step}
          aria-label={t('intro.prev')}
          // 첫 구간에서는 이전 버튼을 끔
          disabled={index() <= 0}
          onClick={() => scrollToStop(index() - 1)}
        >
          <svg viewBox="0 0 12 12" aria-hidden="true">
            <path d="M2.5 7.5 6 4l3.5 3.5" />
          </svg>
        </button>
        {/* aria-live="polite": 내용이 바뀌면 화면 낭독기가 하던 말을 마친 뒤 읽어 줍니다 */}
        <p class={styles.where} aria-live="polite">
          <span class={styles.count}>
            {t('intro.position', {
              index: pad(index() + 1),
              total: pad(JOURNEY.length),
            })}
          </span>
          <span>{t(JOURNEY[Math.max(0, index())].nav)}</span>
        </p>
        <button
          type="button"
          class={styles.step}
          aria-label={t('intro.next')}
          // 마지막 구간에서는 다음 버튼을 끔
          disabled={index() >= JOURNEY.length - 1}
          onClick={() => scrollToStop(index() + 1)}
        >
          <svg viewBox="0 0 12 12" aria-hidden="true">
            <path d="M2.5 4.5 6 8l3.5-3.5" />
          </svg>
        </button>
      </div>
    </div>
  )
}
