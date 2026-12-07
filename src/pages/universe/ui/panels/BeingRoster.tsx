/**
 * 우주 대전의 한 편에 가세할 신적 존재 명단입니다: 내세운 순서대로 보여 주고 빼거나 더합니다.
 */
import { For, Show, createSignal } from 'solid-js'
import { Button, SelectField } from '@/shared/ui'
import {
  ALIGNMENT_NAME,
  BEING_BY_ID,
  ELEMENT_NAME,
  FACTION_NAME,
} from '../../model/mythic/catalog'
import type { Being } from '../../model/mythic/catalog'
import { MAX_BEINGS } from '../../model/war/combat'
import { pick, t } from '../i18n'
import { beingOptions } from './beingOptions'
import styles from './panels.module.css'

/** 진영·속성·권능·성향 한 줄 */
export const aboutBeing = (b: Being) =>
  `${t('mythic.about', {
    faction: pick(FACTION_NAME[b.faction]),
    element: pick(ELEMENT_NAME[b.element]),
    power: b.power,
  })} · ${pick(ALIGNMENT_NAME[b.alignment])}`

/**
 * 한 편에 가세할 신적 존재들: 내세운 순서대로(결투 짝도 이 순서) 보여 주고 빼거나 더함.
 * 상대 편에 선 존재는 고를 수 없고, 한 편에 MAX_BEINGS명까지
 */
export function BeingRoster(props: {
  legend: string
  /** 더할 존재를 고르는 목록의 이름 (두 편이 서로 다르게: 같은 이름의 입력이 둘이면 화면 낭독기가 구분하지 못함) */
  addLabel: string
  beings: string[]
  /** 상대 편에 선 존재 */
  taken: string[]
  // 명단이 바뀌면 새 목록을 통째로 알림 (상태는 부모가 가짐)
  onChange: (ids: string[]) => void
}) {
  // 더하려고 고른 존재 ('' = 아직 안 고름)
  const [choice, setChoice] = createSignal('')
  // 정원이 찼는지
  const full = () => props.beings.length >= MAX_BEINGS
  // 고를 수 있는 목록: 맨 위 안내 항목 + 이미 이 편이나 상대 편에 선 존재를 뺀 나머지
  const options = () => [
    { value: '', label: t('war.pickBeing') },
    ...beingOptions().filter(
      (o) => !props.beings.includes(o.value) && !props.taken.includes(o.value),
    ),
  ]
  // 고른 존재를 명단 끝에 더함
  const add = () => {
    const id = choice()
    if (!id || full()) return
    // 기존 배열에 push하지 않고 새 배열을 만들어 넘깁니다 (신호는 새 값이어야 바뀐 것을 앎)
    props.onChange([...props.beings, id])
    // 더한 뒤 선택을 비움
    setChoice('')
  }
  return (
    <fieldset class={styles.roster}>
      <legend class="label-caps">{props.legend}</legend>
      <Show
        when={props.beings.length > 0}
        // 아무도 없으면 안내 문구
        fallback={<p class={styles.small}>{t('war.noBeing')}</p>}
      >
        {/* 순서가 뜻이 있으므로(결투 짝) 순서 있는 목록 <ol> */}
        <ol class={styles.rosterList}>
          <For each={props.beings}>
            {(id) => {
              const being = () => BEING_BY_ID[id]
              return (
                <li>
                  <span class={styles.rosterText}>
                    <span>{pick(being().name)}</span>
                    <span class={styles.small}>{aboutBeing(being())}</span>
                  </span>
                  <Button
                    size="sm"
                    variant="ghost"
                    // 보이는 글자는 '빼기'뿐이라, 누구를 빼는지 이름을 넣은 접근 이름을 줍니다
                    aria-label={t('war.removeBeing', {
                      name: pick(being().name),
                    })}
                    onClick={() =>
                      // 그 존재만 뺀 새 배열
                      props.onChange(props.beings.filter((x) => x !== id))
                    }
                  >
                    {t('war.remove')}
                  </Button>
                </li>
              )
            }}
          </For>
        </ol>
      </Show>
      <Show
        when={!full()}
        // 정원이 차면 더하기 입력 대신 안내
        fallback={
          <p class={styles.small}>{t('war.beingsFull', { n: MAX_BEINGS })}</p>
        }
      >
        <div class={styles.rosterAdd}>
          <SelectField
            label={props.addLabel}
            value={choice()}
            onChange={setChoice}
            options={options()}
            // 고른 존재의 진영·속성·권능을 미리 보여 줌
            description={
              choice() ? aboutBeing(BEING_BY_ID[choice()]) : undefined
            }
          />
          <Button size="sm" onClick={add} disabled={!choice()}>
            {t('war.addBeing')}
          </Button>
        </div>
      </Show>
    </fieldset>
  )
}
