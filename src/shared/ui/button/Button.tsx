/**
 * 공용 버튼입니다. 네이티브 <button>을 그대로 쓰고 모양(variant)과 크기만 더합니다.
 */
// splitProps: props를 "내가 쓸 것"과 "그대로 넘길 것"으로 나눕니다.
// Solid의 props는 구조 분해하면 반응성을 잃으므로 이 함수를 써야 합니다
import { splitProps } from 'solid-js'
// JSX.ButtonHTMLAttributes: <button>이 받는 모든 속성의 타입
import type { JSX } from 'solid-js'
import { cn } from '@/shared/lib'
// CSS 모듈: 클래스 이름이 파일마다 고유하게 바뀌어 다른 컴포넌트와 겹치지 않습니다
import styles from './Button.module.css'

// extends로 <button>의 모든 속성(onClick, disabled, aria-* 등)을 물려받고 우리 것만 더합니다
export interface ButtonProps extends JSX.ButtonHTMLAttributes<HTMLButtonElement> {
  // 모양: primary(강조), ghost(기본), danger(위험한 조작). ?는 생략 가능하다는 뜻
  variant?: 'primary' | 'ghost' | 'danger'
  // 크기: md(기본), sm(작게)
  size?: 'md' | 'sm'
  /** 끝에 » 표시 (다음 단계로 넘어가는 버튼) */
  chevron?: boolean
}

/** 자간을 넓힌 대문자 라벨의 각진 버튼 (기본 type="button") */
export function Button(props: ButtonProps) {
  // 여기 적은 이름은 local로, 나머지는 rest로 갈립니다
  const [local, rest] = splitProps(props, [
    'variant',
    'size',
    'chevron',
    'class',
    'children',
    'type',
  ])
  return (
    <button
      // type을 주지 않으면 'button'. HTML 기본값은 'submit'이라 폼 안에서 뜻하지 않게 제출될 수 있습니다
      type={local.type ?? 'button'}
      // 기본 클래스 + 모양 + 작은 크기 + 바깥에서 넘긴 클래스를 이어 붙임
      class={cn(
        styles.button,
        styles[local.variant ?? 'ghost'],
        local.size === 'sm' && styles.sm,
        local.class,
      )}
      // 나머지 속성을 그대로 <button>에 펼쳐 넘김
      {...rest}
    >
      {/* 버튼 안의 내용 */}
      {local.children}
      {/* 화살표는 장식이라 화면 낭독기가 읽지 않게 aria-hidden으로 숨깁니다 */}
      {local.chevron ? (
        <span aria-hidden="true" class={styles.chevron}>
          »
        </span>
      ) : null}
    </button>
  )
}
