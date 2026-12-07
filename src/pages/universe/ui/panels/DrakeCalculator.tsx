/**
 * 드레이크 방정식 계산기입니다. 건설 탭의 문명 단계 아래에 놓입니다.
 * 일곱 값을 슬라이더로 바꾸면 우리 은하에서 지금 교신할 수 있는 문명의 수와,
 * 그 문명들이 은하 원반에 고르게 있다면 가장 가까운 이웃까지의 거리를 바로 보여 줍니다.
 * 시뮬레이션 상태(WorldState)는 바꾸지 않는 혼자 도는 계산기라 신호만 씁니다.
 */
import { For, createSignal } from 'solid-js'
import { locale } from '@/shared/i18n'
import { Button, RangeField } from '@/shared/ui'
import { formatBig, formatNumber, formatPower, keysOf } from '@/shared/lib'
import {
  DRAKE_PRESETS,
  DRAKE_PRESET_NAME,
  drakeCount,
  nearestNeighbourLy,
} from '../../model/galaxy/drake'
import type { DrakeInput, DrakePresetId } from '../../model/galaxy/drake'
import { pick, t } from '../i18n'
import styles from './panels.module.css'

// 비율(생명·지성·교신)과 수명은 몇 자릿수씩 달라지므로 슬라이더에는 지수(10의 몇 제곱)를 둡니다
const toExponent = (value: number) => Math.log10(value)
const fromExponent = (exponent: number) => 10 ** exponent

/** 드레이크 방정식 계산기 */
export function DrakeCalculator() {
  const l = locale
  // 처음 값은 1961년 드레이크가 쓴 값
  const start = DRAKE_PRESETS.drake1961
  const [starFormation, setStarFormation] = createSignal(start.starFormation)
  const [planetFraction, setPlanetFraction] = createSignal(start.planetFraction)
  const [habitable, setHabitable] = createSignal(start.habitablePerSystem)
  // 아래 넷은 지수로 기억 (예: −2는 0.01)
  const [life, setLife] = createSignal(toExponent(start.lifeFraction))
  const [intelligence, setIntelligence] = createSignal(
    toExponent(start.intelligenceFraction),
  )
  const [communication, setCommunication] = createSignal(
    toExponent(start.communicationFraction),
  )
  const [lifetime, setLifetime] = createSignal(toExponent(start.lifetimeYears))

  // 지금 슬라이더 값으로 만든 입력 (신호를 읽으므로 값이 바뀔 때마다 다시 계산됨)
  const input = (): DrakeInput => ({
    starFormation: starFormation(),
    planetFraction: planetFraction(),
    habitablePerSystem: habitable(),
    lifeFraction: fromExponent(life()),
    intelligenceFraction: fromExponent(intelligence()),
    communicationFraction: fromExponent(communication()),
    lifetimeYears: fromExponent(lifetime()),
  })
  const count = () => drakeCount(input())
  const spacing = () => nearestNeighbourLy(count())

  /** 미리 정한 가정으로 슬라이더를 모두 맞춤 */
  const usePreset = (id: DrakePresetId) => {
    const p = DRAKE_PRESETS[id]
    setStarFormation(p.starFormation)
    setPlanetFraction(p.planetFraction)
    setHabitable(p.habitablePerSystem)
    setLife(toExponent(p.lifeFraction))
    setIntelligence(toExponent(p.intelligenceFraction))
    setCommunication(toExponent(p.communicationFraction))
    setLifetime(toExponent(p.lifetimeYears))
  }

  // 0~1 비율을 퍼센트 글자로 (0.5 → 50%)
  const percent = (value: number) => `${formatNumber(value * 100, l(), 0)}%`
  // 지수 슬라이더의 값 글자: 1 이상이면 그대로, 작으면 10의 거듭제곱 꼴
  const fraction = (exponent: number) =>
    exponent >= 0 ? '1' : formatPower(fromExponent(exponent), 2)

  return (
    <section aria-labelledby="drake-title" class={styles.panel}>
      <h3 id="drake-title" class={styles.caption}>
        {t('drake.title')}
      </h3>
      <p class={styles.small}>{t('drake.intro')}</p>
      {/* 가정 고르기: 누르면 일곱 값을 한꺼번에 바꿈 */}
      <div class={styles.presets}>
        <For each={keysOf(DRAKE_PRESETS)}>
          {(id) => (
            <Button size="sm" onClick={() => usePreset(id)}>
              {pick(DRAKE_PRESET_NAME[id])}
            </Button>
          )}
        </For>
      </div>
      <RangeField
        label={t('drake.starFormation')}
        min={0.5}
        max={20}
        step={0.5}
        value={starFormation()}
        valueText={t('drake.perYear', {
          n: formatNumber(starFormation(), l(), 1),
        })}
        onInput={setStarFormation}
      />
      <RangeField
        label={t('drake.planetFraction')}
        min={0}
        max={1}
        step={0.05}
        value={planetFraction()}
        valueText={percent(planetFraction())}
        onInput={setPlanetFraction}
      />
      <RangeField
        label={t('drake.habitable')}
        min={0}
        max={3}
        step={0.1}
        value={habitable()}
        valueText={formatNumber(habitable(), l(), 1)}
        onInput={setHabitable}
      />
      <RangeField
        label={t('drake.life')}
        min={-6}
        max={0}
        step={0.5}
        value={life()}
        valueText={fraction(life())}
        onInput={setLife}
      />
      <RangeField
        label={t('drake.intelligence')}
        min={-6}
        max={0}
        step={0.5}
        value={intelligence()}
        valueText={fraction(intelligence())}
        onInput={setIntelligence}
      />
      <RangeField
        label={t('drake.communication')}
        min={-6}
        max={0}
        step={0.5}
        value={communication()}
        valueText={fraction(communication())}
        onInput={setCommunication}
      />
      <RangeField
        label={t('drake.lifetime')}
        min={1}
        max={9}
        step={0.5}
        value={lifetime()}
        valueText={t('common.years', {
          n: formatBig(fromExponent(lifetime()), l(), 2),
        })}
        onInput={setLifetime}
      />
      {/* 결과: 슬라이더를 움직이는 동안 계속 바뀌므로 알림 영역이 아니라 설명 목록으로 둠 */}
      <dl class={styles.preview}>
        <dt>{t('drake.count')}</dt>
        <dd>
          {count() < 0.01
            ? t('drake.fewer')
            : formatBig(count(), l(), count() < 10 ? 2 : 3)}
        </dd>
        <dt>{t('drake.neighbour')}</dt>
        <dd>
          {spacing() === null
            ? t('drake.alone')
            : t('drake.distance', { ly: formatBig(spacing() ?? 0, l(), 2) })}
        </dd>
      </dl>
      <p class={styles.small}>{t('drake.note')}</p>
    </section>
  )
}
