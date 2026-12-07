/**
 * 소개 화면의 불러오기입니다: 로고, 한 줄 소개, 가는 진행선과 백분율, 준비 단계 문구, 건너뛰기 버튼.
 */
import { createEffect, createSignal, onCleanup, onMount } from 'solid-js'
import { Logotype } from '@/shared/ui'
import { cn, prefersReducedMotion } from '@/shared/lib'
import { sceneLoad } from '../viewport/sceneLoad'
import { t } from '../i18n'
import type { MessageKey } from '../i18n'
import { loadProgress, stageIndex } from './loading'
import styles from './IntroLoader.module.css'

// 진행률에 따라 차례로 보여 줄 준비 문구의 키
const STAGES: MessageKey[] = [
  'intro.stage1',
  'intro.stage2',
  'intro.stage3',
  'intro.stage4',
  'intro.stage5',
  'intro.stage6',
  'intro.stage7',
  'intro.stage8',
]

/** 첫 장면을 그린 뒤 남은 텍스처를 이만큼만 기다림 (밀리초) */
const AFTER_READY_MS = 6000
/** 3D가 끝내 준비되지 않아도 둘러보기를 여는 시간 (밀리초) */
const LOAD_CAP_MS = 25_000

/**
 * 소개 화면의 불러오기: 로고, 한 줄 소개, 가는 진행선과 백분율, 준비 단계 문구, 건너뛰기.
 * 3D 장면을 다 받으면 `onDone`으로 둘러보기를 엶
 */
export function IntroLoader(props: {
  leaving: boolean
  onDone: () => void
  onSkip: () => void
}) {
  // 글꼴을 다 받았는지
  const [fonts, setFonts] = createSignal(false)
  // 화면에 보이는 진행률 (0~1). 실제 진행률을 부드럽게 따라갑니다
  const [shown, setShown] = createSignal(0)
  // 실제 진행률 (3D 불러오기 상태와 글꼴로 계산)
  const target = () => loadProgress(sceneLoad(), fonts())
  const percent = () => Math.round(shown() * 100)

  onMount(() => {
    // document.fonts.ready는 글꼴을 다 받으면 끝나는 Promise
    void document.fonts.ready.then(() => setFonts(true))
    // 보이는 진행률은 목표를 부드럽게 따라갑니다 (줄어들지는 않음)
    let frame = 0
    const tick = () => {
      const goal = target()
      setShown((now) => {
        // '동작 줄이기'면 부드럽게 채우지 않고 바로 목표값으로
        if (prefersReducedMotion()) return Math.max(now, goal)
        // 매 프레임 남은 거리의 8%씩 다가갑니다 (처음엔 빠르고 끝에서 느려지는 감속 효과)
        const next = now + (goal - now) * 0.08
        // 거의 다 왔으면 목표값으로 맞춤 (끝없이 가까워지기만 하는 것을 막음)
        return goal - next < 0.004 ? Math.max(now, goal) : Math.max(now, next)
      })
      frame = requestAnimationFrame(tick)
    }
    frame = requestAnimationFrame(tick)
    // 아무리 오래 걸려도 이 시간이 지나면 둘러보기를 엽니다
    const cap = setTimeout(props.onDone, LOAD_CAP_MS)
    // 화면을 떠나면 프레임 예약과 타이머를 취소
    onCleanup(() => {
      cancelAnimationFrame(frame)
      clearTimeout(cap)
    })
  })

  // 보이는 진행률이 100%가 되면 끝났다고 알림
  createEffect(() => {
    if (shown() >= 1) props.onDone()
  })
  // 첫 장면을 그렸으면 남은 텍스처를 잠깐만 더 기다립니다.
  // 효과 안의 onCleanup은 효과가 다시 실행되기 전(과 사라질 때) 불려 이전 타이머를 지웁니다
  createEffect(() => {
    if (sceneLoad().status !== 'ready') return
    const wait = setTimeout(props.onDone, AFTER_READY_MS)
    onCleanup(() => clearTimeout(wait))
  })

  // 지금 보여 줄 준비 문구
  const stage = () =>
    shown() >= 1
      ? t('intro.ready')
      : t(STAGES[stageIndex(shown(), STAGES.length)])

  return (
    <div class={cn(styles.loader, props.leaving && styles.leaving)}>
      <div class={styles.center}>
        <h1 class={styles.logo}>
          {/* 로고 그림은 장식으로 숨기고, 화면 낭독기에는 이 글자를 읽어 줍니다 */}
          <span class="sr-only">Original Universe</span>
          <Logotype decorative write />
        </h1>
        <p class={styles.lead}>{t('intro.loaderLead')}</p>
        {/* 네이티브 진행 막대. 화면 낭독기가 값을 알아서 읽으므로 아래 글자들은 aria-hidden으로 숨깁니다 */}
        <progress
          class={styles.bar}
          max={100}
          value={percent()}
          aria-label={t('intro.progressLabel')}
        />
        <p class={styles.percent} aria-hidden="true">
          {t('intro.loading')} {percent()}%
        </p>
        <p class={styles.stage} aria-hidden="true">
          {stage()}
        </p>
      </div>
      {/* 기다리지 않고 바로 시작 */}
      <button type="button" class={styles.skip} onClick={() => props.onSkip()}>
        {t('intro.skip')}
      </button>
    </div>
  )
}
