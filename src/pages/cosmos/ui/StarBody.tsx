/** 별의 정보 창: 목록의 값, 잰 값이나 어림한 값, 별의 날씨, 거느린 행성 */
import { For, Show } from 'solid-js'
import { locale } from '@/shared/i18n'
import { loadSystem } from '../model/data'
import { activityOf, factsOf } from '../model/stars'
import type { Thing } from '../model/things'
import { WORLD_KINDS, foundBy, readWorlds } from '../model/worlds'
import type { World } from '../model/worlds'
import { pick, t } from './i18n'
import { Loaded, Row, Sources, createLoad, short } from './parts'
import styles from './Card.module.css'

const days = (value: number) =>
  value < 2
    ? t('card.hours', { n: short(value * 24) })
    : value > 1000
      ? t('card.years', { n: short(value / 365.25) })
      : t('card.days', { n: short(value) })

function WorldItem(props: { world: World }) {
  const world = () => props.world
  return (
    <li>
      <h4>{world().name}</h4>
      <p class={styles.tags}>
        <span>{pick(WORLD_KINDS[world().kind])}</span>
        <Show when={world().habitable}>
          <span data-good>{t('worlds.zone')}</span>
        </Show>
      </p>
      <dl>
        <Show when={world().celsius !== undefined}>
          <Row
            label={t('worlds.temperature')}
            value={`${world().celsius?.toLocaleString('en-US')} °C`}
          />
        </Show>
        <Show when={world().radius}>
          {(n) => (
            <Row
              label={t('worlds.size')}
              value={t('worlds.timesEarth', { n: short(n()) })}
            />
          )}
        </Show>
        <Show when={world().mass}>
          {(n) => (
            <Row
              label={t('worlds.mass')}
              value={t('worlds.timesEarth', { n: short(n()) })}
            />
          )}
        </Show>
        <Show when={world().au}>
          {(n) => <Row label={t('worlds.orbit')} value={`${short(n())} AU`} />}
        </Show>
        <Show when={world().days}>
          {(n) => <Row label={t('worlds.year')} value={days(n())} />}
        </Show>
      </dl>
      <p>{pick(world().weather)}</p>
      <p class={styles.small}>
        {t('worlds.found', {
          y: world().year,
          m: pick(foundBy(world().method)),
        })}
      </p>
    </li>
  )
}

export function StarBody(props: { star: Thing }) {
  const system = createLoad(
    () => (props.star.planets ? props.star.id : ''),
    async (id) => (id ? loadSystem(id) : undefined),
  )
  const facts = () => factsOf(props.star, system.data()?.star)
  const brightness = (mag: number) =>
    t(
      mag <= 6
        ? 'card.nakedEye'
        : mag <= 9.5
          ? 'card.binoculars'
          : 'card.telescope',
      { m: mag.toFixed(2) },
    )
  const mood = () =>
    props.star.kind === 'sun'
      ? t('card.likeNow')
      : facts().earthHere > 100
        ? t('card.boils')
        : facts().earthHere < -25
          ? t('card.freezes')
          : ''
  return (
    <>
      <Show when={props.star.kind !== 'sun'}>
        <section>
          <p class={styles.kicker}>{t('card.catalogue')}</p>
          <dl>
            <Show when={props.star.spectrum}>
              {(spectrum) => (
                <Row label={t('card.spectrum')} value={spectrum()} />
              )}
            </Show>
            <Show when={props.star.mag}>
              {(mag) => (
                <Row label={t('card.brightness')} value={brightness(mag())} />
              )}
            </Show>
            <Show when={props.star.hip}>
              {(hip) => (
                <Row label={t('card.hipparcos')} value={`HIP ${hip()}`} />
              )}
            </Show>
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
      </Show>
      <section>
        <p class={styles.kicker}>
          {t(facts().measured ? 'card.measured' : 'card.modelled')}
        </p>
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
                value={
                  life() > 100
                    ? t('card.longLife')
                    : t('card.lifeValue', {
                        n: short(life() * (locale() === 'ko' ? 10 : 1)),
                      })
                }
              />
            )}
          </Show>
          <Row
            label={t('card.habitable')}
            value={`${facts().habitable.map(short).join('–')} AU`}
          />
        </dl>
        <Show when={facts().giant}>
          <p class={styles.small}>{t('card.giantZone')}</p>
        </Show>
      </section>
      <section>
        <p class={styles.kicker}>{t('card.weather')}</p>
        <p class={styles.soft}>{pick(activityOf(facts()))}</p>
        <p class={styles.soft}>
          {t('card.earthHere', {
            t: Math.round(facts().earthHere).toLocaleString('en-US'),
          })}{' '}
          {mood()}
        </p>
      </section>
      <Show when={props.star.planets}>
        <section>
          <h3>{t('worlds.title')}</h3>
          <Loaded from={system} loading="worlds.loading" failed="worlds.failed">
            {(found) => (
              <>
                <ol class={styles.worlds}>
                  <For
                    each={readWorlds(
                      found,
                      facts().luminosity,
                      facts().habitable,
                    )}
                  >
                    {(world) => <WorldItem world={world} />}
                  </For>
                </ol>
                <p class={styles.small}>{t('worlds.note')}</p>
              </>
            )}
          </Loaded>
        </section>
      </Show>
      <Sources
        lines={[
          'HYG Database v4.1 (Hipparcos, Yale BSC, Gliese), CC BY-SA 4.0',
          'NASA Exoplanet Archive (pscomppars)',
          'Ballesteros (2012), Flower (1996)·Torres (2010), Kopparapu (2014), Chen·Kipping (2017)',
        ]}
        note={t(facts().measured ? 'card.measuredNote' : 'card.starNote')}
      />
    </>
  )
}
