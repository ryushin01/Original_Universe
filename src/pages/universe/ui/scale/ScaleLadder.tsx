/**
 * 규모 사다리: 태양계 → 이웃 별 → 우리 은하 → 국부 은하군 → 우주 거대 구조 중 하나를 고릅니다.
 * 하나만 고르는 것이므로 라디오 버튼 묶음(fieldset)으로 만들어 화살표 키 이동을 브라우저에 맡깁니다.
 */
import { For, createUniqueId } from 'solid-js'
import { cn } from '@/shared/lib'
import { SCALES, scale, viewActions } from '../../model/view'
import type { ScaleId } from '../../model/view'
import { t } from '../i18n'
import type { MessageKey } from '../i18n'
import styles from './ScaleLadder.module.css'

/** 규모마다 대표 길이 (10의 거듭제곱 사다리). AU는 지구~태양 거리, ly는 광년 */
const SPAN: Record<ScaleId, string> = {
  solar: '10⁰ AU',
  stars: '10³ ly',
  galaxy: '10⁵ ly',
  local: '10⁶ ly',
  cosmic: '10¹⁰ ly',
}

/** 태양계 → 이웃 별 → 우리 은하 → 국부 은하군 → 우주 거대 구조 */
export function ScaleLadder() {
  // 같은 name의 라디오끼리 한 묶음이 됩니다
  const name = createUniqueId()
  return (
    <fieldset class={styles.ladder}>
      {/* 묶음 이름은 화면 낭독기에만 들려 줌 */}
      <legend class="sr-only">{t('scale.legend')}</legend>
      <For each={SCALES}>
        {(id) => (
          // 지금 규모인 칸에 강조 클래스
          <label class={cn(styles.step, scale() === id && styles.on)}>
            <input
              type="radio"
              name={name}
              value={id}
              checked={scale() === id}
              // 고르면 그 규모로 이동
              onChange={() => viewActions.setScale(id)}
              // 라디오 자체는 숨기고 <label> 전체가 버튼처럼 보이게 합니다 (초점·키보드는 그대로)
              class="sr-only"
            />
            {/* `scale.${id}`처럼 만든 키는 TypeScript가 사전의 키인지 알 수 없어 MessageKey라고 알려 줍니다 */}
            <span class={styles.name}>{t(`scale.${id}` as MessageKey)}</span>
            {/* 대표 길이는 보조 정보라 화면 낭독기에는 숨김 */}
            <span class={styles.span} aria-hidden="true">
              {SPAN[id]}
            </span>
          </label>
        )}
      </For>
    </fieldset>
  )
}
