/** "내 도시에서": 영상의 출발지를 고르는 창 */
import { For, onMount } from 'solid-js'
import { CITIES } from '../../model/film'
import type { City } from '../../model/film'
import { pick, t } from '../i18n'
import { CloseIcon } from '../icons'
import styles from './Film.module.css'

export function CityPicker(props: {
  onPick: (city: City) => void
  onClose: () => void
}) {
  let dialog: HTMLDialogElement | undefined
  onMount(() => dialog?.showModal())
  return (
    <dialog
      ref={dialog}
      class={styles.cities}
      aria-labelledby="cosmos-cities"
      onClose={() => props.onClose()}
      data-ui
    >
      <button
        type="button"
        class={styles.close}
        aria-label={t('card.close')}
        onClick={() => dialog?.close()}
      >
        <CloseIcon />
      </button>
      <h2 id="cosmos-cities">{t('city.title')}</h2>
      <p>{t('city.lead')}</p>
      <ul>
        <For each={CITIES}>
          {(city) => (
            <li>
              <button
                type="button"
                onClick={() => {
                  dialog?.close()
                  props.onPick(city)
                }}
              >
                <img
                  src={`${import.meta.env.BASE_URL}cosmos/cities/${city.id}-1.webp`}
                  alt=""
                  loading="lazy"
                  width="120"
                  height="76"
                />
                <b>{pick(city.name)}</b>
              </button>
            </li>
          )}
        </For>
      </ul>
    </dialog>
  )
}
