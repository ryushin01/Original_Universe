/**
 * 사건 기록: 일어난 일을 최근 것부터 보여 줍니다.
 */
import { For, Show } from 'solid-js'
import { locale } from '@/shared/i18n'
import { Button } from '@/shared/ui'
import { viewActions } from '../../model/view'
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
                  {/* 사건 다시 보기: 대상이 분명한 사건에만 단추를 두고, 누르면 그 규모로 가서 대상을 따라갑니다 */}
                  <Show when={event.focus}>
                    {(focus) => (
                      <Button
                        size="sm"
                        variant="ghost"
                        class={styles.eventView}
                        // 단추 글자는 '보기'로 짧게 두고, 어떤 사건인지는 사건 문장을 설명으로 이어 읽게 합니다
                        aria-describedby={`event-${event.id}`}
                        onClick={() =>
                          viewActions.selectIn(focus().scale, focus().id)
                        }
                      >
                        {t('log.view')}
                      </Button>
                    )}
                  </Show>
                </span>
                <span id={`event-${event.id}`}>{pick(event.text)}</span>
              </li>
            )}
          </For>
        </ol>
      </Show>
    </section>
  )
}
