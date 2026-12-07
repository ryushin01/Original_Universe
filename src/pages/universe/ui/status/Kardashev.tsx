/**
 * 카르다쇼프 척도 자세히 보기입니다. 문명이 쓰는 에너지로 발전 단계를 재는 척도입니다.
 */
import { For, Show } from 'solid-js'
import { locale } from '@/shared/i18n'
import { formatNumber, formatPower } from '@/shared/lib'
import {
  KARDASHEV_LANDMARKS,
  KARDASHEV_NOTES,
  KARDASHEV_TYPES,
  nextType,
  powerAt,
  yearsToReach,
} from '../../model/kardashev'
import { EARTH_POWER_CAP_W, POWER_GROWTH } from '../../model/world/selectors'
import { world } from '../../model/world/store'
import { pick, t } from '../i18n'
import styles from './status.module.css'

// 단계 번호의 로마 숫자
const NUMERALS = ['0', 'Ⅰ', 'Ⅱ', 'Ⅲ', 'Ⅳ', 'Ⅴ', 'Ⅵ']

/**
 * 카르다쇼프 척도 자세히 (접기): 지금 값과 다음 단계까지의 배수·도달 해, 0~Ⅵ단계 사다리(지금 자리 표시),
 * 기준점, 역사·예측·한계·다른 척도
 */
export function KardashevDetails(props: { power: number; k: number | null }) {
  const l = locale
  // 지금 단계 (소수점 아래를 버림)
  const level = () => (props.k === null ? null : Math.floor(props.k))
  /** 배수: 10만 배 아래는 정수로, 넘으면 거듭제곱으로 */
  const factorText = (factor: number) =>
    factor < 1e5
      ? formatNumber(Math.round(factor), l(), 0)
      : formatPower(factor, 2)
  // 다음 단계와 거기까지의 배수
  const next = () => (props.k === null ? null : nextType(props.k))
  /** 이 시뮬레이터의 성장(연 1.5%)으로 다음 단계에 닿는 해 (지구 한도를 넘는 단계면 null) */
  const eta = () => {
    const n = next()
    if (!n) return null
    const target = powerAt(n.level)
    if (target > EARTH_POWER_CAP_W) return null
    return Math.round(
      world().year + yearsToReach(props.power, target, POWER_GROWTH),
    )
  }
  return (
    // <details>·<summary>는 스크립트 없이 접고 펴는 네이티브 요소
    <details class={styles.block}>
      <summary class={styles.heading}>{t('kardashev.title')}</summary>
      <p class={styles.small}>{t('kardashev.formula')}</p>
      <Show when={next()}>
        {(n) => (
          <p class={styles.small}>
            {eta() !== null
              ? t('kardashev.nextEta', {
                  type: NUMERALS[n().level],
                  factor: factorText(n().factor),
                  year: eta()!,
                })
              : t('kardashev.nextDyson', {
                  type: NUMERALS[n().level],
                  factor: factorText(n().factor),
                })}
          </p>
        )}
      </Show>
      <ol class={styles.ladder} aria-label={t('kardashev.ladder')}>
        {/* 높은 단계가 위에 오게 뒤집음. reverse()는 원본을 바꾸므로 복사본([...])을 뒤집습니다 */}
        <For each={[...KARDASHEV_TYPES].reverse()}>
          {(type) => {
            // 지금 문명이 이 단계인지
            const here = () => level() === type.level
            return (
              <li
                // 지금 자리를 화면 낭독기에 알림
                aria-current={here() ? 'true' : undefined}
                // classList는 { 클래스: 켤지 } 꼴로 클래스를 켜고 끕니다
                classList={{ [styles.ladderHere]: here() }}
              >
                <p class={styles.ladderTitle}>
                  {t('kardashev.type', { n: type.numeral })} {pick(type.label)}
                  {type.watts ? ` · ${formatPower(type.watts, 1)} W` : ''}
                  <Show when={here()}>
                    {' '}
                    <span class={styles.tag}>
                      {t('kardashev.here', {
                        k: formatNumber(props.k ?? 0, l(), 2),
                      })}
                    </span>
                  </Show>
                </p>
                <p class={styles.small}>{pick(type.scope)}</p>
                <p class={styles.small}>{pick(type.examples)}</p>
                {/* 카르다쇼프가 처음 제안한 값이 따로 있으면 */}
                <Show when={type.original}>
                  {(watts) => (
                    <p class={styles.small}>
                      {t('kardashev.original', {
                        watts: formatPower(watts(), 1),
                      })}
                    </p>
                  )}
                </Show>
              </li>
            )
          }}
        </For>
      </ol>
      <h3 class={styles.heading}>{t('kardashev.landmarks')}</h3>
      <dl class={styles.list}>
        {/* 기준점 (지금 인류 등) */}
        <For each={KARDASHEV_LANDMARKS}>
          {(mark) => (
            <>
              <dt>{pick(mark.label)}</dt>
              <dd>{formatNumber(mark.k, l(), 2)}</dd>
            </>
          )}
        </For>
      </dl>
      <For each={KARDASHEV_NOTES}>
        {(note) => <p class={styles.small}>{pick(note)}</p>}
      </For>
    </details>
  )
}
