/** "우주 한 바퀴" 영상: 땅(지도·위성 사진)은 DOM 그림으로, 우주는 3D 장면으로 이어 보여 줍니다 */
import {
  For,
  Show,
  createEffect,
  createMemo,
  createSignal,
  onCleanup,
  onMount,
} from 'solid-js'
import type { JSX } from 'solid-js'
import { clamp, smoothstep } from '@/shared/lib'
import { locale } from '@/shared/i18n'
import {
  FILM_SECONDS,
  GROUND_TOP,
  chapterAt,
  chaptersOf,
  heightAt,
} from '../../model/film'
import type { City, makeFilm } from '../../model/film'
import { pick, t } from '../i18n'
import { ArrowIcon, CloseIcon, PauseIcon, PlayIcon, SoundIcon } from '../icons'
import { FilmSound } from './sound'
import { splitDistance } from './words'
import styles from './Film.module.css'

/** 땅 그림의 너비(m): 건물 지도, 위성 사진 다섯 장 */
const WIDTHS = [1100, 4000, 20000, 110000, 700000, 3500000]
const clock = (seconds: number) =>
  `${Math.floor(seconds / 60)}:${String(Math.floor(seconds % 60)).padStart(2, '0')}`

interface Props {
  city: City
  film: ReturnType<typeof makeFilm>
  /** 영상의 지금 시각(초)을 3D 장면에 알림 */
  onTime: (seconds: number) => void
  onStop: () => void
  onExplore: () => void
  onCities: () => void
}

export function Film(props: Props) {
  let box: HTMLDivElement | undefined
  const [time, setTime] = createSignal(0)
  const [playing, setPlaying] = createSignal(true)
  const [slow, setSlow] = createSignal(false)
  const [muted, setMuted] = createSignal(false)
  const [size, setSize] = createSignal({ width: 1440, height: 900 })
  const sound = new FilmSound()
  const chapters = createMemo(() => chaptersOf(props.city))
  const chapter = () => chapterAt(chapters(), time())
  const ended = () => time() >= FILM_SECONDS
  const words = createMemo(() => chapters()[chapter()])
  const away = () => splitDistance(props.film.awayAt(time()), locale())

  const seek = (seconds: number) => {
    setTime(clamp(seconds, 0, FILM_SECONDS))
    if (ended()) setPlaying(false)
  }
  const step = (by: number) => {
    const next = chapters()[clamp(chapter() + by, 0, chapters().length - 1)]
    seek(next.at + 0.01)
  }

  onMount(() => {
    sound.start()
    box?.focus()
    const measure = () =>
      box && setSize({ width: box.clientWidth, height: box.clientHeight })
    measure()
    const observer = new ResizeObserver(measure)
    if (box) observer.observe(box)
    let last = 0
    let frame = requestAnimationFrame(function run(now) {
      frame = requestAnimationFrame(run)
      const seconds = last ? Math.min(0.1, (now - last) / 1000) : 0
      last = now
      if (playing() && !document.hidden)
        seek(time() + seconds * (slow() ? 0.5 : 1))
    })
    onCleanup(() => {
      cancelAnimationFrame(frame)
      observer.disconnect()
      sound.stop()
    })
  })
  createEffect(() => props.onTime(time()))
  createEffect(() =>
    sound.move(words().chord, clamp((time() - 30) / 100, 0, 1)),
  )
  createEffect(() => sound.mute(muted()))
  createEffect(() => sound.pause(!playing() && !ended()))

  /** 땅 그림 한 장의 모양: 높이에 맞춰 줄이고, 화면의 절반쯤까지 작아지면 사라짐 */
  const ground = (width: number, i: number): JSX.CSSProperties => {
    const height = heightAt(time())
    const view = 2 * height * Math.tan((27.5 * Math.PI) / 180)
    const px = (width / view) * size().height
    const cover = Math.max(size().width, size().height)
    const last = i === WIDTHS.length - 1
    const opacity = last
      ? 1 - smoothstep(GROUND_TOP * 0.42, GROUND_TOP, height)
      : smoothstep(cover * 0.5, cover * 0.85, px)
    return {
      transform: `translate(-50%, -50%) scale(${px / 1024})`,
      opacity,
      visibility: opacity < 0.01 || px > cover * 60 ? 'hidden' : undefined,
    }
  }
  const onKeyDown = (event: KeyboardEvent) => {
    if (event.target instanceof HTMLInputElement) return
    if (event.key === ' ' && event.target === box) setPlaying(!playing())
    else if (event.key === 'ArrowRight') step(1)
    else if (event.key === 'ArrowLeft') step(-1)
    else return
    event.preventDefault()
  }
  onMount(() => {
    const escape = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return
      event.stopImmediatePropagation()
      props.onStop()
    }
    box?.addEventListener('keydown', onKeyDown)
    document.addEventListener('keydown', escape, true)
    onCleanup(() => document.removeEventListener('keydown', escape, true))
  })

  return (
    <div
      ref={box}
      class={styles.film}
      role="dialog"
      aria-modal="true"
      aria-label={t('film.label')}
      tabIndex={-1}
      data-ui
    >
      <Show when={heightAt(time()) < GROUND_TOP && time() < 60}>
        <div
          class={styles.ground}
          aria-hidden="true"
          style={{
            opacity:
              1 - smoothstep(GROUND_TOP * 0.42, GROUND_TOP, heightAt(time())),
          }}
        >
          <For each={WIDTHS.map((width, i) => ({ width, i })).reverse()}>
            {({ width, i }) => (
              <img
                src={`${import.meta.env.BASE_URL}cosmos/cities/${props.city.id}-${i}.webp`}
                alt=""
                width="1024"
                height="1024"
                style={ground(width, i)}
              />
            )}
          </For>
          <Show when={props.city.photo}>
            <img
              class={styles.photo}
              src={`${import.meta.env.BASE_URL}cosmos/cities/${props.city.id}-street.webp`}
              alt=""
              style={{
                opacity: 1 - smoothstep(4, 6, time()),
                scale: 1 + time() * 0.012,
              }}
            />
          </Show>
          <p class={styles.pin} style={{ opacity: smoothstep(6, 7, time()) }}>
            <span>{pick(props.city.name)}</span>
          </p>
        </div>
      </Show>
      <div class={styles.top}>
        <button
          type="button"
          aria-label={t(muted() ? 'film.soundOn' : 'film.soundOff')}
          onClick={() => setMuted(!muted())}
        >
          <SoundIcon off={muted()} />
        </button>
        <button type="button" onClick={() => props.onStop()}>
          <CloseIcon /> {t('film.stop')}
        </button>
      </div>
      <Show
        when={!ended()}
        fallback={
          <section class={styles.end}>
            <h2>{t('film.endTitle')}</h2>
            <p>{t('film.endWords')}</p>
            <div>
              <button
                type="button"
                class={styles.go}
                onClick={() => props.onExplore()}
              >
                {t('film.explore')}
              </button>
              <button
                type="button"
                onClick={() => {
                  setTime(0)
                  setPlaying(true)
                }}
              >
                {t('film.again')}
              </button>
              <button type="button" onClick={() => props.onCities()}>
                {t('tool.street')}
              </button>
            </div>
            <small>{t('film.sources')}</small>
          </section>
        }
      >
        <section class={styles.panel}>
          <p class={styles.far}>
            <b>{away().value}</b>
            <span>{away().unit}</span>
            <small>
              {t(time() < 4 ? 'film.start' : 'film.from', {
                name: pick(props.city.name),
              })}
            </small>
          </p>
          {/* 장이 바뀔 때마다 글이 다시 떠오르게 새로 그림 */}
          <Show when={words()} keyed>
            {(now) => (
              <div class={styles.words} aria-live="polite">
                <h2>{pick(now.title)}</h2>
                <p>{pick(now.words)}</p>
              </div>
            )}
          </Show>
          <div class={styles.time}>
            <span>{clock(time())}</span>
            <input
              type="range"
              min={0}
              max={FILM_SECONDS}
              step={1}
              value={Math.round(time())}
              aria-label={t('film.timeline')}
              aria-valuetext={`${clock(time())} / ${clock(FILM_SECONDS)}`}
              style={{ '--p': `${(time() / FILM_SECONDS) * 100}%` }}
              onInput={(event) => seek(Number(event.currentTarget.value))}
            />
            <span>{clock(FILM_SECONDS)}</span>
            <button
              type="button"
              class={styles.slow}
              aria-pressed={slow()}
              onClick={() => setSlow(!slow())}
            >
              {t('film.slow')}
            </button>
          </div>
          <div class={styles.foot}>
            <button
              type="button"
              aria-label={t('film.back')}
              disabled={chapter() === 0}
              onClick={() => step(-1)}
            >
              <ArrowIcon back />
            </button>
            <button
              type="button"
              aria-label={t(playing() ? 'film.pause' : 'film.play')}
              onClick={() => setPlaying(!playing())}
            >
              {playing() ? <PauseIcon /> : <PlayIcon />}
            </button>
            <button
              type="button"
              aria-label={t('film.next')}
              onClick={() =>
                chapter() === chapters().length - 1
                  ? seek(FILM_SECONDS)
                  : step(1)
              }
            >
              <ArrowIcon />
            </button>
            <small>
              {words().credit && pick(words().credit ?? words().title)}
            </small>
          </div>
        </section>
      </Show>
    </div>
  )
}
