/** 광속 이동: 화면을 빛줄기로 덮고(0.96초) 그 사이 장면을 바꾼 뒤 걷습니다 */
import { Show, createSignal, onCleanup } from 'solid-js'
import { prefersReducedMotion } from '@/shared/lib'
import { t } from '../i18n'
import { WARP, startField } from './field'
import styles from './Warp.module.css'

interface Trip {
  name: string
  phase: 'leave' | 'arrive'
}

/** go(이름, 바꾸기)를 부르면 덮은 사이에 바꾸기를 실행. hold는 걷지 않고 덮은 채로 둠(다른 사이트로 떠날 때) */
export function createWarp() {
  const [trip, setTrip] = createSignal<Trip>()
  let field: ReturnType<typeof startField> | undefined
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
    later(swap, fast ? 160 : WARP.swap)
    if (!hold) later(arrive, fast ? 240 : WARP.reveal)
  }

  /** 다른 사이트에서 넘어왔을 때: 빛줄기에 덮인 채로 시작해 바로 걷힘 */
  const land = (name: string) => {
    clear()
    setTrip({ name, phase: 'leave' })
    later(arrive, prefersReducedMotion() ? 80 : 240)
  }

  const view = () => (
    <Show when={trip()}>
      {(now) => (
        <div class={styles.portal} data-phase={now().phase} data-ui>
          <Show when={!prefersReducedMotion()}>
            <canvas
              ref={(canvas) =>
                queueMicrotask(() => (field = startField(canvas)))
              }
              aria-hidden="true"
            />
          </Show>
          <p role="status">{t('warp.to', { name: now().name })}</p>
        </div>
      )}
    </Show>
  )
  return { go, land, view, active: () => trip() !== undefined }
}
