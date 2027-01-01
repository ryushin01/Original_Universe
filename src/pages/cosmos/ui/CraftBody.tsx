/** 우주선의 정보 창: 지금 있는 곳과 하는 일, 지나온 길, 들른 곳과 날짜 */
import { For, Show } from 'solid-js'
import { length, distance as gapOf } from '@/shared/lib'
import { locale } from '@/shared/i18n'
import { loadTrip } from '../model/data'
import { planetById } from '../model/planets'
import { agencyName, distanceOf, placeName } from '../model/things'
import type { CraftInfo, Thing } from '../model/things'
import { AU, KM, formatDistance } from '../model/units'
import { pick, t } from './i18n'
import { Journey } from './Journey'
import { Loaded, Row, Sources, createLoad, readDate } from './parts'
import styles from './Card.module.css'

const inLocale = ([ko, en]: readonly [string, string]) => pick({ ko, en })
const today = () => new Date().toISOString().slice(0, 10)

/** 들른 곳의 줄: 날짜, 이름, 지나갔는지 머물렀는지 아직인지 */
function Stops(props: { info: CraftInfo }) {
  return (
    <section>
      <h3>{t('card.stops')}</h3>
      <ol class={styles.stops}>
        <For each={props.info.stops}>
          {([id, date, stayed]) => {
            const future = date > today()
            return (
              <li data-future={future || undefined}>
                <time dateTime={date}>{readDate(date)}</time>
                <b>{pick(placeName(id) ?? { ko: id, en: id })}</b>
                <small>
                  {t(
                    future
                      ? 'card.planned'
                      : stayed
                        ? 'card.stayed'
                        : 'card.passed',
                  )}
                </small>
              </li>
            )
          }}
        </For>
      </ol>
    </section>
  )
}

export function CraftBody(props: {
  craft: Thing
  info: CraftInfo
  earth?: Thing
  onNext: () => void
  onAll: () => void
}) {
  const info = () => props.info
  const on = () => info().on
  const trip = createLoad(() => props.craft.id, loadTrip)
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
  /** 마지막으로 도착한 곳 */
  const arrival = () =>
    info()
      .stops.filter(([, date, stayed]) => stayed && date <= today())
      .at(-1)
  const signal = () => {
    const seconds = from() / KM / 299792.458
    const ko = locale() === 'ko'
    if (seconds < 0.1) return ko ? '0.1초도 안 됨' : 'under 0.1 seconds'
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
        <p class={styles.tags}>
          <span data-good={info().state === 'on' || undefined}>
            {t(`card.state.${info().state}`)}
          </span>
        </p>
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
      <p>{props.craft.about && pick(props.craft.about)}</p>
      <section>
        <p class={styles.kicker}>{t('card.nowDoing')}</p>
        <p>{inLocale(info().now)}</p>
        <Show when={info().next}>
          {(next) => (
            <>
              <p class={styles.kicker}>{t('card.nextStep')}</p>
              <p>{inLocale(next())}</p>
            </>
          )}
        </Show>
      </section>
      <Loaded
        from={trip}
        loading="card.journeyLoading"
        failed="card.journeyFailed"
      >
        {(found) => (
          <Journey
            name={pick(props.craft.name)}
            launch={info().launch}
            trip={found}
          />
        )}
      </Loaded>
      <Show when={info().stops.length > 0}>
        <Stops info={info()} />
      </Show>
      <dl>
        <Row label={t('card.launched')} value={readDate(info().launch)} />
        <Show when={arrival()}>
          {(stop) => (
            <Row label={t('card.arrived')} value={readDate(stop()[1])} />
          )}
        </Show>
        <Row
          label={t('card.fromEarth')}
          value={formatDistance(from(), locale())}
        />
        <Row label={t('card.signal')} value={signal()} />
        <Show when={info().speed}>
          {(speed) => (
            <Row
              label={t('card.speed')}
              value={t('card.speedValue', { n: speed().toFixed(1) })}
            />
          )}
        </Show>
        <Row label={t('card.agency')} value={pick(agencyName(info().agency))} />
      </dl>
      <a href={info().more} target="_blank" rel="noopener noreferrer">
        {t('card.more')}
      </a>
      <p class={styles.soft}>{t('card.craftNote')}</p>
      <Sources
        lines={[
          ...(on() ? [] : [t('card.craftSource')]),
          'NASA · ESA · JAXA · CNSA · ISRO · NSSDC',
        ]}
        note={
          info().end ? t('card.lastSeen', { d: info().end ?? '' }) : undefined
        }
      />
    </>
  )
}
