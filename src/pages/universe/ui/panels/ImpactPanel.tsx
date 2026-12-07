/**
 * 충돌 탭: 소행성·혜성을 충돌 궤도에 올리고, 다가오는 동안 궤도를 바꿔(편향) 막아 봅니다.
 */
import { For, Show, createSignal } from 'solid-js'
import { locale } from '@/shared/i18n'
import {
  Button,
  ChoiceGroup,
  RangeField,
  SelectField,
  StatusMessage,
} from '@/shared/ui'
import { formatMoney, formatSig, formatSigned, keysOf } from '@/shared/lib'
import { BODIES } from '../../model/solar/bodies'
import type { BodyId } from '../../model/solar/bodies'
import {
  DEFLECT_METHODS,
  DIAMETER_STEPS,
  IMPACTOR_KINDS,
  IMPACT_TARGETS,
  SEVERITY_TEXT,
  WARNING_STEPS,
  impactOutcome,
} from '../../model/hazards/impact'
import type {
  DeflectMethod,
  ImpactorKind,
  WarningId,
} from '../../model/hazards/impact'
import { world, worldActions } from '../../model/world/store'
import { hasProject, isRemoved } from '../../model/world/selectors'
import { formatDuration, formatKm, formatMt } from '../../model/world/text'
import type { Impact } from '../../model/world/types'
import { bothNames, createActionMessage, pick, t } from '../i18n'
import type { MessageKey } from '../i18n'
import styles from './panels.module.css'

// 예시 버튼: 실제 사건과 비슷한 설정 (첼랴빈스크, 퉁구스카, 아포피스, 칙술루브, 슈메이커-레비 9, 달 충돌)
const PRESETS: Array<{
  key: MessageKey
  target: BodyId
  kind: ImpactorKind
  diameter: number
  warning: WarningId
}> = [
  {
    key: 'impact.preset.chelyabinsk',
    target: 'earth',
    kind: 'stony',
    diameter: 20,
    warning: 'day',
  },
  {
    key: 'impact.preset.tunguska',
    target: 'earth',
    kind: 'stony',
    diameter: 50,
    warning: 'month',
  },
  {
    key: 'impact.preset.apophis',
    target: 'earth',
    kind: 'stony',
    diameter: 340,
    warning: 'year5',
  },
  {
    key: 'impact.preset.chicxulub',
    target: 'earth',
    kind: 'stony',
    diameter: 10_000,
    warning: 'year1',
  },
  {
    key: 'impact.preset.sl9',
    target: 'jupiter',
    kind: 'comet',
    diameter: 2000,
    warning: 'month',
  },
  {
    key: 'impact.preset.moon',
    target: 'moon',
    kind: 'stony',
    diameter: 50,
    warning: 'month',
  },
]

// 다가오는 충돌체 한 개의 카드: 남은 시간, 편향 진행, 편향 임무 보내기
function IncomingCard(props: { id: number }) {
  // 편향 방법 (운동 충돌체·중력 견인선·핵폭발)
  const [method, setMethod] = createSignal<DeflectMethod>('kinetic')
  // 보낼 탐사선 수
  const [count, setCount] = createSignal(5)
  const feedback = createActionMessage()
  const l = () => locale()
  // 이 카드의 충돌체. 카드는 충돌체가 있을 때만 그려지므로 Impact라고 알려 줍니다
  const im = () => world().impacts.find((i) => i.id === props.id) as Impact
  // 이미 적용된 편향 거리의 합
  const done = () =>
    im()
      .missions.filter((m) => m.applied)
      .reduce((s, m) => s + m.missKm, 0)
  // 보낸 임무를 모두 더한 편향 거리 (아직 닿지 않은 것 포함)
  const planned = () => im().missions.reduce((s, m) => s + m.missKm, 0)
  // 필요한 거리 대비 진행률 (1을 넘지 않게)
  const ratio = () => Math.min(1, planned() / im().requiredKm)
  const spec = () => DEFLECT_METHODS[method()]
  const send = () => {
    feedback.report(worldActions.launchDeflection(im().id, method(), count()))
  }
  return (
    <li class={styles.card}>
      <div class={styles.cardHead}>
        <span class={styles.cardTitle}>{im().designation}</span>
        <span class={styles.small}>
          {t('impact.left', {
            time: formatDuration(
              Math.max(0, im().impactYear - world().year),
              l(),
            ),
            target: pick(BODIES[im().target].name),
          })}
        </span>
      </div>
      <p class={styles.small}>
        {formatKm(im().diameterM / 1000, l())} ·{' '}
        {pick(IMPACTOR_KINDS[im().kind].name)}
      </p>
      {/* 진행 막대는 장식. 같은 정보가 바로 아래 글자로 있습니다 */}
      <div class={styles.meter} aria-hidden="true">
        <span style={{ width: `${ratio() * 100}%` }} />
      </div>
      <p class={styles.small}>
        {t('impact.progress', {
          done: formatKm(done(), l()),
          need: formatKm(im().requiredKm, l()),
        })}
        {/* 아직 닿지 않은 임무가 있으면 예정 거리도 */}
        <Show when={planned() > done()}>
          {' '}
          · {t('impact.planned', { planned: formatKm(planned(), l()) })}
        </Show>
      </p>
      <SelectField
        label={t('impact.method')}
        value={method()}
        onChange={setMethod}
        options={keysOf(DEFLECT_METHODS).map((m) => ({
          value: m,
          label: pick(DEFLECT_METHODS[m].name),
        }))}
        description={pick(spec().note)}
      />
      <div class={styles.row}>
        <label class={styles.field}>
          <span class="label-caps">{t('impact.count')}</span>
          <input
            type="number"
            min="1"
            max="20"
            step="1"
            value={count()}
            // 탐사선은 한 대 단위 (1.5대처럼 소수는 반올림), 1~20대로 제한. 숫자가 아니면 1
            onInput={(e) =>
              setCount(
                Math.min(
                  20,
                  Math.max(1, Math.round(Number(e.currentTarget.value)) || 1),
                ),
              )
            }
            class={styles.number}
          />
        </label>
        <Button size="sm" variant="primary" onClick={send}>
          {t('impact.send')}
        </Button>
      </div>
      <p class={styles.small}>
        {t('impact.cost', {
          cost: formatMoney(spec().costB * count(), l()),
          years: spec().travelYears,
        })}
      </p>
      <StatusMessage message={feedback.message()} tone={feedback.tone()} />
    </li>
  )
}

/** 소행성·혜성 충돌과 궤도 편향 */
export function ImpactPanel() {
  // 충돌할 천체, 충돌체 종류, 지름(단계 번호), 경고 기간
  const [target, setTarget] = createSignal<BodyId>('earth')
  const [kind, setKind] = createSignal<ImpactorKind>('stony')
  const [diameterIndex, setDiameterIndex] = createSignal(5)
  const [warning, setWarning] = createSignal<WarningId>('year5')
  const feedback = createActionMessage()
  const l = () => locale()
  // 단계 번호 → 지름(m). 슬라이더는 고른 간격의 숫자만 다루므로 단계 표를 거칩니다
  const diameter = () => DIAMETER_STEPS[diameterIndex()]
  // 지금 설정으로 충돌했을 때의 결과 (에너지, 크레이터, 피해 단계)
  const outcome = () => impactOutcome(target(), kind(), diameter())
  // 다가오는 충돌체
  const incoming = () => world().impacts.filter((i) => i.status === 'incoming')

  // 예시 버튼을 누르면 네 값을 한꺼번에 맞춤. (typeof PRESETS)[number]는 "배열의 항목 하나"의 타입
  const applyPreset = (preset: (typeof PRESETS)[number]) => {
    setTarget(preset.target)
    setKind(preset.kind)
    setDiameterIndex(
      Math.max(
        0,
        DIAMETER_STEPS.indexOf(
          preset.diameter as (typeof DIAMETER_STEPS)[number],
        ),
      ),
    )
    setWarning(preset.warning)
  }

  const launch = () => {
    // 경고 기간 id → 년 수
    const years = WARNING_STEPS.find((w) => w.id === warning())!.years
    feedback.report(
      worldActions.launchImpact({
        target: target(),
        kind: kind(),
        diameterM: diameter(),
        warningYears: years,
      }),
    )
  }

  return (
    <div class={styles.panel}>
      <p class={styles.intro}>{t('impact.intro')}</p>
      <div>
        <p class={styles.caption}>{t('impact.presets')}</p>
        <div class={styles.presets}>
          <For each={PRESETS}>
            {(preset) => (
              <Button size="sm" onClick={() => applyPreset(preset)}>
                {t(preset.key)}
              </Button>
            )}
          </For>
        </div>
      </div>
      <SelectField
        label={t('impact.target')}
        value={target()}
        onChange={setTarget}
        options={IMPACT_TARGETS.map((id) => ({
          value: id,
          label: bothNames(BODIES[id].name),
          // 사라진 천체는 고를 수 없음
          disabled: isRemoved(world(), id),
        }))}
      />
      <ChoiceGroup<ImpactorKind>
        legend={t('impact.kind')}
        value={kind()}
        onChange={setKind}
        columns={3}
        choices={keysOf(IMPACTOR_KINDS).map((k) => ({
          value: k,
          label: pick(IMPACTOR_KINDS[k].name),
          hint:
            l() === 'ko'
              ? `초속 ${IMPACTOR_KINDS[k].speedKms}km`
              : `${IMPACTOR_KINDS[k].speedKms} km/s`,
        }))}
      />
      <RangeField
        label={t('impact.diameter')}
        min={0}
        max={DIAMETER_STEPS.length - 1}
        value={diameterIndex()}
        valueText={formatKm(diameter() / 1000, l())}
        onInput={setDiameterIndex}
      />
      <ChoiceGroup<WarningId>
        legend={t('impact.warning')}
        value={warning()}
        onChange={setWarning}
        columns={3}
        choices={WARNING_STEPS.map((w) => ({
          value: w.id,
          label: t(`warning.${w.id}` as MessageKey),
        }))}
      />
      <dl class={styles.preview} aria-label={t('impact.preview')}>
        <dt>{t('impact.energy')}</dt>
        <dd>{formatMt(outcome().energyMt, l())}</dd>
        <dt>{t('impact.speed')}</dt>
        <dd>
          {l() === 'ko'
            ? `초속 ${formatSig(outcome().speedKms, l(), 3)}km`
            : `${formatSig(outcome().speedKms, l(), 3)} km/s`}
        </dd>
        {/* 대기에서 터지는 경우 */}
        <Show when={outcome().airburst}>
          <dt>{t('impact.airburst')}</dt>
          <dd>✓</dd>
        </Show>
        {/* 크레이터가 생기는 경우 */}
        <Show when={outcome().craterKm !== null}>
          <dt>{t('impact.crater')}</dt>
          <dd>{formatKm(outcome().craterKm!, l())}</dd>
        </Show>
        {/* 가스 행성의 대기 흔적 */}
        <Show when={outcome().scarKm !== null}>
          <dt>{t('impact.scar')}</dt>
          <dd>{formatKm(outcome().scarKm!, l())}</dd>
        </Show>
        {/* 피해 단계와 충돌 겨울은 지구일 때만 */}
        <Show when={target() === 'earth'}>
          <dt>{t('impact.severity')}</dt>
          <dd
            class={
              outcome().severity >= 5
                ? styles.danger
                : outcome().severity >= 3
                  ? styles.warn
                  : ''
            }
          >
            {pick(SEVERITY_TEXT[outcome().severity])}
          </dd>
          <Show when={outcome().coolingC < 0}>
            <dt>{t('impact.cooling')}</dt>
            <dd>{formatSigned(outcome().coolingC, l())}°C</dd>
          </Show>
        </Show>
      </dl>
      <Button variant="danger" onClick={launch}>
        {t('impact.launch')}
      </Button>
      <StatusMessage message={feedback.message()} tone={feedback.tone()} />
      {/* 행성 방어망이 있으면 알림 */}
      <Show when={hasProject(world(), 'defense-net')}>
        <p class={`${styles.small} ${styles.good}`}>{t('impact.netOn')}</p>
      </Show>
      <section aria-labelledby="incoming-title" class={styles.panel}>
        <h3 id="incoming-title" class={styles.caption}>
          {t('impact.incoming')}
        </h3>
        <Show
          when={incoming().length > 0}
          fallback={<p class={styles.small}>{t('impact.none')}</p>}
        >
          <ul class={styles.cards}>
            {/* id(숫자)로 그려야 상태가 바뀌어도 카드가 다시 만들어지지 않습니다 (카드 안의 입력값이 남음) */}
            <For each={incoming().map((i) => i.id)}>
              {(id) => <IncomingCard id={id} />}
            </For>
          </ul>
        </Show>
      </section>
    </div>
  )
}
