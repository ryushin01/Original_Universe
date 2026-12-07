/**
 * 문명 단계(카르다쇼프 척도) 고르기입니다. 건설 탭 맨 위에 놓입니다.
 */
import { Show, createSignal } from 'solid-js'
import { locale } from '@/shared/i18n'
import { Button, ChoiceGroup, StatusMessage } from '@/shared/ui'
import { formatNumber } from '@/shared/lib'
import {
  CIV_LEVELS,
  CIV_LEVEL_BY_ID,
  civLevel,
  wasteHeatC,
} from '../../model/world/civilization'
import type { CivLevelId } from '../../model/world/civilization'
import { world, worldActions } from '../../model/world/store'
import {
  earthTemperatureC,
  naturalWasteHeatC,
} from '../../model/world/selectors'
import { createActionMessage, pick, t } from '../i18n'
import styles from './panels.module.css'

/**
 * 문명 단계 (카르다쇼프 척도) 고르기: 단계를 올리면 그 단계의 구조물·함대가 나타나고
 * 내리면 사라짐. 지구에서 쓰는 에너지의 폐열·밤 불빛·예산도 함께 바뀜
 */
export function CivLevelPicker() {
  // 지금 언어를 읽는 함수에 짧은 이름을 붙임
  const l = locale
  // 지금 적용된 단계 (없으면 '지금')
  const current = () => civLevel(world())?.id ?? 'today'
  // 고르는 중인 단계 (적용 버튼을 눌러야 반영)
  const [choice, setChoice] = createSignal<CivLevelId>(current())
  const feedback = createActionMessage()
  const level = () => CIV_LEVEL_BY_ID[choice()]
  // 미션 중에는 바꿀 수 없음
  const inMission = () => world().mission?.status === 'running'
  // 그 단계의 폐열로 오르는 기온
  const heat = () => {
    const power = level().earthPower
    if (power) return wasteHeatC(power)
    // 자연 성장: 지금 기온에서 지구에 사는 사람들이 쓰는 에너지의 폐열
    const temp = earthTemperatureC(world())
    return temp === null ? 0 : naturalWasteHeatC(world(), temp)
  }
  const apply = () => feedback.report(worldActions.setCivLevel(choice()))
  return (
    <section aria-labelledby="civ-level-title" class={styles.panel}>
      <h3 id="civ-level-title" class={styles.caption}>
        {t('civ.title')}
      </h3>
      <p class={styles.small}>{t('civ.intro')}</p>
      <ChoiceGroup<CivLevelId>
        legend={t('civ.legend')}
        value={choice()}
        onChange={setChoice}
        columns={2}
        choices={CIV_LEVELS.map((c) => ({
          value: c.id,
          label: `${pick(c.name)} · ${formatNumber(c.k, l(), c.k < 1 ? 2 : 1)}`,
        }))}
      />
      <p class={styles.small}>{pick(level().summary)}</p>
      {/* 폐열이 눈에 띌 만큼일 때만 안내 */}
      <Show when={heat() >= 0.05}>
        <p class={styles.small}>
          {t(level().earthPower ? 'civ.heat' : 'civ.heatNatural', {
            degrees: formatNumber(heat(), l(), 1),
          })}
        </p>
      </Show>
      {/* 미션 중이거나 이미 그 단계면 끔 */}
      <Button onClick={apply} disabled={inMission() || choice() === current()}>
        {choice() === current() ? t('civ.current') : t('civ.apply')}
      </Button>
      <StatusMessage message={feedback.message()} tone={feedback.tone()} />
    </section>
  )
}
