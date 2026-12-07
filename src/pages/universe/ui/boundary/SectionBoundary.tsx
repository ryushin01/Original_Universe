/**
 * 오류 경계입니다. 감싼 영역을 그리다 예외가 나도 앱 전체가 멈추지 않게 그 자리만 안내로 바꿉니다.
 * 3D 장면, 우주 관리, 현황을 각각 따로 감싸 한 곳의 오류가 다른 곳으로 번지지 않게 합니다.
 */
// ErrorBoundary: 자식을 그리다 난 예외를 잡아 fallback을 대신 그리는 Solid 컴포넌트
import { ErrorBoundary, onMount } from 'solid-js'
import type { JSX } from 'solid-js'
import { Button } from '@/shared/ui'
import { withViewTransition } from '@/shared/lib'
import { t } from '../i18n'
import styles from '../panels/panels.module.css'

interface SectionBoundaryProps {
  children: JSX.Element
  /** 영역 이름 (안내에 넣어 영역마다 다른 알림이 되게 함) */
  name: string
  /** 오류 안내를 화면 낭독기에 알림 (빈 문자열이면 지움) */
  onCrash: (message: string) => void
}

/**
 * 패널 한 곳을 그리다 예외가 나도 나머지 화면과 3D는 그대로 두고
 * 그 자리에 안내와 다시 시도 버튼을 보여 줍니다.
 */
export function SectionBoundary(props: SectionBoundaryProps) {
  return (
    <ErrorBoundary
      // fallback 함수는 난 오류와, 다시 그려 보게 하는 reset을 받습니다
      fallback={(error, reset) => (
        <SectionError
          error={error}
          name={props.name}
          onCrash={props.onCrash}
          retry={() => {
            // 알림 글자를 지움
            props.onCrash('')
            // 안내가 원래 화면으로 겹쳐 바뀌게 합니다 (동작 줄이기에서는 바로)
            withViewTransition(reset)
          }}
        />
      )}
    >
      {props.children}
    </ErrorBoundary>
  )
}

// 오류가 났을 때 그 자리에 보여 주는 안내
function SectionError(props: {
  error: unknown
  name: string
  onCrash: (message: string) => void
  retry: () => void
}) {
  const message = () => t('page.error', { section: props.name })
  onMount(() => {
    // 원인을 찾을 수 있게 개발자 도구에 남김
    console.error(props.error)
    // 페이지의 role="alert" 영역에 글자를 넣어 화면 낭독기가 읽게 함
    props.onCrash(message())
  })
  return (
    <div class={styles.card}>
      <p class={styles.danger}>{message()}</p>
      <div>
        <Button size="sm" onClick={() => props.retry()}>
          {t('page.retry')}
        </Button>
      </div>
    </div>
  )
}
