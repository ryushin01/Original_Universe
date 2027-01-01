/** 찾기 칸: 이름을 적으면 여덟 곳까지 보여 주고, 고르면 광속으로 이동 */
import { For, createMemo, createSignal } from 'solid-js'
import { locale } from '@/shared/i18n'
import { KIND_NAMES, distanceOf } from '../model/things'
import type { Thing } from '../model/things'
import { formatDistance } from '../model/units'
import { pick, t } from './i18n'
import styles from './SearchBox.module.css'

export function SearchBox(props: {
  find: (query: string) => Thing[]
  onPick: (thing: Thing) => void
  disabled: boolean
}) {
  const [query, setQuery] = createSignal('')
  const [active, setActive] = createSignal(0)
  const results = createMemo(() => props.find(query()))
  const choose = (thing: Thing | undefined) => {
    if (!thing) return
    setQuery('')
    props.onPick(thing)
  }
  const onKeyDown = (event: KeyboardEvent) => {
    const n = results().length
    if (event.key === 'ArrowDown' && n) setActive((active() + 1) % n)
    else if (event.key === 'ArrowUp' && n) setActive((active() + n - 1) % n)
    else if (event.key === 'Enter') choose(results()[active()])
    else if (event.key === 'Escape' && query()) setQuery('')
    else return
    event.preventDefault()
    event.stopPropagation()
  }
  return (
    <div class={styles.search}>
      <input
        type="text"
        role="combobox"
        autocomplete="off"
        spellcheck={false}
        enterkeyhint="go"
        value={query()}
        placeholder={t('search.placeholder')}
        aria-label={t('search.label')}
        aria-expanded={results().length > 0}
        aria-controls="cosmos-results"
        aria-activedescendant={
          results().length ? `cosmos-result-${active()}` : undefined
        }
        disabled={props.disabled}
        onInput={(event) => {
          setQuery(event.currentTarget.value)
          setActive(0)
        }}
        onKeyDown={onKeyDown}
      />
      <ul
        id="cosmos-results"
        role="listbox"
        aria-label={t('search.results')}
        hidden={results().length === 0}
      >
        <For each={results()}>
          {(thing, i) => (
            // 초점은 입력칸에 두고 고른 줄만 알려 주는 APG 콤보 상자라, 키보드 조작은 입력칸이 받음
            <li
              id={`cosmos-result-${i()}`}
              role="option"
              aria-selected={i() === active()}
              tabIndex={-1}
              onPointerEnter={() => setActive(i())}
              onPointerDown={(event) => event.preventDefault()}
              onClick={() => choose(thing)}
              onKeyDown={onKeyDown}
            >
              {pick(thing.name)}{' '}
              <small>
                · {pick(KIND_NAMES[thing.kind])} ·{' '}
                {formatDistance(distanceOf(thing), locale())}
              </small>
            </li>
          )}
        </For>
      </ul>
      <p
        role="status"
        class={results().length || !query().trim() ? 'sr-only' : styles.none}
      >
        {query().trim() &&
          (results().length
            ? t('search.count', { n: results().length })
            : t('search.none', { q: query().trim() }))}
      </p>
    </div>
  )
}
