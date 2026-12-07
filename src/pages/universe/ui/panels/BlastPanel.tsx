/**
 * 별 폭발 탭: 초신성·감마선 폭발·킬로노바·마그네타 거대 플레어를 일으키고 지구에 미칠 영향을 미리 봅니다.
 */
import { Show, createSignal } from 'solid-js'
import { locale } from '@/shared/i18n'
import { Button, SelectField, StatusMessage } from '@/shared/ui'
import { formatPercent, formatSig } from '@/shared/lib'
import {
  BLAST_SOURCES,
  debrisArrivalYears,
  ozoneLoss,
  peakApparentMagnitude,
} from '../../model/hazards/stellar'
import type { BlastKind } from '../../model/hazards/stellar'
import { world, worldActions } from '../../model/world/store'
import { formatDuration } from '../../model/world/text'
import { bothNames, createActionMessage, pick, t } from '../i18n'
import type { MessageKey } from '../i18n'
import styles from './panels.module.css'

/** 초신성·감마선 폭발·킬로노바·마그네타 거대 플레어 */
export function BlastPanel() {
  // 고른 폭발원 (처음에는 베텔게우스)
  const [sourceId, setSourceId] = createSignal('betelgeuse')
  const feedback = createActionMessage()
  const l = () => locale()
  // 고른 폭발원의 자료. find는 못 찾으면 undefined를 돌려주지만 목록에 있는 id만 고를 수 있으므로 !로 "반드시 있음"을 알립니다
  const source = () => BLAST_SOURCES.find((s) => s.id === sourceId())!
  // 가장 밝을 때의 겉보기 등급 (숫자가 작을수록 밝음)
  const magnitude = () => peakApparentMagnitude(source())
  // 오존층이 줄어드는 비율
  const loss = () => ozoneLoss(source())
  // 실제 천체는 한 번만 폭발할 수 있음
  const exploded = () =>
    source().real && world().blasts.some((b) => b.sourceId === sourceId())
  const trigger = () => {
    feedback.report(worldActions.triggerBlast(sourceId()))
  }

  return (
    <div class={styles.panel}>
      <p class={styles.intro}>{t('blast.intro')}</p>
      <SelectField
        label={t('blast.source')}
        value={sourceId()}
        onChange={setSourceId}
        options={BLAST_SOURCES.map((s) => ({
          value: s.id,
          label: bothNames(s.name),
          // 종류별로 묶음
          group: t(`kind.${s.kind}` as MessageKey),
        }))}
        description={pick(source().note)}
      />
      <dl class={styles.preview}>
        <dt>{t('blast.distance')}</dt>
        <dd>
          {/* 단위 표기는 언어마다 다름 (광년 / ly) */}
          {l() === 'ko'
            ? `${formatSig(source().distanceLy, l(), 4)}광년`
            : `${formatSig(source().distanceLy, l(), 4)} ly`}{' '}
          {/* 실제 천체인지 가상인지 꼬리표 */}
          <span class={styles.tag}>
            {source().real ? t('blast.real') : t('blast.hypothetical')}
          </span>
        </dd>
        <dt>{t('blast.magnitude')}</dt>
        <dd>
          {/* 감마선 폭발처럼 눈에 보이는 별로 나타나지 않는 것은 '섬광'으로 */}
          {magnitude() === null
            ? t('blast.flash')
            : t('blast.magnitudeValue', {
                mag: formatSig(magnitude()!, l(), 3),
              })}
        </dd>
        <dt>{t('blast.ozone')}</dt>
        <dd
          // 오존 감소가 크면 위험·주의 색
          class={
            loss() >= 0.3 ? styles.danger : loss() >= 0.05 ? styles.warn : ''
          }
        >
          {formatPercent(loss(), l(), loss() < 0.01 ? 1 : 0)}
        </dd>
        {/* 100광년 안의 초신성·킬로노바만 잔해가 지구에 닿습니다 */}
        <Show
          when={
            source().distanceLy <= 100 &&
            (source().kind as BlastKind) !== 'grb' &&
            source().kind !== 'magnetar'
          }
        >
          <dt>{t('blast.debris')}</dt>
          <dd>
            {formatDuration(debrisArrivalYears(source().distanceLy), l())}
          </dd>
        </Show>
      </dl>
      {/* 이미 폭발한 실제 천체면 끔 */}
      <Button variant="danger" onClick={trigger} disabled={exploded()}>
        {exploded() ? t('blast.done') : t('blast.trigger')}
      </Button>
      <StatusMessage message={feedback.message()} tone={feedback.tone()} />
    </div>
  )
}
