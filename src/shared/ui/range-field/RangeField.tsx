/**
 * 슬라이더(범위 입력)입니다. 레이블·지금 값·설명을 네이티브 <input type="range">에 연결합니다.
 */
import { Show, createUniqueId } from 'solid-js'
import type { JSX } from 'solid-js'
import styles from './RangeField.module.css'

interface RangeFieldProps {
  label: string
  value: number
  min: number
  max: number
  step?: number
  // 값이 바뀔 때마다 (끄는 동안 계속) 불립니다
  onInput: (value: number) => void
  /** 화면에 보이는 값 (예: "1일/초"). aria-valuetext로도 전달합니다 */
  valueText: string
  // 입력 아래 설명 (글자 말고 JSX도 받을 수 있게 JSX.Element)
  description?: JSX.Element
}

/** 레이블·현재 값·설명이 연결된 범위 입력 */
export function RangeField(props: RangeFieldProps) {
  // <label for>와 <input id>를 잇는 id
  const id = createUniqueId()
  // 설명 문단의 id (aria-describedby로 연결)
  const descId = `${id}-desc`
  return (
    <div class={styles.field}>
      <div class={styles.head}>
        {/* for로 이어 두면 레이블을 눌러도 입력에 초점이 가고, 화면 낭독기가 이름을 읽습니다 */}
        <label for={id} class="label-caps">
          {props.label}
        </label>
        {/* 값은 aria-valuetext로 전달하므로 여기 글자는 숨깁니다. <output>을 쓰면 암묵적 status가 되어 끌 때마다 읽으므로 쓰지 않습니다 */}
        <span aria-hidden="true" class={`num ${styles.value}`}>
          {props.valueText}
        </span>
      </div>
      <input
        id={id}
        type="range"
        min={props.min}
        max={props.max}
        step={props.step ?? 1}
        value={props.value}
        // 화면 낭독기가 숫자(3) 대신 "1개월/초" 같은 뜻 있는 값을 읽게 합니다
        aria-valuetext={props.valueText}
        // 설명이 있을 때만 연결
        aria-describedby={props.description ? descId : undefined}
        // event.currentTarget은 이 리스너가 붙은 요소(<input>). 값은 문자열이라 숫자로 바꿉니다
        onInput={(event) => props.onInput(Number(event.currentTarget.value))}
        class={styles.input}
      />
      {/* 설명이 있을 때만 그림 */}
      <Show when={props.description}>
        <p id={descId} class={styles.description}>
          {props.description}
        </p>
      </Show>
    </div>
  )
}
