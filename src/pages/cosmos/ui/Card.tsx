/** 고른 천체·우주선·별자리의 정보 창. 넓은 화면은 오른쪽, 휴대폰은 아래에서 올라오는 창 */
import { For, Match, Show, Switch, createSignal } from 'solid-js'
import type { JSX } from 'solid-js'
import { BASE } from '@/shared/config'
import { locale } from '@/shared/i18n'
import { planetById, planetClass } from '../model/planets'
import { SIGNS } from '../model/signs'
import {
  KIND_NAMES,
  PLANET_NAMES,
  TYPE_NAMES,
  agencyName,
  distanceOf,
} from '../model/things'
import type { Thing } from '../model/things'
import { LY, formatDistance } from '../model/units'
import { pick, t } from './i18n'
import type { MessageKey } from './i18n'
import { CloseIcon } from './icons'
import { CraftBody } from './CraftBody'
import { PlanetBody } from './PlanetBody'
import { Row, Sources } from './parts'
import { StarBody } from './StarBody'
import styles from './Card.module.css'

interface ShellProps {
  kicker: string
  title: string
  symbol?: string
  onClose: () => void
  /** 미션 창: 휴대폰에서 단서와 고르기가 보이도록 더 높게 */
  roomy?: boolean
  children: JSX.Element
}

/** 창의 틀. 휴대폰에서는 손잡이를 눌러 반·전체 높이를 바꿈 */
export function Shell(props: ShellProps) {
  const [tall, setTall] = createSignal(false)
  let from: number | undefined
  return (
    <aside
      class={styles.card}
      data-ui
      data-tall={tall()}
      data-roomy={props.roomy}
      aria-label={props.title}
    >
      <div
        class={styles.grip}
        aria-hidden="true"
        onPointerDown={(event) => {
          from = event.clientY
          event.currentTarget.setPointerCapture(event.pointerId)
        }}
        onPointerUp={(event) => {
          const moved = event.clientY - (from ?? event.clientY)
          from = undefined
          if (Math.abs(moved) < 8) setTall(!tall())
          else if (moved < 0) setTall(true)
          else if (tall()) setTall(false)
          else props.onClose()
        }}
      />
      <header>
        <Show when={props.symbol}>
          <span class={styles.symbol} aria-hidden="true">
            {props.symbol}
          </span>
        </Show>
        <div>
          <p class={styles.kicker}>{props.kicker}</p>
          <h2>{props.title}</h2>
        </div>
        <button
          type="button"
          aria-label={t('card.close')}
          onClick={() => props.onClose()}
        >
          <CloseIcon />
        </button>
      </header>
      {/* 길면 스크롤하는 영역이라 키보드로도 닿게 함 */}
      <div
        class={styles.body}
        role="region"
        aria-label={props.title}
        tabIndex={0}
      >
        {props.children}
      </div>
    </aside>
  )
}

/** 빛이 오는 데 걸린 시간 = 광년 수 그대로 */
const lightTime = (parsec: number) => {
  const years = parsec / LY
  const ko = locale() === 'ko'
  if (years < 1000)
    return ko ? `${Math.round(years)}년` : `${Math.round(years)} years`
  if (ko && years < 1e4)
    return `${Number(years.toPrecision(3)).toLocaleString('ko-KR')}년`
  if (ko)
    return years < 1e8
      ? `${Number((years / 1e4).toPrecision(3))}만 년`
      : `${Number((years / 1e8).toPrecision(3)).toLocaleString('ko-KR')}억 년`
  return years < 1e6
    ? `${Number((years / 1e3).toPrecision(3))} thousand years`
    : years < 1e9
      ? `${Number((years / 1e6).toPrecision(3))} million years`
      : `${Number((years / 1e9).toPrecision(3))} billion years`
}

interface CardProps {
  thing: Thing
  earth?: Thing
  /** 거대 구조 안에서 가 볼 은하 */
  inside: Thing[]
  onClose: () => void
  onPick: (thing: Thing) => void
  onNext: () => void
  onAll: () => void
  /** 지구의 날씨 지구본으로 */
  onWeather: () => void
}

/** 지어낸 행성에서 내려갈 수 있는 시뮬레이터의 패널 */
const DIVES: [MessageKey, string][] = [
  ['made.impact', 'impact'],
  ['made.storm', 'storm'],
  ['made.blast', 'blast'],
  ['made.hole', 'hole'],
  ['made.meteor', 'meteor'],
  ['made.sun', 'sun'],
  ['made.build', 'build'],
  ['made.mythic', 'mythic'],
  ['made.war', 'war'],
]

export function Card(props: CardProps) {
  const thing = () => props.thing
  const kicker = () => {
    const type = thing().type
    const kind = pick(KIND_NAMES[thing().kind])
    if (thing().kind === 'craft')
      return `${kind} · ${pick(agencyName(thing().craft?.agency ?? ''))}`
    const planet = planetById(thing().id)
    if (thing().kind === 'planet' && planet)
      return pick(PLANET_NAMES[planetClass(planet)])
    if (thing().kind === 'nebula' && type)
      return `${kind} · ${pick(TYPE_NAMES[type])}`
    return type ? pick(TYPE_NAMES[type]) : kind
  }
  const far = () => distanceOf(thing())
  const about = () => thing().about
  /** 적색이동으로 잰 것만 그렇게 적음 (성운·가까운 은하는 따로 잰 거리) */
  const note = () =>
    thing().kind === 'structure'
      ? t('card.structureNote')
      : thing().z ||
          (thing().kind === 'galaxy' &&
            !thing().famous &&
            thing().type !== 'dwarf')
        ? t('card.galaxyNote')
        : undefined
  return (
    <Shell kicker={kicker()} title={pick(thing().name)} onClose={props.onClose}>
      <Show
        when={
          !['planet', 'craft', 'made', 'sun'].includes(thing().kind) &&
          far() > 0
        }
      >
        <section>
          <p class={styles.distance}>
            {t('card.fromSun', { d: formatDistance(far(), locale()) })}
          </p>
          <p class={styles.small}>{t('card.light', { t: lightTime(far()) })}</p>
        </section>
      </Show>
      <Switch>
        <Match when={thing().craft}>
          {(info) => (
            <CraftBody
              craft={thing()}
              info={info()}
              earth={props.earth}
              onNext={props.onNext}
              onAll={props.onAll}
            />
          )}
        </Match>
        <Match when={thing().kind === 'planet'}>
          <PlanetBody planet={thing()} onWeather={props.onWeather} />
        </Match>
        <Match when={thing().kind === 'star' || thing().kind === 'sun'}>
          <Show when={about()}>{(text) => <p>{pick(text())}</p>}</Show>
          <StarBody star={thing()} />
        </Match>
        <Match when={thing().kind === 'made'}>
          <p>{t('made.about')}</p>
          <p>{t('made.try')}</p>
          <nav class={styles.dives}>
            <For each={DIVES}>
              {([key, panel]) => <a href={`${BASE}?open=${panel}`}>{t(key)}</a>}
            </For>
          </nav>
        </Match>
        <Match when={true}>
          <Show when={thing().kind === 'nebula'}>
            <div class={styles.actions}>
              <button type="button" onClick={() => props.onNext()}>
                {t('card.nextNebula')}
              </button>
            </div>
          </Show>
          <section>
            <Show when={about()}>{(text) => <p>{pick(text())}</p>}</Show>
            <Show when={thing().host}>
              {(host) => <p>{t('card.host', { p: pick(host()) })}</p>}
            </Show>
            <Show
              when={
                ['nebula', 'galaxy', 'model'].includes(thing().kind) &&
                thing().r > 0
              }
            >
              <p class={styles.soft}>
                {t('card.across', {
                  d: formatDistance(thing().r * 2, locale()),
                })}
              </p>
            </Show>
            <Show when={thing().file}>
              <p class={styles.soft}>{t('card.pictureNote')}</p>
            </Show>
            <Show when={thing().src}>
              {(src) => (
                <a href={src()} target="_blank" rel="noopener noreferrer">
                  {t('card.original')}
                </a>
              )}
            </Show>
          </section>
          <Show when={thing().kind === 'structure' || thing().z !== undefined}>
            <dl>
              <Show when={thing().kind === 'structure'}>
                <Show when={thing().count}>
                  {(count) => (
                    <Row label={t('card.galaxies')} value={pick(count())} />
                  )}
                </Show>
                <Row
                  label={t('card.size')}
                  value={formatDistance(thing().r * 2, locale())}
                />
                <Row
                  label={t('card.onSky')}
                  value={t('card.degrees', {
                    n: Math.min(
                      360,
                      Math.round(
                        (2 * Math.atan(thing().r / far()) * 180) / Math.PI,
                      ),
                    ),
                  })}
                />
              </Show>
              <Show when={thing().z}>
                {(z) => <Row label={t('card.redshift')} value={`z = ${z()}`} />}
              </Show>
            </dl>
          </Show>
          <Show when={props.inside.length > 0}>
            <section>
              <p class={styles.kicker}>{t('card.visit')}</p>
              <ul class={styles.visits}>
                <For each={props.inside}>
                  {(galaxy) => (
                    <li>
                      <button
                        type="button"
                        onClick={() => props.onPick(galaxy)}
                      >
                        {pick(galaxy.name)}
                      </button>
                    </li>
                  )}
                </For>
              </ul>
            </section>
          </Show>
          <Show when={thing().credit || thing().kind !== 'nebula'}>
            <Sources
              lines={
                thing().credit
                  ? [
                      t('card.picture', { c: thing().credit ?? '' }),
                      'NED · SIMBAD · HEASARC',
                    ]
                  : thing().type === 'dwarf'
                    ? ['Local Volume Database v1.1.3 (A. Pace, 2025)']
                    : [
                        '2MASS Redshift Survey · SDSS DR18 · Harris (2010) · NED',
                      ]
              }
              note={note()}
            />
          </Show>
        </Match>
      </Switch>
    </Shell>
  )
}

/** 황도 별자리 창 */
export function SignCard(props: {
  index: number
  onClose: () => void
  onPick: (index: number) => void
  onEarth: () => void
  onAround: () => void
}) {
  const sign = () => SIGNS[props.index]
  return (
    <Shell
      kicker={t('sign.kicker')}
      title={pick(sign().name)}
      symbol={sign().symbol}
      onClose={props.onClose}
    >
      <p>{pick(sign().about)}</p>
      <section>
        <p class={styles.kicker}>{t('sign.when')}</p>
        <dl class={styles.dates}>
          <Row label={t('sign.real')} value={pick(sign().real)} />
          <Row label={t('sign.horoscope')} value={pick(sign().horoscope)} />
        </dl>
        <p class={styles.soft}>{t('sign.why')}</p>
      </section>
      <section>
        <p class={styles.kicker}>{t('sign.onlyHere')}</p>
        <p>{t('sign.onlyNote')}</p>
        <div class={styles.actions}>
          <button type="button" onClick={() => props.onAround()}>
            {t('sign.around')}
          </button>
          <button type="button" onClick={() => props.onEarth()}>
            {t('sign.fromEarth')}
          </button>
        </div>
      </section>
      <section>
        <p class={styles.kicker}>{t('sign.all')}</p>
        <div class={styles.signs}>
          <For each={SIGNS}>
            {(other, i) => (
              <button
                type="button"
                aria-label={pick(other.name)}
                aria-pressed={i() === props.index}
                onClick={() => props.onPick(i())}
              >
                {other.symbol}
              </button>
            )}
          </For>
        </div>
      </section>
      <Sources lines={[t('sign.source')]} />
    </Shell>
  )
}

const GROUPS = [
  'out',
  'sun',
  'eyes',
  'inner',
  'moon',
  'mars',
  'rocks',
  'giants',
] as const

/** 우주선 100대의 목록 */
export function CraftList(props: {
  list: Thing[]
  now?: Thing
  onPick: (thing: Thing) => void
  onClose: () => void
}) {
  return (
    <Shell
      kicker={t('craft.note')}
      title={t('craft.total', { n: props.list.length })}
      onClose={props.onClose}
    >
      <For each={GROUPS}>
        {(group) => (
          <section>
            <h3 class={styles.group}>{t(`craft.${group}`)}</h3>
            <ul class={styles.craft}>
              <For
                each={props.list.filter(
                  (thing) => thing.craft?.group === group,
                )}
              >
                {(thing) => (
                  <li>
                    <button
                      type="button"
                      aria-current={thing === props.now ? 'true' : undefined}
                      onClick={() => props.onPick(thing)}
                    >
                      <span>{pick(thing.name)}</span>
                      <small>
                        {pick(agencyName(thing.craft?.agency ?? ''))}
                      </small>
                    </button>
                  </li>
                )}
              </For>
            </ul>
          </section>
        )}
      </For>
    </Shell>
  )
}
