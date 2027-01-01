/** 우주선이 지나온 길: 행성 궤도나 지구 둘레에 날짜를 따라 그리는 작은 그림 */
import { Show, createEffect, createSignal, onCleanup, onMount } from 'solid-js'
import { prefersReducedMotion } from '@/shared/lib'
import { locale } from '@/shared/i18n'
import type { Trip } from '../model/data'
import {
  PLANETS,
  julianDay,
  orbitLine,
  planetById,
  planetPosition,
} from '../model/planets'
import { AU, KM, TILT } from '../model/units'
import { pick, t } from './i18n'
import styles from './Card.module.css'

const SECONDS = 12
const W = 356
const H = 224

const EARTH_RADIUS = (6378 * KM) / AU

/** 율리우스일 → 읽는 날짜 */
const dayOf = (jd: number) =>
  new Date((jd - 2440587.5) * 86400000).toLocaleDateString(
    locale() === 'ko' ? 'ko-KR' : 'en-GB',
    { year: 'numeric', month: 'long', day: 'numeric', timeZone: 'UTC' },
  )

/** 지구에서 본 천체의 자리(AU) */
const fromEarth = (id: 'moon' | 'sun', jd: number) => {
  const earth = planetById('earth')
  const moon = planetById('moon')
  if (!earth || !moon) return [0, 0, 0]
  const center = planetPosition(earth, jd)
  const at = id === 'moon' ? planetPosition(moon, jd) : [0, 0, 0]
  return at.map((v, i) => (v - center[i]) / AU)
}

export function Journey(props: { name: string; launch: string; trip: Trip }) {
  let canvas: HTMLCanvasElement | undefined
  const [playing, setPlaying] = createSignal(!prefersReducedMotion())
  const [share, setShare] = createSignal(prefersReducedMotion() ? 1 : 0)

  /** 적도 좌표(AU) → 황도면을 위에서 비스듬히 본 화면 */
  const flat = ([x, y, z]: readonly number[], turn = 0) => {
    const north = y * Math.cos(TILT) + z * Math.sin(TILT)
    const up = -y * Math.sin(TILT) + z * Math.cos(TILT)
    const across = x * Math.cos(turn) - north * Math.sin(turn)
    const along = x * Math.sin(turn) + north * Math.cos(turn)
    return [across, -along * 0.62 - up * 0.78]
  }
  /** 태양이 늘 왼쪽에 오도록 돌릴 각 */
  const turnAt = (jd: number) => {
    if (!props.trip.beside) return 0
    const [x, y, z] = fromEarth('sun', jd)
    return Math.PI - Math.atan2(y * Math.cos(TILT) + z * Math.sin(TILT), x)
  }
  /** 행성 궤도와 지금 자리 */
  const drawPlanets = (
    context: CanvasRenderingContext2D,
    at: (p: number[]) => [number, number],
    k: number,
    jd: number,
  ) => {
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
      const [x, y] = at(flat(planetPosition(planet, jd).map((v) => v / AU)))
      context.fillStyle = planet.color
      context.beginPath()
      context.arc(x, y, 2.4, 0, 7)
      context.fill()
      if (radius > 16 && x > 4 && x < W - 50)
        context.fillText(pick(planet.name), x + 6, y + 3.5)
    }
  }
  /** 달의 길과 지금 자리. 지구 가까이만 도는 그림에는 그리지 않음 */
  const drawMoon = (
    context: CanvasRenderingContext2D,
    at: (p: number[]) => [number, number],
    k: number,
    jd: number,
  ) => {
    const moon = planetById('moon')
    const radius = (((moon?.around?.km ?? 0) * KM) / AU) * k
    if (!moon || radius > W * 0.9 || radius < 6) return
    context.beginPath()
    for (let i = 0; i <= 72; i++) {
      const [x, y] = at(
        flat(fromEarth('moon', jd + (i / 72) * 27.32), turnAt(jd)),
      )
      if (i) context.lineTo(x, y)
      else context.moveTo(x, y)
    }
    context.strokeStyle = 'rgb(150 190 255 / 22%)'
    context.stroke()
    const [x, y] = at(flat(fromEarth('moon', jd), turnAt(jd)))
    context.fillStyle = moon.color
    context.beginPath()
    context.arc(x, y, 3, 0, 7)
    context.fill()
    if (radius > 20 && x < W - 40)
      context.fillText(pick(moon.name), x + 7, y - 5)
  }

  const draw = () => {
    const context = canvas?.getContext('2d')
    if (!canvas || !context) return
    const ratio = Math.min(2, window.devicePixelRatio || 1)
    canvas.width = W * ratio
    canvas.height = H * ratio
    context.setTransform(ratio, 0, 0, ratio, 0, 0)
    const { path, from } = props.trip
    const earthly = from === 'earth'
    const end = Math.max(1, Math.floor(share() * (path.length - 1)))
    const now = path[end]
    const points = path
      .slice(0, end + 1)
      .map((row) => flat(row.slice(1), turnAt(row[0])))
    // 지나온 만큼이 다 들어오게, 나아갈수록 천천히 넓힘
    const reach =
      Math.max(
        earthly ? EARTH_RADIUS * 1.15 : 1.3,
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
    if (earthly) drawMoon(context, at, k, now[0])
    else drawPlanets(context, at, k, now[0])
    // 가운데: 태양은 고른 점, 지구는 실제 크기(너무 작으면 점)
    const middle = earthly ? Math.max(3.4, EARTH_RADIUS * k) : 4
    context.fillStyle = earthly ? '#4f8fe0' : '#ffd27a'
    context.beginPath()
    context.arc(W / 2, H / 2, middle, 0, 7)
    context.fill()
    if (earthly && middle < 30) {
      context.fillText(
        pick(planetById('earth')?.name ?? { ko: '', en: '' }),
        W / 2 -
          middle -
          5 -
          context.measureText(
            pick(planetById('earth')?.name ?? { ko: '', en: '' }),
          ).width,
        H / 2 - 5,
      )
    }
    if (props.trip.beside) {
      context.fillStyle = '#ffd27a'
      context.fillText(t('card.sunward'), 12, H / 2 + 3)
    }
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
    context.fillStyle = '#e9f1ff'
    context.fillText(dayOf(now[0]), 12, 20)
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
      <p class={styles.soft}>
        {t(
          props.trip.kind === 'sketch'
            ? 'card.journeySketch'
            : props.trip.kind === 'orbit'
              ? 'card.journeyOrbit'
              : props.trip.beside
                ? 'card.journeyBeside'
                : 'card.journeyNote',
        )}
      </p>
      {/* JPL 기록이 발사보다 한참 뒤에 시작하는 것 */}
      <Show
        when={
          props.trip.kind === 'jpl' &&
          props.trip.path[0][0] > julianDay(Date.parse(props.launch)) + 12
        }
      >
        <p class={styles.soft}>
          {t('card.journeyLate', { d: dayOf(props.trip.path[0][0]) })}
        </p>
      </Show>
    </section>
  )
}
