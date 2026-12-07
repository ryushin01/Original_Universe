/**
 * 정보 카드의 틀입니다. 가운데 원(천체 그림)과 둘레 항목 6개를 선으로 잇습니다.
 * Space Advisor의 'Space Passport'를 본뜬 모양이고, 내용은 Dossier가 채웁니다.
 */
import { Index, Show } from 'solid-js'
import type { JSX } from 'solid-js'
import styles from './PassportCard.module.css'

// 둘레 항목 하나
export interface PassportField {
  label: string
  value: string
}

interface PassportCardProps {
  title: string
  /** 제목의 다른 언어 표기 (천체·존재 이름을 두 언어로 함께 적음) */
  altTitle?: string
  altLang?: string
  subtitle: string
  /** 가운데 원의 배경 (CSS background) */
  image: string
  /** 원을 도는 진행 고리 (0~1), 없으면 null */
  ring: number | null
  ringLabel?: string
  /** 원 위의 작은 배지 (예: 탐사 단계) */
  badge?: string
  badgeLabel?: string
  fields: PassportField[]
  /** 천체가 도는 모습 (텍스처를 옆으로 흘림) */
  spin?: boolean
  // 카드 아래에 더 넣을 내용
  children?: JSX.Element
}

/** 왼쪽 3개, 오른쪽 3개 항목의 세로 위치 (%) */
const ROWS = [10, 42, 74]

/** Space Advisor의 Space Passport처럼 가운데 원과 둘레 항목을 선으로 잇는 카드 */
export function PassportCard(props: PassportCardProps) {
  // 앞 3개는 왼쪽, 다음 3개는 오른쪽.
  // 항목은 시뮬레이션 상태가 바뀔 때마다 새 객체로 오므로, 아래에서 <Index>(자리로 그리기)를 써서 글자만 고칩니다.
  // <For>는 객체가 같은지로 구분해 매번 지우고 다시 만들고, <Index>는 자리마다 요소를 한 번만 만들고 값만 바꿉니다
  const left = () => props.fields.slice(0, 3)
  const right = () => props.fields.slice(3, 6)
  // 고리의 둘레 (반지름 46인 원)
  const ringLength = 2 * Math.PI * 46
  return (
    <div class={styles.card}>
      <p class={styles.title}>{props.title}</p>
      <Show when={props.altTitle}>
        <p class={styles.altTitle} lang={props.altLang}>
          {props.altTitle}
        </p>
      </Show>
      <p class={styles.subtitle}>{props.subtitle}</p>
      <div class={styles.passport}>
        {/* 항목과 원을 잇는 선 (장식) */}
        <svg
          class={styles.lines}
          viewBox="0 0 100 100"
          preserveAspectRatio="none"
          aria-hidden="true"
        >
          <Index each={left()}>
            {(_, i) => (
              <line
                x1="31"
                y1={ROWS[i] + 5}
                x2="38"
                y2={42 + (ROWS[i] - 42) * 0.35 + 6}
              />
            )}
          </Index>
          <Index each={right()}>
            {(_, i) => (
              <line
                x1="69"
                y1={ROWS[i] + 5}
                x2="62"
                y2={42 + (ROWS[i] - 42) * 0.35 + 6}
              />
            )}
          </Index>
        </svg>
        <div class={styles.center}>
          <div
            class={styles.planet}
            // 텍스처가 있으면 도는 효과
            classList={{ [styles.spin]: Boolean(props.spin) }}
            style={{ background: props.image }}
          />
          {/* 진행 고리: 선을 "그린 길이 + 빈 길이"로 나누는 stroke-dasharray로 비율만큼만 보이게 합니다 */}
          <svg class={styles.ring} viewBox="0 0 100 100" aria-hidden="true">
            <circle cx="50" cy="50" r="46" class={styles.track} />
            <Show when={props.ring !== null}>
              <circle
                cx="50"
                cy="50"
                r="46"
                class={styles.progress}
                stroke-dasharray={`${(props.ring ?? 0) * ringLength} ${ringLength}`}
                // 고리가 12시 방향에서 시작하게 돌림
                transform="rotate(-90 50 50)"
              />
            </Show>
          </svg>
          <Show when={props.badge}>
            <span class={styles.badge} aria-hidden="true">
              {props.badge}
            </span>
          </Show>
        </div>
        <dl class={styles.fields}>
          <Index each={left()}>
            {/* Index에서는 항목이 함수(field())이고 순서 i는 그냥 숫자입니다 (For와 반대) */}
            {(field, i) => (
              <div
                class={styles.field}
                // 세로 위치를 CSS 변수로 넘김
                style={{ '--row': `${ROWS[i]}%` }}
                data-side="left"
              >
                <dt>{field().label}</dt>
                <dd>{field().value}</dd>
              </div>
            )}
          </Index>
          <Index each={right()}>
            {(field, i) => (
              <div
                class={styles.field}
                style={{ '--row': `${ROWS[i]}%` }}
                data-side="right"
              >
                <dt>{field().label}</dt>
                <dd>{field().value}</dd>
              </div>
            )}
          </Index>
        </dl>
      </div>
      {/* 고리와 배지의 뜻을 글자로도 적음 (그림만으로 알리지 않음) */}
      <Show when={props.ringLabel || props.badgeLabel}>
        <p class={styles.meta}>
          <Show when={props.badgeLabel}>
            <span>{props.badgeLabel}</span>
          </Show>
          <Show when={props.ringLabel}>
            <span>{props.ringLabel}</span>
          </Show>
        </p>
      </Show>
      {props.children}
    </div>
  )
}
