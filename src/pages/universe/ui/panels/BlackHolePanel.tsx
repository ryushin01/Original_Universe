/**
 * 블랙홀 탭: 블랙홀·떠돌이 별의 근접 통과와 '태양이 블랙홀이 된다면' 사고 실험.
 */
import { Show, createSignal } from 'solid-js'
import { both, locale } from '@/shared/i18n'
import { Button, ChoiceGroup, RangeField, StatusMessage } from '@/shared/ui'
import { formatSig, length, keysOf } from '@/shared/lib'
import {
  FLYBY_PRESETS,
  INTRUDERS,
  approachYears,
  nbodyZone,
  stellarEngineShiftAu,
  tidalRadiusAu,
} from '../../model/hazards/flyby'
import type { IntruderKind } from '../../model/hazards/flyby'
import { viewActions } from '../../model/view'
import { world, worldActions } from '../../model/world/store'
import {
  activeFlyby,
  hasProject,
  intruderPositionAu,
} from '../../model/world/selectors'
import { formatDuration } from '../../model/world/text'
import { bothNames, createActionMessage, pick, t } from '../i18n'
import type { MessageKey } from '../i18n'
import styles from './panels.module.css'

/** 슬라이더 값 → 가까울 때 거리: 0.3 AU ~ 2만 AU (로그 눈금). 범위가 몇 자릿수에 걸쳐 있어 로그로 나눕니다 */
const closestFrom = (v: number) => Number((0.3 * 10 ** (v / 25)).toPrecision(2))
// 거리 → 슬라이더 값 (위의 반대)
const sliderFrom = (au: number) => Math.round(25 * Math.log10(au / 0.3))

/** 블랙홀·떠돌이 별의 근접 통과와 ‘태양이 블랙홀이 된다면’ 사고 실험 */
export function BlackHolePanel() {
  // 고른 예시 ('custom'이면 직접 설정)
  const [presetId, setPresetId] = createSignal<string>('black-hole')
  // 처음 예시의 값으로 입력들을 채움
  const preset0 = FLYBY_PRESETS.find((p) => p.id === 'black-hole')!
  // 침입 천체의 종류·질량·가장 가까울 때 거리·속도·궤도 기울기
  const [kind, setKind] = createSignal<IntruderKind>(preset0.kind)
  const [mass, setMass] = createSignal(preset0.massSun)
  const [closest, setClosest] = createSignal(preset0.closestAu)
  const [speed, setSpeed] = createSignal(preset0.speedKms)
  const [inclination, setInclination] = createSignal(preset0.inclination)
  const feedback = createActionMessage()
  const l = () => locale()
  const preset = () => FLYBY_PRESETS.find((p) => p.id === presetId())

  // 예시를 고르면 그 값으로 입력을 모두 맞춤
  const choosePreset = (id: string) => {
    setPresetId(id)
    const p = FLYBY_PRESETS.find((x) => x.id === id)
    if (!p) return
    setKind(p.kind)
    setMass(p.massSun)
    setClosest(p.closestAu)
    setSpeed(p.speedKms)
    setInclination(p.inclination)
  }

  const custom = () => presetId() === 'custom'
  // 도착까지 걸리는 시간. ??는 왼쪽이 없을 때만 오른쪽을 계산합니다
  const lead = () =>
    preset()?.leadYears ??
    (nbodyZone(closest()) !== null ? approachYears(closest(), speed()) : 1e5)
  // 항성 엔진을 지었으면 그동안 태양계를 옮겨 피한 거리
  const engineShift = () =>
    hasProject(world(), 'stellar-engine') ? stellarEngineShiftAu(lead()) : 0
  // 진행 중인 근접 통과
  const active = () => activeFlyby(world())

  const launch = () => {
    const p = preset()
    const spec = INTRUDERS[kind()]
    // 예시면 그 이름, 직접 설정이면 '종류 (거리)'로 두 언어 이름을 만듦
    const name =
      p && !custom()
        ? p.name
        : both(
            `${spec.name.ko} (${formatSig(closest(), 'ko', 2)} AU)`,
            `${spec.name.en} (${formatSig(closest(), 'en', 2)} AU)`,
          )
    const result = worldActions.launchFlyby({
      presetId: custom() ? null : presetId(),
      kind: kind(),
      massSun: custom() ? spec.massSun : mass(),
      closestAu: closest(),
      speedKms: speed(),
      inclination: inclination(),
      longitude: p && !custom() ? p.longitude : 90,
      leadYears: p && !custom() ? p.leadYears : undefined,
      name,
    })
    feedback.report(result)
  }

  // 사고 실험 켜고 끄기
  const thought = () => {
    feedback.report(worldActions.setSunBlackHole(!world().sunBlackHole))
  }

  return (
    <div class={styles.panel}>
      <p class={styles.intro}>{t('hole.intro')}</p>
      <section aria-labelledby="hole-thought-title" class={styles.card}>
        <h3 id="hole-thought-title" class={styles.caption}>
          {t('hole.thought')}
        </h3>
        <p class={styles.small}>{t('hole.thoughtText')}</p>
        <Button
          variant={world().sunBlackHole ? 'primary' : 'danger'}
          size="sm"
          onClick={thought}
        >
          {world().sunBlackHole ? t('hole.restore') : t('hole.makeHole')}
        </Button>
      </section>
      <ChoiceGroup<string>
        legend={t('hole.flyby')}
        value={presetId()}
        onChange={choosePreset}
        columns={2}
        // 예시들 + '직접 설정'
        choices={[
          ...FLYBY_PRESETS.map((p) => ({
            value: p.id,
            label: bothNames(p.name),
          })),
          { value: 'custom', label: t('hole.custom') },
        ]}
      />
      <Show when={preset()}>
        <p class={styles.small}>{pick(preset()!.note)}</p>
      </Show>
      {/* 직접 설정일 때만 세부 입력 */}
      <Show when={custom()}>
        <ChoiceGroup<IntruderKind>
          legend={t('hole.kind')}
          value={kind()}
          onChange={setKind}
          columns={2}
          choices={keysOf(INTRUDERS).map((k) => ({
            value: k,
            label: bothNames(INTRUDERS[k].name),
          }))}
        />
        <RangeField
          label={t('hole.closest')}
          min={0}
          max={sliderFrom(20_000)}
          value={sliderFrom(closest())}
          valueText={`${formatSig(closest(), l(), 2)} AU`}
          onInput={(v) => setClosest(closestFrom(v))}
        />
        <RangeField
          label={t('hole.speed')}
          min={5}
          max={80}
          value={speed()}
          valueText={l() === 'ko' ? `초속 ${speed()}km` : `${speed()} km/s`}
          onInput={setSpeed}
        />
        <RangeField
          label={t('hole.inclination')}
          min={0}
          max={90}
          step={5}
          value={inclination()}
          valueText={`${inclination()}°`}
          onInput={setInclination}
        />
      </Show>
      <dl class={styles.preview}>
        <dt>{t('hole.when')}</dt>
        <dd>{formatDuration(lead(), l())}</dd>
        <dt>{t('hole.method')}</dt>
        <dd>
          {/* 가까이 지나가면 행성 궤도를 직접 적분(N체), 멀면 혜성 소나기만 */}
          {nbodyZone(closest() + engineShift()) !== null
            ? t('hole.nbody')
            : t('hole.shower')}
        </dd>
        {/* 블랙홀이면 지구가 찢기는 거리(조석 반지름) */}
        <Show when={INTRUDERS[kind()].blackHole}>
          <dt>{t('hole.tidal')}</dt>
          <dd>{`${formatSig(tidalRadiusAu(6371, 1, custom() ? INTRUDERS[kind()].massSun : mass()), l(), 2)} AU`}</dd>
        </Show>
      </dl>
      <Button variant="danger" onClick={launch}>
        {t('hole.launch')}
      </Button>
      <StatusMessage message={feedback.message()} tone={feedback.tone()} />
      <Show when={active()}>
        {(f) => (
          <>
            <p class={styles.small}>
              {t('hole.status', {
                name: pick(f().name),
                au: formatSig(length(intruderPositionAu(world(), f())), l(), 3),
              })}{' '}
              <span class={styles.tag}>
                {t(`hole.phase.${f().phase}` as MessageKey)}
              </span>
            </p>
            {/* 3D에서 눌러 고르는 것과 같은 동작을 키보드로도 할 수 있게 한 버튼 */}
            <Button
              size="sm"
              variant="ghost"
              onClick={() => viewActions.select('intruder')}
            >
              {t('hole.follow')}
            </Button>
          </>
        )}
      </Show>
    </div>
  )
}
