/**
 * 여러 개 중 하나를 고르는 라디오 버튼 묶음입니다.
 * 네이티브 <fieldset>·<legend>·<input type="radio">를 써서 키보드(화살표 키)와 화면 낭독기 지원을 브라우저에 맡깁니다.
 */
// For: 목록 그리기, Show: 조건부 그리기, createMemo: 계산 결과를 기억하는 신호, createUniqueId: 겹치지 않는 id
import { For, Show, createMemo, createUniqueId } from 'solid-js'
import { cn, sameList } from '@/shared/lib'
import styles from './ChoiceGroup.module.css'

// 선택지 하나. 제네릭 T로 값의 타입을 받아, 고른 값이 그 타입 그대로 돌아옵니다
export interface Choice<T extends string> {
  value: T
  label: string
  // 이름 아래 작은 도움말
  hint?: string
}

interface ChoiceGroupProps<T extends string> {
  // 묶음의 이름 (<legend>). 화면 낭독기가 "충돌체 종류, 라디오 그룹"처럼 읽습니다
  legend: string
  value: T
  choices: Array<Choice<T>>
  onChange: (value: T) => void
  // 한 줄에 놓을 칸 수
  columns?: 1 | 2 | 3 | 4 | 5
  /** 범례를 화면에서 숨김 (접근 이름은 유지) */
  hideLegend?: boolean
}

/** fieldset + 라디오 버튼 묶음 (화살표 키 이동은 브라우저 기본 동작) */
export function ChoiceGroup<T extends string>(props: ChoiceGroupProps<T>) {
  // 같은 name의 라디오끼리 한 묶음이 됩니다. 서버와 브라우저에서 같은 값이 나오는 id를 씁니다
  const name = createUniqueId()
  // 값 목록만 뽑아 기억해 둡니다. 선택지 객체가 아니라 값(문자열)으로 그리면,
  // 이름·도움말만 바뀔 때(언어 전환) 라디오를 다시 만들지 않아 초점이 남습니다.
  // equals: sameList는 "내용이 같은 새 배열은 바뀌지 않은 것"으로 보게 합니다
  const values = createMemo(
    () => props.choices.map((c) => c.value),
    undefined,
    {
      equals: sameList,
    },
  )
  // 값으로 선택지를 찾음 (이름·도움말은 그릴 때마다 여기서 읽어 늘 최신)
  const choiceOf = (value: T) => props.choices.find((c) => c.value === value)
  return (
    <fieldset class={styles.fieldset}>
      <legend
        // sr-only는 화면에서는 숨기고 화면 낭독기에는 읽히는 전역 클래스
        class={cn('label-caps', styles.legend, props.hideLegend && 'sr-only')}
      >
        {props.legend}
      </legend>
      <div
        class={styles.grid}
        // 칸 수는 값에 따라 달라지므로 인라인 스타일로. Solid의 style 객체는 CSS 속성 이름을 그대로(하이픈) 씁니다
        style={{
          'grid-template-columns': `repeat(${props.columns ?? 2}, minmax(0, 1fr))`,
        }}
      >
        <For each={values()}>
          {/* For의 자식은 "항목을 받아 JSX를 돌려주는 함수"이고 항목마다 한 번만 실행됩니다 */}
          {(value) => {
            // 고른 값인지. 함수로 두어야 props.value가 바뀔 때 다시 계산됩니다
            const checked = () => value === props.value
            return (
              <label class={cn(styles.choice, checked() && styles.checked)}>
                <input
                  type="radio"
                  name={name}
                  value={value}
                  checked={checked()}
                  onChange={() => props.onChange(value)}
                  // 실제 라디오는 숨기고 <label> 전체를 눌러 고르게 합니다 (초점과 키보드 조작은 그대로)
                  class="sr-only"
                />
                <span class={styles.label}>{choiceOf(value)?.label}</span>
                {/* 도움말이 있을 때만 그림 */}
                <Show when={choiceOf(value)?.hint}>
                  <span class={styles.hint}>{choiceOf(value)?.hint}</span>
                </Show>
              </label>
            )
          }}
        </For>
      </div>
    </fieldset>
  )
}
