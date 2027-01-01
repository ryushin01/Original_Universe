/** 우주선이 지나온 길: 행성 궤도 위에 날짜를 따라 그리는 작은 그림 */
import { createEffect, createSignal, onCleanup, onMount } from 'solid-js'
import { prefersReducedMotion } from '@/shared/lib'
import { locale } from '@/shared/i18n'
import { PLANETS, orbitLine, planetPosition } from '../model/planets'
import { AU, TILT } from '../model/units'
import { pick, t } from './i18n'
import styles from './Card.module.css'

const SECONDS = 12
const W = 356
const H = 224

export function Journey(props: {
  name: string
  path: readonly (readonly number[])[]
}) {
  let canvas: HTMLCanvasElement | undefined
  const [playing, setPlaying] = createSignal(!prefersReducedMotion())
  const [share, setShare] = createSignal(prefersReducedMotion() ? 1 : 0)

  /** 적도 좌표(AU) → 황도면을 위에서 비스듬히 본 화면 */
  const flat = ([x, y, z]: readonly number[]) => {
    const north = y * Math.cos(TILT) + z * Math.sin(TILT)
    const up = -y * Math.sin(TILT) + z * Math.cos(TILT)
    return [x, -north * 0.62 - up * 0.78]
  }

  const draw = () => {
    const context = canvas?.getContext('2d')
    if (!canvas || !context) return
    const ratio = Math.min(2, window.devicePixelRatio || 1)
    canvas.width = W * ratio
    canvas.height = H * ratio
    context.setTransform(ratio, 0, 0, ratio, 0, 0)
    const { path } = props
    const end = Math.max(1, Math.floor(share() * (path.length - 1)))
    const now = path[end]
    const points = path.slice(0, end + 1).map((row) => flat(row.slice(1)))
    // 지나온 만큼이 다 들어오게, 나아갈수록 천천히 넓힘
    const reach =
      Math.max(
        1.3,
        ...points.map(([x, y]) =>
          Math.max(Math.abs(x) * (H / W) * 1.1, Math.abs(y)),
        ),
      ) * 1.16
    const k = H / 2 / reach
    const at = ([x, y]: number[]): [number, number] => [
      W / 2 + x * k,
      H / 2 + y * k,
    ]
    context.font = '500 10.5px Geist, Freesentation, sans-serif'
    for (const planet of PLANETS.slice(0, 8)) {
      const radius = (planet.orbit?.[0] ?? 0) * k
      if (radius < 7 || radius > W * 1.5) continue
      context.beginPath()
      orbitLine(planet, 96).forEach((p, i) => {
        const [x, y] = at(flat(p.map((v) => v / AU)))
        if (i) context.lineTo(x, y)
        else context.moveTo(x, y)
      })
      context.strokeStyle = 'rgb(150 190 255 / 16%)'
      context.stroke()
      const [x, y] = at(flat(planetPosition(planet, now[0]).map((v) => v / AU)))
      context.fillStyle = planet.color
      context.beginPath()
      context.arc(x, y, 2.4, 0, 7)
      context.fill()
      if (radius > 16 && x > 4 && x < W - 50)
        context.fillText(pick(planet.name), x + 6, y + 3.5)
    }
    context.fillStyle = '#ffd27a'
    context.beginPath()
    context.arc(W / 2, H / 2, 4, 0, 7)
    context.fill()
    context.beginPath()
    points
      .map(at)
      .forEach(([x, y], i) => (i ? context.lineTo(x, y) : context.moveTo(x, y)))
    context.strokeStyle = '#9df2c4'
    context.lineWidth = 1.6
    context.stroke()
    const [x, y] = at(points[points.length - 1])
    context.fillStyle = '#9df2c4'
    context.beginPath()
    context.arc(x, y, 3.4, 0, 7)
    context.fill()
    context.fillText(
      props.name,
      Math.min(x + 8, W - context.measureText(props.name).width - 6),
      Math.max(30, y + 4),
    )
    const date = new Date((now[0] - 2440587.5) * 86400000)
    context.fillStyle = '#e9f1ff'
    context.fillText(
      date.toLocaleDateString(locale() === 'ko' ? 'ko-KR' : 'en-GB', {
        year: 'numeric',
        month: 'long',
        day: 'numeric',
        timeZone: 'UTC',
      }),
      12,
      20,
    )
  }

  createEffect(draw)
  onMount(() => {
    let last = 0
    let frame = requestAnimationFrame(function step(time) {
      frame = requestAnimationFrame(step)
      const seconds = last ? (time - last) / 1000 : 0
      last = time
      if (!playing()) return
      setShare((now) => Math.min(1, now + seconds / SECONDS))
      if (share() >= 1) setPlaying(false)
    })
    onCleanup(() => cancelAnimationFrame(frame))
  })

  const toggle = () => {
    if (share() >= 1) setShare(0)
    setPlaying(!playing())
  }
  return (
    <section>
      <h3>{t('card.journey')}</h3>
      <canvas
        ref={canvas}
        class={styles.journey}
        role="img"
        aria-label={`${t('card.journey')}: ${props.name}`}
      />
      <div class={styles.actions}>
        <button type="button" onClick={toggle}>
          {t(playing() ? 'card.pause' : 'card.play')}
        </button>
        <button
          type="button"
          onClick={() => {
            setShare(0)
            setPlaying(true)
          }}
        >
          {t('card.again')}
        </button>
      </div>
      <p class={styles.soft}>{t('card.journeyNote')}</p>
    </section>
  )
}
