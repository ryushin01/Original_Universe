/**
 * 현황판: 태양·지구·거주 가능 영역·문명의 수치를 보여 줍니다.
 * 수치는 모두 선택자(selectors)가 시뮬레이션 상태에서 계산합니다. 이 컴포넌트는 서식만 맡습니다.
 */
import { Show } from 'solid-js'
import { locale } from '@/shared/i18n'
import {
  formatBig,
  formatMoney,
  formatNumber,
  formatPercent,
  formatPower,
  formatSig,
  formatTemperature,
} from '@/shared/lib'
import { world } from '../../model/world/store'
import {
  bodyInsolation,
  civHeatNowC,
  civilizationPower,
  currentShower,
  earthPopulation,
  earthTemperatureC,
  habitableZoneNow,
  incomeB,
  isRemoved,
  kardashev,
  offWorldPopulation,
  sunState,
} from '../../model/world/selectors'
import { habitability } from '../../model/solar/climate'
import { formatPeople } from '../../model/world/text'
import { pick, t } from '../i18n'
import type { MessageKey } from '../i18n'
import { KardashevDetails } from './Kardashev'
import styles from './status.module.css'

// 지구 상태 → 색 클래스 (얼어붙음·불모지는 위험, 추움·더움은 주의, 거주 가능은 좋음)
const TONE: Record<string, string> = {
  frozen: styles.danger,
  cold: styles.warn,
  habitable: styles.good,
  hot: styles.warn,
  boiling: styles.danger,
  barren: styles.danger,
  molten: styles.danger,
}

/** 태양·지구·거주 가능 영역·문명 수치 */
export function StatusBoard() {
  const l = () => locale()
  // 화면에 쓸 값들. 함수로 감싸 두면 world()가 바뀔 때 이 값을 읽은 글자만 다시 계산됩니다
  const sun = () => sunState(world())
  const earthGone = () => isRemoved(world(), 'earth')
  const temp = () => earthTemperatureC(world())
  const heat = () => civHeatNowC(world())
  // 기온과 바다로 판정한 지구 상태 (지구가 없으면 우주 온도 −270°C로 봄)
  const condition = () => habitability(temp() ?? -270, world().earth.ocean)
  const zone = () => habitableZoneNow(world())
  const power = () => civilizationPower(world())
  // 카르다쇼프 값
  const k = () => kardashev(power())
  const shower = () => currentShower(world())
  return (
    <section aria-labelledby="board-title" class={styles.block}>
      <h3 id="board-title" class="sr-only">
        {t('status.board')}
      </h3>
      <div class={styles.group}>
        <p class={styles.heading}>{t('status.sun')}</p>
        <dl class={styles.list}>
          <dt>{t('status.stage')}</dt>
          <dd>
            {sun().blackHole
              ? t('stage.blackHole')
              : t(`stage.${sun().stage}` as MessageKey)}
          </dd>
          <dt>{t('status.luminosity')}</dt>
          <dd>
            {sun().blackHole
              ? '0'
              : `${formatSig(sun().luminosity, l(), 3)} L☉`}
          </dd>
          <dt>{t('status.radius')}</dt>
          <dd>{`${formatSig(sun().radius, l(), 3)} R☉`}</dd>
          <dt>{t('dossier.surface')}</dt>
          <dd>
            {sun().blackHole
              ? '—'
              : `${formatBig(Math.round(sun().temperature), l())} K`}
          </dd>
          {/* 우주적 존재가 해를 가리고 있으면 */}
          <Show when={world().solarDim >= 0.005}>
            <dt>{t('status.dim')}</dt>
            <dd class={styles.warn}>
              {t('status.dimValue', {
                percent: formatPercent(world().solarDim, l()),
              })}
            </dd>
          </Show>
        </dl>
      </div>
      <div class={styles.group}>
        <p class={styles.heading}>{t('status.earth')}</p>
        <Show
          when={!earthGone()}
          // 지구가 사라졌으면 수치 대신 알림
          fallback={<p class={styles.danger}>{t('status.gone')}</p>}
        >
          <dl class={styles.list}>
            <dt>{t('status.condition')}</dt>
            {/* 상태를 색과 글자로 함께 */}
            <dd class={TONE[condition()]}>
              {t(`habit.${condition()}` as MessageKey)}
            </dd>
            <dt>{t('status.earthTemp')}</dt>
            <dd>{formatTemperature(temp() ?? 0, l())}</dd>
            {/* 문명 폐열이 눈에 띄면 */}
            <Show when={heat() >= 0.05}>
              <dt>{t('status.wasteHeat')}</dt>
              <dd class={heat() >= 2 ? styles.warn : undefined}>
                {`+${formatNumber(heat(), l(), 1)}°C`}
              </dd>
            </Show>
            <dt>{t('status.sunlight')}</dt>
            <dd>{`${formatSig(bodyInsolation(world(), 'earth'), l(), 3)}×`}</dd>
            <dt>{t('status.ocean')}</dt>
            <dd>{formatPercent(world().earth.ocean, l())}</dd>
            <dt>{t('status.ozone')}</dt>
            <dd>{formatPercent(world().earth.ozone, l())}</dd>
            <dt>{t('status.biosphere')}</dt>
            <dd>{formatNumber(world().earth.biosphere, l())}</dd>
            {/* 유성우가 보이는 날이면 */}
            <Show when={shower()}>
              <dt>{t('status.shower')}</dt>
              <dd>
                {t('status.showerValue', {
                  name: pick(shower()!.shower.name),
                  zhr: formatSig(shower()!.zhr, l(), 2),
                })}
              </dd>
            </Show>
          </dl>
        </Show>
      </div>
      <div class={styles.group}>
        <p class={styles.heading}>{t('status.hz')}</p>
        {/* 거주 가능 영역의 안쪽~바깥쪽 경계 */}
        <p class="num">
          {sun().blackHole
            ? '—'
            : `${formatSig(zone().inner, l(), 3)} – ${formatSig(zone().outer, l(), 3)} AU`}
        </p>
      </div>
      <div class={styles.group}>
        <p class={styles.heading}>{t('status.civ')}</p>
        <dl class={styles.list}>
          <dt>{t('status.population')}</dt>
          <dd>{formatPeople(earthPopulation(world()), l())}</dd>
          <dt>{t('status.offworld')}</dt>
          <dd>{formatPeople(offWorldPopulation(world()), l())}</dd>
          <dt>{t('status.energy')}</dt>
          <dd>{power() > 0 ? `${formatPower(power(), 2)} W` : '0'}</dd>
          <dt>{t('status.kardashev')}</dt>
          <dd>{k() === null ? '—' : formatNumber(k()!, l(), 2)}</dd>
          <dt>{t('status.budget')}</dt>
          <dd>
            {formatMoney(world().budget, l())}
            <span class={styles.small}>
              {' '}
              ·{' '}
              {t('status.income', {
                amount: formatMoney(incomeB(world()), l()),
              })}
            </span>
          </dd>
          {/* 피해액이 있으면 */}
          <Show when={world().losses > 0}>
            <dt>{t('status.losses')}</dt>
            <dd class={styles.warn}>{formatMoney(world().losses, l())}</dd>
          </Show>
        </dl>
        <KardashevDetails power={power()} k={k()} />
      </div>
    </section>
  )
}
