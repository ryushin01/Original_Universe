/**
 * 시나리오 비교: 브라우저에 저장한 상태 두 개를 골라 기온·인구·예산을 나란히 보여 줍니다.
 * 저장본은 압축한 스냅샷이라, 비교할 때 fromSnapshot으로 시뮬레이션 상태를 다시 만들고
 * 상태판(StatusBoard)과 같은 선택자로 값을 계산합니다. 그래서 상태판과 숫자가 늘 같습니다.
 */
import { For, createMemo, createSignal } from 'solid-js'
import { locale } from '@/shared/i18n'
import { formatMoney, formatTemperature } from '@/shared/lib'
import { SelectField } from '@/shared/ui'
import { fromSnapshot } from '../../model/world/snapshot'
import type { Snapshot } from '../../model/world/snapshot'
import { earthPopulation, earthTemperatureC } from '../../model/world/selectors'
import { formatPeople, formatSimDate } from '../../model/world/text'
import type { WorldState } from '../../model/world/types'
import type { Locale } from '@/shared/i18n'
import { t } from '../i18n'
import type { MessageKey } from '../i18n'
import styles from './status.module.css'

/** 비교할 저장본 (ScenarioShare의 저장 목록 항목과 같은 모양) */
export interface ComparableSave {
  name: string
  snapshot: Snapshot
}

// 표의 줄: 이름(문구 키)과 상태에서 글자를 만드는 함수
const ROWS: Array<{
  key: MessageKey
  value: (s: WorldState, l: Locale) => string
}> = [
  { key: 'compare.date', value: (s, l) => formatSimDate(s.year, l) },
  {
    key: 'status.earthTemp',
    // 지구가 없어진 상태면 기온이 없으므로 줄표로
    value: (s, l) => {
      const c = earthTemperatureC(s)
      return c === null ? '—' : formatTemperature(c, l)
    },
  },
  {
    key: 'status.population',
    value: (s, l) => formatPeople(earthPopulation(s), l),
  },
  { key: 'status.budget', value: (s, l) => formatMoney(s.budget, l) },
  { key: 'status.losses', value: (s, l) => formatMoney(s.losses, l) },
]

/** 저장본 두 개를 나란히 (저장본이 두 개 이상일 때만 그림) */
export function ScenarioCompare(props: { saves: ComparableSave[] }) {
  // 고른 저장본의 자리 번호. 문자열로 두는 것은 <select>의 값이 문자열이기 때문입니다
  const [a, setA] = createSignal('0')
  const [b, setB] = createSignal('1')
  // 저장본을 지워 자리가 사라지면 첫·둘째 저장본으로 돌아감
  const pickSave = (index: string, fallback: number) =>
    props.saves[Number(index)] ?? props.saves[fallback]
  // 스냅샷을 상태로 되돌리는 일은 고른 저장본이 바뀔 때만 (언어를 바꿔도 다시 하지 않음)
  const left = createMemo(() => fromSnapshot(pickSave(a(), 0).snapshot))
  const right = createMemo(() => fromSnapshot(pickSave(b(), 1).snapshot))
  const options = () =>
    props.saves.map((s, i) => ({ value: String(i), label: s.name }))

  return (
    <section aria-labelledby="compare-title" class={styles.compare}>
      <h4 id="compare-title" class={styles.heading}>
        {t('compare.title')}
      </h4>
      <div class={styles.compareSelects}>
        <SelectField
          label={t('compare.a')}
          value={a()}
          options={options()}
          onChange={setA}
        />
        <SelectField
          label={t('compare.b')}
          value={b()}
          options={options()}
          onChange={setB}
        />
      </div>
      <table class={styles.compareTable}>
        <thead>
          <tr>
            <th scope="col">{t('compare.metric')}</th>
            <th scope="col">{pickSave(a(), 0).name}</th>
            <th scope="col">{pickSave(b(), 1).name}</th>
          </tr>
        </thead>
        <tbody>
          <For each={ROWS}>
            {(row) => (
              <tr>
                <th scope="row">{t(row.key)}</th>
                <td class="num">{row.value(left(), locale())}</td>
                <td class="num">{row.value(right(), locale())}</td>
              </tr>
            )}
          </For>
        </tbody>
      </table>
    </section>
  )
}
