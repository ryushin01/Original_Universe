/**
 * 목적지 띠: 지금 규모의 주요 대상(행성, 별, 은하 등)을 한 줄로 늘어놓고 하나를 고릅니다.
 * Space Advisor의 'SELECT A DESTINATION'을 본뜬 것으로, 3D를 눌러 고르는 것과 같은 일을 키보드로 할 수 있게 합니다.
 */
import { For, Show, createUniqueId } from 'solid-js'
import { cn } from '@/shared/lib'
import { scale, selection, viewActions } from '../../model/view'
import { destinationsOf } from '../../model/objects'
import { isRemoved } from '../../model/world/selectors'
import { world } from '../../model/world/store'
import { isBodyId } from '../../model/solar/bodies'
import { otherLocale, pick, pickOther, t } from '../i18n'
import type { MessageKey } from '../i18n'
import styles from './DestinationStrip.module.css'

/** 지금 규모의 주요 대상을 고르는 라디오 묶음 */
export function DestinationStrip() {
  const name = createUniqueId()
  // 사라진 천체인지 (삼켜지거나 튕겨 나감). 태양계의 천체에만 해당합니다
  const gone = (id: string) =>
    scale() === 'solar' && isBodyId(id) && isRemoved(world(), id)
  return (
    // 묶음 설명(아래 hint)을 aria-describedby로 이어 화면 낭독기가 함께 읽게 합니다
    <fieldset class={styles.strip} aria-describedby={`${name}-hint`}>
      {/* 묶음 이름은 지금 규모 이름 */}
      <legend class={styles.legend}>
        {t(`scale.${scale()}` as MessageKey)}
      </legend>
      <p id={`${name}-hint`} class={styles.hint}>
        {t(`scale.${scale()}Hint` as MessageKey)}
      </p>
      <div class={styles.items}>
        {/* 규모가 바뀌면 목록이 통째로 바뀝니다 */}
        <For each={destinationsOf(scale())}>
          {(item) => (
            <label
              class={cn(
                styles.item,
                // 고른 대상과 사라진 대상에 각각 클래스를 더함
                selection()[scale()] === item.id && styles.on,
                gone(item.id) && styles.gone,
              )}
            >
              <input
                type="radio"
                name={name}
                value={item.id}
                checked={selection()[scale()] === item.id}
                // 고르면 카메라도 그 대상으로 다가갑니다
                onChange={() => viewActions.select(item.id)}
                class="sr-only"
              />
              <span class={styles.names}>
                {pick(item.name)}
                {/* 보조 기술이 두 이름을 띄어 읽도록 공백을 둡니다 (격자 안의 공백은 화면에 그려지지 않음) */}{' '}
                <Show when={pickOther(item.name)}>
                  {/* 다른 언어 이름. lang으로 언어를 알려 발음이 맞게 합니다 */}
                  <span class={styles.alt} lang={otherLocale()}>
                    {pickOther(item.name)}
                  </span>
                </Show>
              </span>
              {/* 사라졌다는 것을 색뿐 아니라 숨김 글자로도 알림 */}
              <Show when={gone(item.id)}>
                <span class="sr-only"> ({t('status.gone')})</span>
              </Show>
            </label>
          )}
        </For>
      </div>
    </fieldset>
  )
}
