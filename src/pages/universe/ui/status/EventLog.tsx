/**
 * 사건 기록: 일어난 일을 최근 것부터 보여 줍니다.
 */
import { For, Show } from 'solid-js'
import { locale } from '@/shared/i18n'
import { world } from '../../model/world/store'
import { formatSimDate } from '../../model/world/text'
import { pick, t } from '../i18n'
import type { MessageKey } from '../i18n'
import styles from './status.module.css'

// 사건의 성격 → 꼬리표 문구의 키
const TAG: Record<string, MessageKey> = {
  info: 'log.info',
  warn: 'log.warn',
  danger: 'log.danger',
  good: 'log.good',
}

/** 사건 기록 (최근 것부터, 상태를 색과 글자로 함께 표시) */
export function EventLog() {
  return (
    <section aria-labelledby="log-title" class={styles.block}>
      <h3 id="log-title" class={styles.heading}>
        {t('log.title')}
      </h3>
      <Show
        when={world().events.length > 0}
        fallback={<p class={styles.small}>{t('log.empty')}</p>}
      >
        <ol class={styles.events}>
          {/* 최근 40개만 그림. 사건 객체는 한 번 만들어지면 바뀌지 않아 새 사건만 DOM에 더해집니다 */}
          <For each={world().events.slice(0, 40)}>
            {(event) => (
              <li class={`${styles.event} ${styles[`tone-${event.tone}`]}`}>
                <span class={styles.eventMeta}>
                  {/* 색만으로 구분하지 않도록 '알림·주의·경보·완료' 글자를 함께 둡니다 (색각 이상 사용자를 위해) */}
                  <span class={styles.tag}>{t(TAG[event.tone])}</span>
                  <span>{formatSimDate(event.year, locale())}</span>
                </span>
                <span>{pick(event.text)}</span>
              </li>
            )}
          </For>
        </ol>
      </Show>
    </section>
  )
}
