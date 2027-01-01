/**
 * 거리 눈금 아홉 개. 눈금을 누르면 날아가고, 줄을 끌면 손잡이를 따라 바로 거리가 바뀝니다.
 * 굴리기·찾기로 거리가 바뀌면 손잡이도 함께 움직입니다.
 */
import { For } from 'solid-js'
import { clamp } from '@/shared/lib'
import { STOPS } from '../model/scale'
import { formatDistance } from '../model/units'
import { locale } from '@/shared/i18n'
import { pick, t } from './i18n'
import { ArrowIcon } from './icons'
import styles from './ScaleBar.module.css'

interface Props {
  position: number
  /** 지금 보는 거리(파섹). 눈금 위치는 태양에서 잰 거리라 조금 다름 */
  distance: number
  onGo: (index: number) => void
  onSlide: (position: number) => void
}

const LAST = STOPS.length - 1

export function ScaleBar(props: Props) {
  let line: HTMLDivElement | undefined
  /** 끌기 시작한 자리. 조금이라도 움직이기 전에는 누르기로 봄 */
  let press: { id: number; x: number; moved: boolean } | undefined
  const nearest = () => Math.round(props.position)

  const positionAt = (clientX: number) => {
    const box = line?.getBoundingClientRect()
    if (!box) return props.position
    const cell = box.width / STOPS.length
    return (
      clamp((clientX - box.left - cell / 2) / (box.width - cell), 0, 1) * LAST
    )
  }
  const onPointerMove = (event: PointerEvent) => {
    if (!press || press.id !== event.pointerId) return
    if (!press.moved && Math.abs(event.clientX - press.x) < 5) return
    if (!press.moved) line?.setPointerCapture(event.pointerId)
    press.moved = true
    props.onSlide(positionAt(event.clientX))
  }
  const onKeyDown = (event: KeyboardEvent) => {
    const step = {
      ArrowRight: 0.25,
      ArrowUp: 0.25,
      ArrowLeft: -0.25,
      ArrowDown: -0.25,
      PageUp: 1,
      PageDown: -1,
    }[event.key]
    const next =
      event.key === 'Home'
        ? 0
        : event.key === 'End'
          ? LAST
          : step === undefined
            ? undefined
            : props.position + step
    if (next === undefined) return
    event.preventDefault()
    event.stopPropagation()
    props.onSlide(clamp(next, 0, LAST))
  }

  return (
    <div class={styles.scale} role="group" aria-label={t('scale.label')}>
      <div class={styles.now}>
        <button
          type="button"
          aria-label={t('scale.closer')}
          disabled={nearest() === 0}
          onClick={() => props.onGo(nearest() - 1)}
        >
          <ArrowIcon back />
        </button>
        <b>{pick(STOPS[nearest()].label)}</b>
        <button
          type="button"
          aria-label={t('scale.further')}
          disabled={nearest() === LAST}
          onClick={() => props.onGo(nearest() + 1)}
        >
          <ArrowIcon />
        </button>
      </div>
      <div
        ref={line}
        class={styles.line}
        style={{ '--n': STOPS.length, '--at': props.position / LAST }}
        onPointerDown={(event) =>
          (press = { id: event.pointerId, x: event.clientX, moved: false })
        }
        onPointerMove={onPointerMove}
        onPointerUp={() => setTimeout(() => (press = undefined))}
        onPointerCancel={() => (press = undefined)}
      >
        <i aria-hidden="true" />
        <i aria-hidden="true" />
        {/* 키보드·화면 낭독기로 사이 구간까지 움직이는 손잡이. 눈금 위치를 따라다님 */}
        <div
          class={styles.thumb}
          role="slider"
          tabIndex={0}
          aria-label={t('scale.slider')}
          aria-valuemin={0}
          aria-valuemax={LAST}
          aria-valuenow={Math.round(props.position * 100) / 100}
          aria-valuetext={`${pick(STOPS[nearest()].label)}, ${formatDistance(props.distance, locale())}`}
          onKeyDown={onKeyDown}
        />
        <For each={STOPS}>
          {(stop, i) => (
            <button
              type="button"
              data-on={i() === nearest()}
              data-past={i() <= props.position + 0.02}
              aria-current={i() === nearest() ? 'true' : undefined}
              onClick={() => !press?.moved && props.onGo(i())}
            >
              <span>{pick(stop.label)}</span>
            </button>
          )}
        </For>
      </div>
    </div>
  )
}
