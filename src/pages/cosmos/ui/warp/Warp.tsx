/** 광속 이동: 화면을 빛줄기로 덮고(0.96초) 그 사이 장면을 바꾼 뒤 걷습니다 */
import { Show, createSignal, onCleanup, onMount } from 'solid-js'
import { prefersReducedMotion } from '@/shared/lib'
import { t } from '../i18n'
import { WARP, startField } from './field'
import { handOver, uncoverFirst } from './frame'
import styles from './Warp.module.css'

interface Trip {
  name: string
  /** leave: 덮는 중, hold: 덮인 채 기다림, arrive: 걷힘 */
  phase: 'leave' | 'hold' | 'arrive'
}

/** go(이름, 바꾸기)를 부르면 덮은 사이에 바꾸기를 실행. hold는 걷지 않고 덮은 채로 둠(다른 사이트로 떠날 때) */
export function createWarp() {
  const [trip, setTrip] = createSignal<Trip>()
  let field: ReturnType<typeof startField> | undefined
  let screen: HTMLCanvasElement | undefined
  const timers: ReturnType<typeof setTimeout>[] = []
  const later = (run: () => void, ms: number) =>
    timers.push(setTimeout(run, ms))
  const clear = () => {
    field?.stop()
    field = undefined
    timers.splice(0).forEach(clearTimeout)
  }
  onCleanup(clear)

  const arrive = () => {
    field?.brake()
    setTrip((now) => now && { ...now, phase: 'arrive' })
    later(() => {
      clear()
      setTrip(undefined)
    }, WARP.arrive)
  }

  const go = (name: string, swap: () => void, hold = false) => {
    clear()
    setTrip({ name, phase: 'leave' })
    // 동작 줄이기: 빛줄기 없이 짧게 어두워졌다 밝아짐
    const fast = prefersReducedMotion()
    later(
      () => {
        if (hold) handOver(screen)
        swap()
      },
      fast ? 160 : WARP.swap,
    )
    if (!hold) later(arrive, fast ? 240 : WARP.reveal)
  }

  /** 다른 사이트에서 넘어왔을 때: 덮인 채로 시작해 land를 부를 때까지 달림 */
  const wait = (name: string) => {
    clear()
    setTrip({ name, phase: 'hold' })
    // 빛줄기가 그려지기 시작한 뒤에 첫 화면의 덮개를 치워야 사이가 비지 않음
    later(uncoverFirst, 80)
  }
  /** 지도가 준비됐거나 쓸 수 없다고 밝혀졌을 때: 덮개를 걷음 */
  const land = () => {
    if (trip()?.phase !== 'hold') return
    later(
      () => {
        uncoverFirst()
        arrive()
      },
      prefersReducedMotion() ? 80 : 300,
    )
  }

  // 떠난 뒤 뒤로 가기로 돌아오면 브라우저가 떠나기 직전 화면을 그대로 되살리므로 덮개를 걷음
  onMount(() => {
    const back = (event: PageTransitionEvent) => {
      if (!event.persisted) return
      clear()
      setTrip(undefined)
    }
    window.addEventListener('pageshow', back)
    onCleanup(() => window.removeEventListener('pageshow', back))
  })

  const view = () => (
    <Show when={trip()}>
      {(now) => (
        <div class={styles.portal} data-phase={now().phase} data-ui>
          <Show when={!prefersReducedMotion()}>
            <canvas
              ref={(canvas) => {
                screen = canvas
                // 덮인 채 시작하면 떠난 화면이 멈춘 자리(1.04초)에서 이어 달림
                const ahead = now().phase === 'hold' ? WARP.swap / 1000 : 0
                queueMicrotask(() => (field = startField(canvas, ahead)))
              }}
              aria-hidden="true"
            />
          </Show>
          <p role="status">{t('warp.to', { name: now().name })}</p>
        </div>
      )}
    </Show>
  )
  return { go, wait, land, view, active: () => trip() !== undefined }
}
