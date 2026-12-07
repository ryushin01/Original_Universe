/**
 * 태양 폭풍(코로나 질량 방출) 탭: 등급과 방향을 골라 일으키고, 지구에 닿을 때와 피해를 미리 봅니다.
 */
import { For, Show, createSignal } from 'solid-js'
import { locale } from '@/shared/i18n'
import { Button, ChoiceGroup, SelectField, StatusMessage } from '@/shared/ui'
import { formatMoney, formatPercent, formatSig, keysOf } from '@/shared/lib'
import { BODIES } from '../../model/solar/bodies'
import type { BodyId } from '../../model/solar/bodies'
import { STORM_CLASSES, stormMitigation } from '../../model/hazards/storm'
import type { StormClass } from '../../model/hazards/storm'
import { world, worldActions } from '../../model/world/store'
import { makeStorm } from '../../model/world/factory'
import { hasProject, stormFrontAu } from '../../model/world/selectors'
import { formatDuration } from '../../model/world/text'
import { createActionMessage, pick, t } from '../i18n'
import styles from './panels.module.css'

// 폭풍을 보낼 방향 (random은 무작위)
const TARGETS: Array<BodyId | 'random'> = [
  'earth',
  'mars',
  'jupiter',
  'saturn',
  'random',
]

/** 태양 폭풍 (코로나 질량 방출) */
export function StormPanel() {
  // 고른 등급. createSignal<타입>(처음 값)처럼 타입을 적어 주면 그 타입만 넣을 수 있습니다
  const [cls, setCls] = createSignal<StormClass>('carrington')
  // 고른 방향
  const [target, setTarget] = createSignal<BodyId | 'random'>('earth')
  // 조작 결과 안내 (성공·실패 문구와 모양)
  const feedback = createActionMessage()
  // 지금 언어 (서식 함수에 넘김)
  const l = () => locale()
  // 고른 등급의 자료 (속도, 원뿔 각, 피해)
  const spec = () => STORM_CLASSES[cls()]
  // 대비 정도: 경보 위성과 전력망 보호 장치를 지었으면 피해가 줄어듭니다
  const mitigation = () =>
    stormMitigation(
      hasProject(world(), 'sentinel'),
      hasProject(world(), 'grid-shield'),
    )
  // 실제로 일으킬 때와 같은 계산으로 미리 봅니다: 다른 행성을 겨눠도 원뿔 안에 지구가 들 수 있음
  const earthHit = () =>
    makeStorm(world(), cls(), target()).hits.find((h) => h.body === 'earth')
  // 진행 중인 폭풍: 앞면이 태양을 떠났고 아직 그리는 범위(45 AU) 안에 있는 것
  const active = () =>
    world().storms.filter((s) => {
      const r = stormFrontAu(s, world().year, STORM_CLASSES[s.cls].speedKms)
      return r > 0 && r < 45
    })
  // 폭풍을 일으키고 결과를 안내에 띄움
  const launch = () => {
    feedback.report(worldActions.launchStorm(cls(), target()))
  }

  return (
    <div class={styles.panel}>
      <p class={styles.intro}>{t('storm.intro')}</p>
      {/* 컴포넌트에도 <타입>을 적을 수 있습니다 (제네릭 컴포넌트) */}
      <ChoiceGroup<StormClass>
        legend={t('storm.class')}
        value={cls()}
        onChange={setCls}
        columns={2}
        // 등급 표의 키를 돌며 선택지를 만듦
        choices={keysOf(STORM_CLASSES).map((c) => ({
          value: c,
          label: pick(STORM_CLASSES[c].name),
          hint: pick(STORM_CLASSES[c].note),
        }))}
      />
      <SelectField
        label={t('storm.direction')}
        value={target()}
        onChange={setTarget}
        options={TARGETS.map((id) => ({
          value: id,
          label: id === 'random' ? t('storm.random') : pick(BODIES[id].name),
        }))}
      />
      {/* 미리보기는 설명 목록 <dl>: 항목 이름 <dt>와 값 <dd>의 짝 */}
      <dl class={styles.preview}>
        <dt>{t('storm.arrival')}</dt>
        <dd>
          {earthHit()
            ? formatDuration(earthHit()!.year - world().year, l())
            : t('storm.miss')}
        </dd>
        <dt>{t('storm.damage')}</dt>
        <dd
          // 피해가 크면 위험 색. 색과 함께 금액 글자가 있으므로 색만으로 알리는 것이 아닙니다
          class={
            earthHit() && spec().earthLossB * (1 - mitigation()) >= 100
              ? styles.danger
              : ''
          }
        >
          {earthHit()
            ? formatMoney(spec().earthLossB * (1 - mitigation()), l())
            : '—'}
        </dd>
        <dt>{t('storm.ready')}</dt>
        <dd>
          {t('storm.readyValue', { percent: formatPercent(mitigation(), l()) })}
        </dd>
      </dl>
      <Button variant="danger" onClick={launch}>
        {t('storm.launch')}
      </Button>
      <StatusMessage message={feedback.message()} tone={feedback.tone()} />
      <Show when={active().length > 0}>
        <section aria-labelledby="storm-active-title" class={styles.panel}>
          <h3 id="storm-active-title" class={styles.caption}>
            {t('storm.active')}
          </h3>
          <ul class={styles.cards}>
            {/* 객체가 아니라 id로 그립니다. 상태가 갱신될 때마다 폭풍 객체가 새로 만들어져도 id가 같으면 항목을 다시 만들지 않습니다 */}
            <For each={active().map((s) => s.id)}>
              {(id) => {
                // 그 id의 지금 폭풍
                const storm = () => world().storms.find((s) => s.id === id)
                return (
                  // 그사이 사라졌으면 그리지 않음
                  <Show when={storm()}>
                    {(s) => (
                      <li class={styles.small}>
                        {t('storm.front', {
                          name: pick(STORM_CLASSES[s().cls].name),
                          au: formatSig(
                            stormFrontAu(
                              s(),
                              world().year,
                              STORM_CLASSES[s().cls].speedKms,
                            ),
                            l(),
                            2,
                          ),
                        })}
                      </li>
                    )}
                  </Show>
                )
              }}
            </For>
          </ul>
        </section>
      </Show>
    </div>
  )
}
