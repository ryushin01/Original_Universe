/**
 * 필기체 로고 'Original Universe'입니다.
 * 글꼴 파일을 내려받는 대신 글자 윤곽을 SVG 경로 하나로 만들어 그립니다 (scripts/build-logotype.mjs가 paths.ts를 만듦).
 */
import { cn } from '@/shared/lib'
// 생성된 경로와 그림 크기
import { LOGOTYPE_HEIGHT, LOGOTYPE_PATH, LOGOTYPE_WIDTH } from './paths'
import styles from './Logotype.module.css'

interface LogotypeProps {
  /** 접근 가능한 이름 (기본: Original Universe) */
  label?: string
  /** 곁에 같은 이름의 글자가 있을 때: 보조 기술에서 숨김 */
  decorative?: boolean
  /** 처음 나타날 때 왼쪽부터 써 내려가듯 드러냄 (동작 줄이기에서는 바로 보임) */
  write?: boolean
  class?: string
}

/** 필기체 로고: 'Original Universe' 글자 윤곽을 그린 그림 */
export function Logotype(props: LogotypeProps) {
  return (
    <svg
      // 의미 있는 그림이면 role="img"와 이름을 주고, 장식이면 aria-hidden으로 숨깁니다 (둘 중 하나만)
      role={props.decorative ? undefined : 'img'}
      aria-label={
        props.decorative ? undefined : (props.label ?? 'Original Universe')
      }
      aria-hidden={props.decorative ? 'true' : undefined}
      // viewBox는 그림 안쪽 좌표계. 실제 크기는 CSS가 정하고 그림은 비율대로 늘어납니다
      viewBox={`0 0 ${LOGOTYPE_WIDTH} ${LOGOTYPE_HEIGHT}`}
      class={cn(styles.logotype, props.write && styles.write, props.class)}
    >
      {/* currentColor는 글자색을 따라가므로 CSS의 color로 로고 색을 바꿀 수 있습니다 */}
      <path d={LOGOTYPE_PATH} fill="currentColor" />
    </svg>
  )
}
