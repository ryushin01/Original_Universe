/**
 * 선택 상자입니다. 네이티브 <select>를 쓰고, 그룹이 있으면 <optgroup>으로 묶습니다.
 *
 * 알아 둘 점: 패널은 시뮬레이션 상태가 바뀔 때마다(시간이 흐르면 0.2초마다) 목록을 "새 객체 배열"로 만들어 넘깁니다.
 * Solid의 <For>는 객체가 같은지(참조)로 항목을 구분하므로, 그대로 그리면 option을 매번 지우고 다시 만듭니다.
 * 그래서 값(문자열)으로 그립니다. 문자열은 내용이 같으면 같은 것으로 보기 때문입니다.
 */
import { For, Show, createMemo, createUniqueId } from 'solid-js'
import { sameList } from '@/shared/lib'
import styles from './SelectField.module.css'

// 선택지 하나. <T extends string = string>은 "문자열의 한 종류, 따로 정하지 않으면 string"이라는 제네릭 기본값입니다
export interface SelectOption<T extends string = string> {
  value: T
  label: string
  // 묶음 이름 (있으면 <optgroup>으로 묶음)
  group?: string
  // 고를 수 없는 선택지 (예: 사라진 천체)
  disabled?: boolean
}

interface SelectFieldProps<T extends string> {
  label: string
  value: T
  options: Array<SelectOption<T>>
  onChange: (value: T) => void
  // 선택 상자 아래 설명
  description?: string
  /** 다른 곳에서 초점을 옮길 수 있게 정하는 id (없으면 자동) */
  id?: string
}

/** 네이티브 select (그룹이 있으면 optgroup으로 묶음) */
export function SelectField<T extends string = string>(
  props: SelectFieldProps<T>,
) {
  // id를 주지 않았을 때 쓸 자동 id
  const autoId = createUniqueId()
  // props는 읽을 때마다 최신 값을 주므로 함수로 감싸 둡니다
  const id = () => props.id ?? autoId
  // 묶음 이름 목록 (겹치지 않게 Set으로 모은 뒤 배열로). 묶음이 없는 선택지는 빈 문자열 묶음으로 봅니다
  const groups = createMemo(
    () => [...new Set(props.options.map((o) => o.group ?? ''))],
    undefined,
    { equals: sameList },
  )
  // 값 → 선택지 표. option을 그릴 때 이름·비활성 여부를 여기서 찾습니다
  const byValue = createMemo(
    () =>
      new Map<string, SelectOption<T>>(props.options.map((o) => [o.value, o])),
  )
  /** 한 묶음의 값 목록. 객체가 아니라 값(문자열)으로 그려, 같은 값의 option은 다시 만들지 않고 바뀐 속성만 고칩니다. */
  const valuesOf = (group: string) =>
    props.options.filter((o) => (o.group ?? '') === group).map((o) => o.value)
  // 한 묶음의 option들을 그리는 작은 컴포넌트 (묶음이 있을 때와 없을 때 두 곳에서 씀)
  const Options = (local: { group: string }) => (
    <For each={valuesOf(local.group)}>
      {(value) => (
        <option
          value={value}
          // 목록이 바뀌면 byValue()가 바뀌어 이 속성만 다시 계산됩니다 (option 요소는 그대로)
          disabled={byValue().get(value)?.disabled}
          // option이 나중에 만들어져도 고른 값이 맞게 표시되도록 selected도 함께 둡니다
          selected={value === props.value}
        >
          {byValue().get(value)?.label}
        </option>
      )}
    </For>
  )
  return (
    <div class={styles.field}>
      <label for={id()} class="label-caps">
        {props.label}
      </label>
      <div class={styles.control}>
        <select
          id={id()}
          value={props.value}
          onChange={(event) => {
            // 화면의 값은 그냥 문자열이므로, 목록에서 찾아 "목록에 적힌 타입 그대로" 넘깁니다 (as 단언 없이 타입이 맞음)
            const picked = byValue().get(event.currentTarget.value)
            if (picked) props.onChange(picked.value)
          }}
          aria-describedby={props.description ? `${id()}-desc` : undefined}
          class={styles.select}
        >
          <For each={groups()}>
            {(group) => (
              // 묶음 이름이 있으면 <optgroup>으로 감싸고, 없으면(빈 문자열) 그대로 그립니다
              <Show when={group} fallback={<Options group="" />}>
                <optgroup label={group}>
                  <Options group={group} />
                </optgroup>
              </Show>
            )}
          </For>
        </select>
        {/* 브라우저 기본 화살표는 위치를 맞출 수 없어 숨기고, 글자 왼쪽 간격(테두리 + 안쪽 여백)만큼 오른쪽 끝에서 띄운 화살표를 둡니다. 장식이라 aria-hidden */}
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
        <p id={`${id()}-desc`} class={styles.description}>
          {props.description}
        </p>
      </Show>
    </div>
  )
}
