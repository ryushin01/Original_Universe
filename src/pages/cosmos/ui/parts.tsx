/** 정보 창의 본문들이 함께 쓰는 작은 부품: 이름과 값 한 줄, 출처, 받는 중·실패 안내 */
import {
  For,
  Match,
  Show,
  Switch,
  createEffect,
  createSignal,
  on,
} from 'solid-js'
import type { Accessor, JSX } from 'solid-js'
import { locale } from '@/shared/i18n'
import { t } from './i18n'
import type { MessageKey } from './i18n'
import styles from './Card.module.css'

export const Row = (props: { label: string; value: string }) => (
  <div class={styles.row}>
    <dt>{props.label}</dt>
    <dd>{props.value}</dd>
  </div>
)

export const short = (value: number) =>
  value >= 1000
    ? Math.round(value).toLocaleString('en-US')
    : Number(value.toPrecision(value >= 10 ? 3 : 2)).toString()

/** YYYY-MM-DD나 YYYY-MM을 읽는 날짜로 */
export const readDate = (date: string) =>
  new Date(date).toLocaleDateString(locale() === 'ko' ? 'ko-KR' : 'en-GB', {
    year: 'numeric',
    month: 'long',
    ...(date.length > 7 ? { day: 'numeric' } : {}),
    timeZone: 'UTC',
  })

export function Sources(props: { lines: string[]; note?: string }) {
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

interface Load<T> {
  data: Accessor<T | undefined>
  failed: Accessor<boolean>
  again: () => void
}

/** 창을 열 때 받는 자료. 다른 천체로 넘어가면 앞의 것은 버림 */
export function createLoad<T>(
  key: Accessor<string>,
  get: (key: string) => Promise<T>,
): Load<T> {
  const [data, setData] = createSignal<T>()
  const [failed, setFailed] = createSignal(false)
  let turn = 0
  const load = (wanted: string) => {
    const mine = ++turn
    setData(undefined)
    setFailed(false)
    get(wanted).then(
      (value) => mine === turn && setData(() => value),
      () => mine === turn && setFailed(true),
    )
  }
  createEffect(on(key, load))
  return { data, failed, again: () => load(key()) }
}

/** 받는 동안과 받지 못했을 때의 안내. 다 받으면 내용을 보임 */
export function Loaded<T>(props: {
  from: Load<T>
  loading: MessageKey
  failed: MessageKey
  children: (value: NonNullable<T>) => JSX.Element
}) {
  return (
    <Switch fallback={<p class={styles.soft}>{t(props.loading)}</p>}>
      <Match when={props.from.failed()}>
        <p class={styles.soft} role="status">
          {t(props.failed)}
        </p>
        <div class={styles.actions}>
          <button type="button" onClick={() => props.from.again()}>
            {t('page.retry')}
          </button>
        </div>
      </Match>
      <Match when={props.from.data()} keyed>
        {(value) => props.children(value)}
      </Match>
    </Switch>
  )
}
