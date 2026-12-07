import { For, Show, createMemo, createUniqueId } from 'solid-js'
import { sameList } from '@/shared/lib'
import styles from './SelectField.module.css'

export interface SelectOption<T extends string = string> {
  value: T
  label: string
  group?: string
  disabled?: boolean
}

interface SelectFieldProps<T extends string> {
  label: string
  value: T
  options: Array<SelectOption<T>>
  onChange: (value: T) => void
  description?: string
  /** 다른 곳에서 초점을 옮길 수 있게 정하는 id (없으면 자동) */
  id?: string
}

/** 네이티브 select (그룹이 있으면 optgroup으로 묶음) */
export function SelectField<T extends string = string>(
  props: SelectFieldProps<T>,
) {
  // eslint-disable-next-line solid/reactivity -- id는 처음 한 번만 정함
  const id = props.id ?? createUniqueId()
  const groups = createMemo(
    () => [...new Set(props.options.map((o) => o.group ?? ''))],
    undefined,
    { equals: sameList },
  )
  const byValue = createMemo(
    () =>
      new Map<string, SelectOption<T>>(props.options.map((o) => [o.value, o])),
  )
  /**
   * 한 묶음의 값 목록. 패널은 시뮬레이션 상태가 바뀔 때마다 목록을 새 객체로 만들어 넘기므로,
   * 객체가 아니라 값(문자열)으로 그려 같은 값의 option은 다시 만들지 않고 바뀐 속성만 고칩니다.
   */
  const valuesOf = (group: string) =>
    props.options.filter((o) => (o.group ?? '') === group).map((o) => o.value)
  const Options = (local: { group: string }) => (
    <For each={valuesOf(local.group)}>
      {(value) => (
        <option
          value={value}
          disabled={byValue().get(value)?.disabled}
          selected={value === props.value}
        >
          {byValue().get(value)?.label}
        </option>
      )}
    </For>
  )
  return (
    <div class={styles.field}>
      <label for={id} class="label-caps">
        {props.label}
      </label>
      <div class={styles.control}>
        <select
          id={id}
          value={props.value}
          onChange={(event) => {
            // 화면의 값(문자열)을 목록에서 찾아, 목록에 적힌 타입 그대로 넘김
            const picked = byValue().get(event.currentTarget.value)
            if (picked) props.onChange(picked.value)
          }}
          aria-describedby={props.description ? `${id}-desc` : undefined}
          class={styles.select}
        >
          <For each={groups()}>
            {(group) => (
              <Show when={group} fallback={<Options group="" />}>
                <optgroup label={group}>
                  <Options group={group} />
                </optgroup>
              </Show>
            )}
          </For>
        </select>
        {/* 브라우저 기본 화살표는 위치를 맞출 수 없어 숨기고, 글자 왼쪽 간격(테두리 + 안쪽 여백)만큼 오른쪽 끝에서 띄운 화살표를 둡니다. */}
        <svg
          class={styles.chevron}
          viewBox="0 0 12 8"
          width="12"
          height="8"
          aria-hidden="true"
        >
          <path
            d="M1 1.5 6 6.5 11 1.5"
            fill="none"
            stroke="currentColor"
            stroke-width="1.5"
            stroke-linecap="round"
            stroke-linejoin="round"
          />
        </svg>
      </div>
      <Show when={props.description}>
        <p id={`${id}-desc`} class={styles.description}>
          {props.description}
        </p>
      </Show>
    </div>
  )
}
