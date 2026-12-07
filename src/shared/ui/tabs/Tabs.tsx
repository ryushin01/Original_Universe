import {
  For,
  Show,
  createEffect,
  createMemo,
  createSignal,
  createUniqueId,
  onCleanup,
  onMount,
  untrack,
} from 'solid-js'
import type { JSX } from 'solid-js'
import { cn, sameList, whenIdle } from '@/shared/lib'
import styles from './Tabs.module.css'

export interface TabItem {
  id: string
  label: string
  /** 패널 내용을 만드는 함수. 그 탭을 처음 그릴 때 한 번만 부릅니다 */
  content: () => JSX.Element
}

interface TabsProps {
  items: TabItem[]
  value: string
  onChange: (id: string) => void
  /** 탭 목록의 접근 이름 */
  label: string
  class?: string
  /** 한 줄에 놓을 탭 수 (넘치면 다음 줄로) */
  columns?: number
}

/** 가려진 탭을 미리 그릴 때 기다리는 한도 (밀리초) */
const PRELOAD_TIMEOUT_MS = 2000

/**
 * WAI-ARIA APG 탭 패턴 (자동 활성화, 화살표·Home·End 이동, roving tabindex).
 * 처음에는 고른 탭의 패널만 그리고, 나머지는 한가할 때 하나씩 미리 그려 둡니다.
 * 한 번 그린 패널은 가려져도 그대로 두어 입력값이 남습니다.
 */
export function Tabs(props: TabsProps) {
  const baseId = createUniqueId()
  const tabRefs: HTMLButtonElement[] = []
  const tabId = (id: string) => `${baseId}-tab-${id}`
  const panelId = (id: string) => `${baseId}-panel-${id}`
  // 탭 이름만 바뀌면(언어 전환) 같은 목록으로 보아 탭과 패널을 다시 만들지 않음
  const ids = createMemo(() => props.items.map((item) => item.id), undefined, {
    equals: sameList,
  })
  const labelOf = (id: string) =>
    props.items.find((item) => item.id === id)?.label
  const columns = () =>
    props.columns ??
    (ids().length > 4 ? Math.ceil(ids().length / 2) : ids().length)

  /** 한 번이라도 그린 탭 */
  const [mounted, setMounted] = createSignal<ReadonlySet<string>>(
    new Set([untrack(() => props.value)]),
  )
  const mount = (id: string) =>
    setMounted((before) => (before.has(id) ? before : new Set(before).add(id)))
  createEffect(() => mount(props.value))
  // 처음 누를 때 기다리지 않도록 가려진 탭을 한가할 때 하나씩 그려 둠
  onMount(() => {
    let cancel = () => {}
    const next = () => {
      const id = ids().find((item) => !mounted().has(item))
      if (id === undefined) return
      mount(id)
      cancel = whenIdle(next, PRELOAD_TIMEOUT_MS)
    }
    cancel = whenIdle(next, PRELOAD_TIMEOUT_MS)
    onCleanup(() => cancel())
  })

  const onKeyDown = (event: KeyboardEvent) => {
    const count = ids().length
    const current = ids().indexOf(props.value)
    let next: number
    switch (event.key) {
      case 'ArrowRight':
        next = (current + 1) % count
        break
      case 'ArrowLeft':
        next = (current - 1 + count) % count
        break
      case 'Home':
        next = 0
        break
      case 'End':
        next = count - 1
        break
      default:
        return
    }
    event.preventDefault()
    props.onChange(ids()[next])
    tabRefs[next]?.focus()
  }

  return (
    <div class={props.class}>
      <div
        role="tablist"
        aria-label={props.label}
        class={styles.list}
        style={{
          'grid-template-columns': `repeat(${columns()}, minmax(0, 1fr))`,
        }}
      >
        <For each={ids()}>
          {(id, index) => {
            const selected = () => id === props.value
            return (
              <button
                ref={(el) => (tabRefs[index()] = el)}
                type="button"
                role="tab"
                id={tabId(id)}
                aria-selected={selected() ? 'true' : 'false'}
                aria-controls={panelId(id)}
                tabIndex={selected() ? 0 : -1}
                onKeyDown={onKeyDown}
                onClick={() => props.onChange(id)}
                class={cn(styles.tab, selected() && styles.selected)}
              >
                {labelOf(id)}
              </button>
            )
          }}
        </For>
      </div>
      <For each={ids()}>
        {(id) => (
          <div
            role="tabpanel"
            id={panelId(id)}
            aria-labelledby={tabId(id)}
            tabIndex={0}
            hidden={id !== props.value}
            class={styles.panel}
          >
            <Show when={mounted().has(id) || id === props.value}>
              {untrack(() =>
                props.items.find((item) => item.id === id)?.content(),
              )}
            </Show>
          </div>
        )}
      </For>
    </div>
  )
}
