/**
 * 켜고 끄는 버튼입니다 (이름표 보기, 자동 회전 등).
 * 상태를 aria-pressed로 알리고 글자는 바꾸지 않습니다. 글자까지 바꾸면 화면 낭독기 사용자가 지금 상태를 헷갈립니다.
 */
import type { JSX } from 'solid-js'
import { cn } from '@/shared/lib'
import styles from './ToggleButton.module.css'

interface ToggleButtonProps {
  // 켜져 있는지
  pressed: boolean
  // 누르면 "바뀔 값"을 알려 줍니다
  onToggle: (next: boolean) => void
  children: JSX.Element
  class?: string
}

/** 켜고 끄는 버튼 (aria-pressed). 글자는 바뀌지 않습니다 */
export function ToggleButton(props: ToggleButtonProps) {
  return (
    <button
      type="button"
      // 화면 낭독기가 "자동 회전, 눌림/안 눌림"처럼 읽습니다
      aria-pressed={props.pressed ? 'true' : 'false'}
      onClick={() => props.onToggle(!props.pressed)}
      class={cn(styles.toggle, props.pressed && styles.on, props.class)}
    >
      {/* 켜짐을 보여 주는 점 (장식). 색만으로 알리지 않도록 aria-pressed가 함께 있습니다 */}
      <span aria-hidden="true" class={styles.dot} />
      {props.children}
    </button>
  )
}
