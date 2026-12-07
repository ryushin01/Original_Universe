/**
 * 탭입니다. WAI-ARIA 작성 지침(APG)의 탭 패턴을 따릅니다.
 *
 * - 탭 목록(role="tablist") 안에 탭(role="tab")이 있고, 탭마다 패널(role="tabpanel")이 하나씩 이어집니다.
 * - Tab 키로는 고른 탭 하나에만 초점이 가고(roving tabindex), 탭 사이는 화살표·Home·End 키로 옮깁니다.
 * - 처음에는 고른 탭의 패널만 그리고 나머지는 한가할 때 하나씩 그려, 첫 화면 HTML과 이어받기 비용을 줄입니다.
 */
// createEffect: 읽은 신호가 바뀌면 다시 실행, untrack: 안에서 읽은 신호를 "추적하지 않음"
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
  /**
   * 패널 내용을 만드는 함수. 그 탭을 처음 그릴 때 한 번만 부릅니다.
   * 완성된 JSX가 아니라 함수로 받는 까닭: JSX를 바로 넘기면 목록을 읽을 때마다 패널 컴포넌트가 새로 만들어집니다
   */
  content: () => JSX.Element
}

interface TabsProps {
  items: TabItem[]
  // 고른 탭의 id (상태는 부모가 갖고, 이 컴포넌트는 바뀌었다고 알리기만 함: 제어 컴포넌트)
  value: string
  onChange: (id: string) => void
  /** 탭 목록의 접근 이름 */
  label: string
  class?: string
  /** 한 줄에 놓을 탭 수 (넘치면 다음 줄로) */
  columns?: number
}

/** 가려진 탭을 미리 그릴 때 한가해지기를 기다리는 한도 (밀리초) */
const PRELOAD_TIMEOUT_MS = 2000

/**
 * WAI-ARIA APG 탭 패턴 (자동 활성화, 화살표·Home·End 이동, roving tabindex).
 * 처음에는 고른 탭의 패널만 그리고, 나머지는 한가할 때 하나씩 미리 그려 둡니다.
 * 한 번 그린 패널은 가려져도 그대로 두어 입력값이 남습니다.
 */
export function Tabs(props: TabsProps) {
  // 탭과 패널을 잇는 id의 앞부분 (한 화면에 탭이 여러 개여도 겹치지 않게)
  const baseId = createUniqueId()
  // 탭 버튼 요소들 (키보드로 옮길 때 초점을 주려고 모아 둠)
  const tabRefs: HTMLButtonElement[] = []
  // 탭 버튼의 id와 패널의 id. 서로를 aria-controls / aria-labelledby로 가리킵니다
  const tabId = (id: string) => `${baseId}-tab-${id}`
  const panelId = (id: string) => `${baseId}-panel-${id}`
  // 탭 id 목록. 탭 이름만 바뀌면(언어 전환) 같은 목록으로 보아 탭과 패널을 다시 만들지 않습니다
  const ids = createMemo(() => props.items.map((item) => item.id), undefined, {
    equals: sameList,
  })
  // 탭 이름은 그릴 때마다 여기서 읽어 언어가 바뀌면 글자만 바뀝니다
  const labelOf = (id: string) =>
    props.items.find((item) => item.id === id)?.label
  // 칸 수: 정해 주지 않으면 탭이 4개까지는 한 줄, 넘으면 두 줄로 나눔
  const columns = () =>
    props.columns ??
    (ids().length > 4 ? Math.ceil(ids().length / 2) : ids().length)

  /** 한 번이라도 그린 탭의 집합. untrack으로 읽어 "처음 값"만 쓰고 추적하지 않습니다 */
  const [mounted, setMounted] = createSignal<ReadonlySet<string>>(
    new Set([untrack(() => props.value)]),
  )
  // 집합에 더함. 이미 있으면 같은 집합을 돌려줘 신호가 바뀌지 않게 하고, 없으면 새 집합을 만듭니다
  // (신호는 "새 값"이어야 바뀐 것으로 보므로 기존 Set에 add만 하면 화면이 갱신되지 않음)
  const mount = (id: string) =>
    setMounted((before) => (before.has(id) ? before : new Set(before).add(id)))
  // 고른 탭이 바뀌면 그 탭을 그린 것으로 기록
  createEffect(() => mount(props.value))
  // 처음 누를 때 기다리지 않도록, 가려진 탭을 한가할 때 하나씩 그려 둡니다.
  // 한꺼번에 그리면 그 순간 화면이 멈칫하므로 한 번에 하나씩 나눕니다
  onMount(() => {
    // 지금 걸어 둔 예약을 취소하는 함수 (예약할 때마다 바꿔 끼움)
    let cancel = () => {}
    const next = () => {
      // 아직 그리지 않은 첫 탭
      const id = ids().find((item) => !mounted().has(item))
      // 다 그렸으면 끝
      if (id === undefined) return
      mount(id)
      // 다음 탭은 다음 한가한 때에
      cancel = whenIdle(next, PRELOAD_TIMEOUT_MS)
    }
    cancel = whenIdle(next, PRELOAD_TIMEOUT_MS)
    // 탭이 화면에서 사라지면 남은 예약을 취소
    onCleanup(() => cancel())
  })

  // 탭에서 누른 키: 화살표는 좌우 탭으로(끝에서 반대쪽으로 넘어감), Home·End는 처음·마지막 탭으로
  const onKeyDown = (event: KeyboardEvent) => {
    const count = ids().length
    // 지금 고른 탭의 순서
    const current = ids().indexOf(props.value)
    let next: number
    switch (event.key) {
      // % count로 마지막 다음은 처음으로 돌아갑니다
      case 'ArrowRight':
        next = (current + 1) % count
        break
      // 음수가 되지 않게 count를 더한 뒤 나머지를 구합니다
      case 'ArrowLeft':
        next = (current - 1 + count) % count
        break
      case 'Home':
        next = 0
        break
      case 'End':
        next = count - 1
        break
      // 다른 키는 브라우저 기본 동작에 맡김
      default:
        return
    }
    // 화살표·Home·End의 기본 동작(스크롤)을 막음
    event.preventDefault()
    // 옮기면서 바로 고름 (APG의 "자동 활성화")
    props.onChange(ids()[next])
    // 초점도 새 탭으로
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
          {/* index는 순서를 돌려주는 함수(신호)입니다 */}
          {(id, index) => {
            const selected = () => id === props.value
            return (
              <button
                // ref에 함수를 주면 요소가 만들어질 때 그 요소를 받습니다
                ref={(el) => (tabRefs[index()] = el)}
                type="button"
                role="tab"
                id={tabId(id)}
                // 문자열 'true'/'false'로 적습니다 (속성을 빼 버리면 "고를 수 없는 탭"으로 읽힘)
                aria-selected={selected() ? 'true' : 'false'}
                aria-controls={panelId(id)}
                // roving tabindex: 고른 탭만 Tab 키로 닿게 하고(0), 나머지는 화살표로만 닿게 합니다(-1)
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
            // 패널 안에 초점 받을 것이 없어도 Tab으로 패널에 닿을 수 있게 합니다 (APG 권장)
            tabIndex={0}
            // 가려진 패널은 hidden. 요소는 남기므로 안의 입력값이 유지됩니다
            hidden={id !== props.value}
            class={styles.panel}
          >
            {/* 한 번이라도 그렸거나 지금 고른 탭이면 내용을 그립니다. Show는 조건이 참이 된 뒤로는 자식을 다시 만들지 않습니다 */}
            <Show when={mounted().has(id) || id === props.value}>
              {/* untrack으로 감싸 목록(props.items)이 바뀌어도 패널을 다시 만들지 않게 합니다. content()는 딱 한 번만 불립니다 */}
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
