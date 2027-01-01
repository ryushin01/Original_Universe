/** 고른 천체·우주선·별자리의 정보 창. 넓은 화면은 오른쪽, 휴대폰은 아래에서 올라오는 창 */
import { For, Match, Show, Switch, createSignal } from 'solid-js'
import type { JSX } from 'solid-js'
import { length, distance as gapOf } from '@/shared/lib'
import { locale } from '@/shared/i18n'
import { planetById } from '../model/planets'
import { SIGNS } from '../model/signs'
import { starFacts } from '../model/stars'
import { KIND_NAMES, TYPE_NAMES, distanceOf } from '../model/things'
import type { Thing } from '../model/things'
import { AU, KM, LY, formatDistance } from '../model/units'
import { pick, t } from './i18n'
import type { MessageKey } from './i18n'
import { CloseIcon } from './icons'
import { Journey } from './Journey'
import styles from './Card.module.css'

interface ShellProps {
  kicker: string
  title: string
  symbol?: string
  onClose: () => void
  children: JSX.Element
}

/** 창의 틀. 휴대폰에서는 손잡이를 눌러 반·전체 높이를 바꿈 */
function Shell(props: ShellProps) {
  const [tall, setTall] = createSignal(false)
  let from: number | undefined
  return (
    <aside
      class={styles.card}
      data-ui
      data-tall={tall()}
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

const Row = (props: { label: string; value: string }) => (
  <div class={styles.row}>
    <dt>{props.label}</dt>
    <dd>{props.value}</dd>
  </div>
)

const short = (value: number) =>
  value >= 1000
    ? Math.round(value).toLocaleString('en-US')
    : Number(value.toPrecision(value >= 10 ? 3 : 2)).toString()

/** 빛이 오는 데 걸린 시간 = 광년 수 그대로 */
const lightTime = (parsec: number) => {
  const years = parsec / LY
  const ko = locale() === 'ko'
  if (years < 1000)
    return ko ? `${Math.round(years)}년` : `${Math.round(years)} years`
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

function Sources(props: { lines: string[]; note?: string }) {
  return (
    <section class={styles.sources}>
      <p class={styles.kicker}>{t('card.sources')}</p>
      <ul>
        <For each={props.lines}>{(line) => <li>{line}</li>}</For>
      </ul>
      <Show when={props.note}>
        <p>{props.note}</p>
      </Show>
    </section>
  )
}

function StarBody(props: { star: Thing }) {
  const facts = () =>
    starFacts(props.star.M ?? 4.8, props.star.ci ?? 0.65, props.star.spectrum)
  const mag = () => props.star.mag ?? 9
  const brightness = () =>
    t(
      mag() <= 6
        ? 'card.nakedEye'
        : mag() <= 9.5
          ? 'card.binoculars'
          : 'card.telescope',
      { m: mag().toFixed(2) },
    )
  return (
    <>
      <section>
        <p class={styles.kicker}>{t('card.catalogue')}</p>
        <dl>
          <Show when={props.star.spectrum}>
            {(spectrum) => (
              <Row label={t('card.spectrum')} value={spectrum()} />
            )}
          </Show>
          <Row label={t('card.brightness')} value={brightness()} />
          <Show when={props.star.planets}>
            {(n) => (
              <Row
                label={t('card.planets')}
                value={t('card.planetCount', { n: n() })}
              />
            )}
          </Show>
        </dl>
      </section>
      <section>
        <p class={styles.kicker}>{t('card.modelled')}</p>
        <dl>
          <Row
            label={t('card.temperature')}
            value={`${Math.round(facts().temperature).toLocaleString('en-US')} K`}
          />
          <Row
            label={t('card.luminosity')}
            value={t('card.timesSun', { n: short(facts().luminosity) })}
          />
          <Row
            label={t('card.radius')}
            value={t('card.timesSun', { n: short(facts().radius) })}
          />
          <Show when={facts().mass}>
            {(mass) => (
              <Row
                label={t('card.mass')}
                value={t('card.timesSun', { n: short(mass()) })}
              />
            )}
          </Show>
          <Show when={facts().life}>
            {(life) => (
              <Row
                label={t('card.life')}
                value={t('card.lifeValue', {
                  n: short(life() * (locale() === 'ko' ? 10 : 1)),
                })}
              />
            )}
          </Show>
          <Row
            label={t('card.habitable')}
            value={`${facts().habitable.map(short).join('–')} AU`}
          />
        </dl>
      </section>
      <section>
        <p class={styles.kicker}>{t('card.weather')}</p>
        <p class={styles.soft}>
          {t('card.earthHere', {
            t: Math.round(facts().earthHere).toLocaleString('en-US'),
          })}
        </p>
      </section>
      <Sources
        lines={[
          'HYG Database v4.1 (Hipparcos, Yale BSC, Gliese), CC BY-SA 4.0',
          'NASA Exoplanet Archive',
          'Ballesteros (2012), Flower (1996)·Torres (2010), Kopparapu (2014)',
        ]}
        note={t('card.starNote')}
      />
    </>
  )
}

function PlanetBody(props: { planet: Thing }) {
  const facts = () => planetById(props.planet.id)
  const host = () => planetById(facts()?.around?.host ?? '')
  const days = () => {
    const planet = facts()
    return (
      planet?.around?.days ??
      (planet?.orbit ? planet.orbit[0] ** 1.5 * 365.25 : 0)
    )
  }
  const long = (value: number) =>
    value > 1000
      ? t('card.years', { n: short(value / 365.25) })
      : t('card.days', { n: short(value) })
  return (
    <>
      <p>{props.planet.about && pick(props.planet.about)}</p>
      <dl>
        <Show when={facts()?.orbit}>
          {(orbit) => (
            <Row
              label={t('card.average')}
              value={`${orbit()[0].toPrecision(3)} AU`}
            />
          )}
        </Show>
        <Show when={host()}>
          {(planet) => (
            <Row
              label={t('card.fromHost', { p: pick(planet().name) })}
              value={`${(facts()?.around?.km ?? 0).toLocaleString('en-US')} km`}
            />
          )}
        </Show>
        <Row
          label={t('card.width')}
          value={`${Math.round((facts()?.radiusKm ?? 0) * 2).toLocaleString('en-US')} km`}
        />
        <Show when={facts()?.pole}>
          {(pole) => {
            const spin = () => Math.abs(pole()[2])
            return (
              <Row
                label={t('card.day')}
                value={
                  spin() < 2
                    ? t('card.hours', { n: short(spin() * 24) })
                    : t('card.days', { n: short(spin()) })
                }
              />
            )
          }}
        </Show>
        <Row label={t('card.year')} value={long(days())} />
      </dl>
      <p class={styles.soft}>{t('card.planetNote')}</p>
      <Sources
        lines={[
          'NASA/JPL · USGS · Solar System Scope (CC BY 4.0)',
          'E. M. Standish, JPL: Approximate Positions of the Planets',
        ]}
      />
    </>
  )
}

function CraftBody(props: {
  craft: Thing
  earth?: Thing
  onNext: () => void
  onAll: () => void
}) {
  const info = () => props.craft.craft
  const on = () => info()?.on
  const from = () => gapOf(props.craft.at(), props.earth?.at() ?? [0, 0, 0])
  const where = () => {
    const at = on()
    const planet = at && planetById(at.body)
    if (at && planet)
      return t(at.km ? 'card.orbiting' : 'card.landed', {
        p: pick(planet.name),
      })
    return t(length(props.craft.at()) > 50 * AU ? 'card.out' : 'card.inSpace')
  }
  const signal = () => {
    const seconds = from() / KM / 299792.458
    const ko = locale() === 'ko'
    if (seconds < 60)
      return ko ? `${seconds.toFixed(1)}초` : `${seconds.toFixed(1)} seconds`
    const minutes = Math.round(seconds / 60)
    const h = Math.floor(minutes / 60)
    return ko
      ? `${h ? `${h}시간 ` : ''}${minutes % 60}분`
      : `${h ? `${h} h ` : ''}${minutes % 60} min`
  }
  return (
    <>
      <section>
        <p class={styles.lead}>{where()}</p>
        <p class={styles.soft}>
          {t('card.fromSun', {
            d: formatDistance(distanceOf(props.craft), locale()),
          })}
        </p>
      </section>
      <div class={styles.actions}>
        <button type="button" onClick={() => props.onNext()}>
          {t('card.nextCraft')}
        </button>
        <button type="button" onClick={() => props.onAll()}>
          {t('card.allCraft')}
        </button>
      </div>
      <Show when={info()?.path}>
        {(path) => <Journey name={pick(props.craft.name)} path={path()} />}
      </Show>
      <p>{props.craft.about && pick(props.craft.about)}</p>
      <dl>
        <Row
          label={t('card.fromEarth')}
          value={formatDistance(from(), locale())}
        />
        <Row label={t('card.signal')} value={signal()} />
        <Row label={t('card.launched')} value={`${info()?.year ?? ''}`} />
        <Row label={t('card.agency')} value={info()?.agency ?? ''} />
      </dl>
      <p class={styles.soft}>{t('card.craftNote')}</p>
      <Sources
        lines={[
          on() ? 'NASA · ESA · JAXA · CNSA · ISRO' : t('card.craftSource'),
        ]}
        note={
          info()?.end ? t('card.lastSeen', { d: info()?.end ?? '' }) : undefined
        }
      />
    </>
  )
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
      return `${kind} · ${thing().craft?.agency ?? ''}`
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
      : thing().z || (thing().kind === 'galaxy' && !thing().famous)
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
        <Match when={thing().kind === 'craft'}>
          <CraftBody
            craft={thing()}
            earth={props.earth}
            onNext={props.onNext}
            onAll={props.onAll}
          />
        </Match>
        <Match when={thing().kind === 'planet'}>
          <PlanetBody planet={thing()} />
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
              {([key, panel]) => (
                <a href={`${import.meta.env.BASE_URL}?open=${panel}`}>
                  {t(key)}
                </a>
              )}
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
                  : ['2MASS Redshift Survey · SDSS DR18 · Harris (2010) · NED']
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

/** 우주선 88대의 목록 */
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
                      <small>{thing.craft?.agency}</small>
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
