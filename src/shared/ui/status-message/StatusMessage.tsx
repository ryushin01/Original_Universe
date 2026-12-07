/**
 * 조작 결과를 알리는 한 줄 안내입니다.
 *
 * role="status" 영역은 내용이 바뀌면 화면 낭독기가 읽어 줍니다. 단, 그 영역이 "처음부터 DOM에 있어야" 합니다.
 * 안내가 생길 때 요소를 새로 만들면 읽지 않는 화면 낭독기가 있어, 빈 채로 늘 그려 두고 글자만 바꿉니다.
 */
import { cn } from '@/shared/lib'
import styles from './StatusMessage.module.css'

interface StatusMessageProps {
  message: string
  // error면 오류 모양(색)으로 보여 줍니다
  tone?: 'info' | 'error'
  class?: string
}

/** 결과를 알리는 상태 영역. 내용만 바뀌도록 항상 DOM에 둡니다 */
export function StatusMessage(props: StatusMessageProps) {
  return (
    <p
      // 급하지 않은 알림 (하던 말을 끊지 않고 읽음). 급한 오류는 role="alert"를 씁니다
      role="status"
      class={cn(
        styles.message,
        props.tone === 'error' && styles.error,
        props.class,
      )}
    >
      {props.message}
    </p>
  )
}
