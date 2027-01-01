/** 행성·왜행성·위성의 정보 창: 크기와 길, 기온과 중력, 펼쳐 보는 날씨 */
import { For, Show } from 'solid-js'
import { PLANET_FACTS } from '../model/planet-facts'
import { planetById } from '../model/planets'
import type { Thing } from '../model/things'
import { pick, t } from './i18n'
import { Row, Sources, short } from './parts'
import styles from './Card.module.css'

const EARTH_GRAVITY = 9.81
/** 땅이 없는 행성은 하루와 자전이 거의 같아(차이는 1초 안팎) 하루만 보임 */
const GIANTS = ['jupiter', 'saturn', 'uranus', 'neptune']
const degrees = (value: number) => `${value.toLocaleString('en-US')} °C`

export function PlanetBody(props: { planet: Thing; onWeather: () => void }) {
  const planet = () => planetById(props.planet.id)
  const facts = () => PLANET_FACTS[props.planet.id]
  const host = () => planetById(planet()?.around?.host ?? '')
  const year = () => {
    const now = planet()
    const days = Math.abs(
      now?.around?.days ?? (now?.orbit ? now.orbit[0] ** 1.5 * 365.25 : 0),
    )
    return days > 1000
      ? t('card.years', { n: short(days / 365.25) })
      : t('card.days', { n: short(days) })
  }
  const spin = () => {
    const days = Math.abs(planet()?.pole?.[2] ?? 0)
    if (!days || GIANTS.includes(props.planet.id)) return
    return days < 2
      ? t('card.hours', { n: short(days * 24) })
      : t('card.days', { n: short(days) })
  }
  return (
    <>
      <p>{props.planet.about && pick(props.planet.about)}</p>
      <dl>
        <Show when={planet()?.orbit}>
          {(orbit) => (
            <Row
              label={t('card.average')}
              value={`${orbit()[0].toPrecision(3)} AU`}
            />
          )}
        </Show>
        <Show when={host()}>
          {(center) => (
            <Row
              label={t('card.fromHost', { p: pick(center().name) })}
              value={`${(planet()?.around?.km ?? 0).toLocaleString('en-US')} km`}
            />
          )}
        </Show>
        <Row
          label={t('card.width')}
          value={`${Math.round((planet()?.radiusKm ?? 0) * 2).toLocaleString('en-US')} km`}
        />
        <Row
          label={t('card.gravity')}
          value={
            props.planet.id === 'earth'
              ? `${EARTH_GRAVITY} m/s²`
              : t('card.gravityValue', {
                  g: facts().gravity,
                  n: short(facts().gravity / EARTH_GRAVITY),
                })
          }
        />
        <Row label={t('card.day')} value={pick(facts().day)} />
        <Show when={spin()}>
          {(value) => <Row label={t('card.spin')} value={value()} />}
        </Show>
        <Row label={t('card.year')} value={year()} />
      </dl>
      <section>
        <p class={styles.lead}>{degrees(facts().mean)}</p>
        <p class={styles.soft}>
          {t('card.mean')} · {pick(facts().where)}
        </p>
        <dl>
          <Show when={facts().low !== undefined}>
            <Row label={t('card.coldest')} value={degrees(facts().low ?? 0)} />
          </Show>
          <Show when={facts().high !== undefined}>
            <Row label={t('card.hottest')} value={degrees(facts().high ?? 0)} />
          </Show>
        </dl>
      </section>
      <details class={styles.weather}>
        <summary>
          {t('card.planetWeather', { p: pick(props.planet.name) })}
        </summary>
        <dl class={styles.long}>
          <Row label={t('card.wind')} value={pick(facts().wind)} />
          <Row label={t('card.pressure')} value={pick(facts().pressure)} />
          <Row label={t('card.air')} value={pick(facts().air)} />
        </dl>
        <h3>{t('card.happens')}</h3>
        <ul>
          <For each={facts().happens}>{(line) => <li>{pick(line)}</li>}</For>
        </ul>
      </details>
      <Show when={props.planet.id === 'earth'}>
        <div class={styles.actions}>
          <button type="button" onClick={() => props.onWeather()}>
            {t('card.earthGlobe')}
          </button>
        </div>
      </Show>
      <section>
        <p class={styles.kicker}>{t('card.missions')}</p>
        <p>{pick(facts().missions)}</p>
      </section>
      <p class={styles.soft}>{t('card.planetNote')}</p>
      <Sources
        lines={[
          'NASA Planetary Fact Sheets (NSSDC) · NASA Science',
          'NASA/JPL · USGS · Solar System Scope (CC BY 4.0)',
          'E. M. Standish, JPL: Approximate Positions of the Planets',
        ]}
      />
    </>
  )
}
