/**
 * 우주적 존재 탭(신화 모드): 존재를 불러내 싸우게 하면 그 격돌이 우주적 재해를 일으킵니다.
 */
import { For, Show, createSignal } from 'solid-js'
import { locale } from '@/shared/i18n'
import type { Locale } from '@/shared/i18n'
import { Button, ChoiceGroup, SelectField, StatusMessage } from '@/shared/ui'
import { formatPercent } from '@/shared/lib'
import {
  ALIGNMENT_NAME,
  BEINGS,
  BEING_BY_ID,
  CALAMITIES,
  ELEMENT_NAME,
  FACTION_NAME,
  SITES,
  SITE_BY_ID,
} from '../../model/mythic/catalog'
import type { Being, SiteId } from '../../model/mythic/catalog'
import {
  areRivals,
  battleDays,
  favoured,
  possibleCalamities,
  winChance,
} from '../../model/mythic/combat'
import { viewActions } from '../../model/view'
import { world, worldActions } from '../../model/world/store'
import {
  aftermathPreview,
  battleOf,
  ragingBattles,
} from '../../model/world/mythic'
import { formatDuration, josa, nameOf } from '../../model/world/text'
import { createActionMessage, pick, t } from '../i18n'
import { createLore } from '../mythicLore'
import type { MessageKey } from '../i18n'
import { beingOptions } from './beingOptions'
import styles from './panels.module.css'

// 맞설 존재 선택 상자의 id (강림한 존재에게 '맞서기'를 누르면 이리로 초점을 옮김)
const RIVAL_SELECT_ID = 'mythic-rival'

// '○○이/가'. 한국어는 받침에 따라 조사가 달라 josa()로 붙입니다
const who = (being: Being, l: Locale) =>
  l === 'ko' ? josa(being.name.ko, '이가') : being.name.en

/** 이긴 쪽이 남길 일 (삼킴이면 천체 이름까지) */
function aftermathText(being: Being, site: SiteId, l: Locale): string {
  const { calamity, victim } = aftermathPreview(world(), being, site)
  const result = victim
    ? t('mythic.devours', {
        body: l === 'ko' ? josa(nameOf(victim, l), '을를') : nameOf(victim, l),
      })
    : pick(CALAMITIES[calamity].name)
  return t('mythic.ifWins', { who: who(being, l), result })
}

/** 일어날 수 있는 재해 이름 (어느 쪽이 먼저 공격하든) */
const calamityList = (a: Being, b: Being | null) =>
  possibleCalamities(a, b)
    .map((c) => pick(CALAMITIES[c].name))
    .join(', ')

/** 진행 중인 격돌·강림 한 개 */
function ActiveCard(props: {
  id: number
  onAnswer: (beingId: string) => void
}) {
  const l = () => locale()
  // 이 카드의 격돌 (끝나서 사라졌으면 undefined)
  const battle = () => world().battles.find((b) => b.id === props.id)
  return (
    <Show when={battle()}>
      {(b) => {
        // 불러낸 존재와 맞선 존재 (홀로 강림했으면 null)
        const a = () => BEING_BY_ID[b().a]
        const rival = () => (b().b ? BEING_BY_ID[b().b!] : null)
        // 진행률 0~1. 분모가 0이 되지 않게 아주 작은 값으로 받칩니다
        const progress = () =>
          Math.min(
            1,
            Math.max(
              0,
              (world().year - b().startYear) /
                Math.max(1e-9, b().endYear - b().startYear),
            ),
          )
        return (
          <li class={styles.card}>
            <div class={styles.cardHead}>
              <span class={styles.cardTitle}>
                {rival()
                  ? t('mythic.vs', {
                      a: pick(a().name),
                      b: pick(rival()!.name),
                    })
                  : t('mythic.descent', { name: pick(a().name) })}
              </span>
              <span class={styles.tag}>
                {rival() ? t('mythic.matchup') : t('mythic.countdown')}
              </span>
            </div>
            <p class={styles.small}>
              {t('mythic.left', {
                site: pick(SITE_BY_ID[b().site].name),
                time: formatDuration(
                  Math.max(0, b().endYear - world().year),
                  l(),
                ),
              })}
            </p>
            <div class={styles.meter} aria-hidden="true">
              <span style={{ width: `${progress() * 100}%` }} />
            </div>
            <div class={styles.row}>
              <Button
                size="sm"
                variant="ghost"
                // 3D에서 그 존재를 따라가기
                onClick={() => viewActions.selectIn('solar', `being:${a().id}`)}
              >
                {t('mythic.follow', { name: pick(a().name) })}
              </Button>
              <Show when={rival()}>
                {(r) => (
                  <Button
                    size="sm"
                    variant="ghost"
                    onClick={() =>
                      viewActions.selectIn('solar', `being:${r().id}`)
                    }
                  >
                    {t('mythic.follow', { name: pick(r().name) })}
                  </Button>
                )}
              </Show>
              {/* 홀로 강림했으면 맞설 존재를 보내는 버튼 */}
              <Show when={!rival()}>
                <Button size="sm" onClick={() => props.onAnswer(a().id)}>
                  {t('mythic.answer', { name: pick(a().name) })}
                </Button>
              </Show>
            </div>
          </li>
        )
      }}
    </Show>
  )
}

/** 우주적 존재: 불러내 싸우게 하면 그 격돌이 우주적 재해를 일으킴 */
export function MythicPanel() {
  // 불러낼 존재, 맞설 존재('' = 홀로 강림), 싸움터
  const [beingId, setBeingId] = createSignal('nodens')
  const [rivalId, setRivalId] = createSignal('nyarlathotep')
  const [siteId, setSiteId] = createSignal<SiteId>('earth')
  const feedback = createActionMessage()
  // 전승 설명 (따로 받는 묶음: 받기 전에는 undefined)
  const lore = createLore()
  const l = () => locale()

  const being = () => BEING_BY_ID[beingId()]
  const rival = () => (rivalId() ? BEING_BY_ID[rivalId()] : null)
  /** 고른 존재가 홀로 강림해 있으면 그 강림 */
  const descent = () => {
    const battle = battleOf(world(), beingId())
    return battle && battle.b === null ? battle : undefined
  }
  // 강림 중이면 싸움터는 그 자리로 고정
  const site = (): SiteId => descent()?.site ?? siteId()
  // 승산과 상성
  const odds = () => (rival() ? winChance(being(), rival()!) : 1)
  const edge = () => (rival() ? favoured(being(), rival()!) : null)

  const chooseBeing = (id: string) => {
    setBeingId(id)
    // 같은 존재끼리는 싸울 수 없으므로 맞설 존재를 비움
    if (rivalId() === id) setRivalId('')
  }

  /** 강림한 존재에게 맞서기: 그 존재를 고르고 맞설 존재 고르기로 초점을 옮김 */
  const answer = (id: string) => {
    chooseBeing(id)
    if (!rivalId()) setRivalId(BEINGS.find((b) => b.id !== id)!.id)
    document.getElementById(RIVAL_SELECT_ID)?.focus()
  }

  const launch = () => {
    // 강림한 존재를 고른 채 맞설 존재가 없으면 무엇을 할지 알려 줌
    if (descent() && !rival()) {
      // 이름은 지금 고른 존재로 정해 두고, 언어를 바꾸면 그 언어로 다시 나옵니다
      const name = being().name
      feedback.say(() => t('mythic.pickRival', { name: pick(name) }), false)
      return
    }
    feedback.report(
      worldActions.summon({
        being: beingId(),
        rival: rivalId() || null,
        site: site(),
      }),
    )
  }

  const about = (b: Being) =>
    t('mythic.about', {
      faction: pick(FACTION_NAME[b.faction]),
      element: pick(ELEMENT_NAME[b.element]),
      power: b.power,
    })
  /** 진영·속성·권능·성향, 전승(받은 뒤), 출전 */
  const describe = (b: Being) => {
    const story = lore()?.[b.id]
    return `${about(b)} · ${pick(ALIGNMENT_NAME[b.alignment])}. ${story ? `${pick(story)} ` : ''}(${pick(b.origin)})`
  }

  // 진행 중인 격돌의 id 목록
  const active = () => ragingBattles(world()).map((b) => b.id)

  return (
    <div class={styles.panel}>
      <p class={styles.intro}>{t('mythic.intro')}</p>
      <SelectField
        label={t('mythic.being')}
        value={beingId()}
        onChange={chooseBeing}
        options={beingOptions()}
        description={describe(being())}
      />
      <SelectField
        id={RIVAL_SELECT_ID}
        label={t('mythic.rival')}
        value={rivalId()}
        onChange={setRivalId}
        // 맨 위에 '홀로 강림' 항목을 두고, 불러낼 존재는 목록에서 뺌
        options={[
          { value: '', label: t('mythic.alone') },
          ...beingOptions(beingId()),
        ]}
        description={rival() ? describe(rival()!) : undefined}
      />
      <Show
        when={!descent()}
        // 강림 중이면 싸움터를 바꿀 수 없다고 알림
        fallback={
          <p class={styles.small}>
            {t('mythic.siteFixed', { site: pick(SITE_BY_ID[site()].name) })}
          </p>
        }
      >
        <ChoiceGroup<SiteId>
          legend={t('mythic.site')}
          value={siteId()}
          onChange={setSiteId}
          columns={2}
          choices={SITES.map((s) => ({ value: s.id, label: pick(s.name) }))}
        />
      </Show>
      <dl class={styles.preview}>
        <Show
          when={rival()}
          // 맞설 존재가 없으면: 강림 기간, 전조, 끝
          fallback={
            <>
              <dt>{t('mythic.countdown')}</dt>
              <dd>{formatDuration(battleDays(being(), null) / 365.25, l())}</dd>
              <dt>{t('mythic.omens')}</dt>
              <dd>{calamityList(being(), null)}</dd>
              <dt>{t('mythic.ending')}</dt>
              <dd class={being().alignment === 'chaos' ? styles.danger : ''}>
                {aftermathText(being(), site(), l())}
              </dd>
            </>
          }
        >
          {/* 맞설 존재가 있으면: 대진, 상성, 승산, 기간, 재해, 끝 */}
          {(r) => (
            <>
              <dt>{t('mythic.matchup')}</dt>
              <dd>
                {t('mythic.vs', {
                  a: `${pick(being().name)} ${being().power}`,
                  b: `${pick(r().name)} ${r().power}`,
                })}
              </dd>
              <dt>{t('mythic.affinity')}</dt>
              <dd>
                {edge()
                  ? t(`mythic.affinity.${edge()!.kind}` as MessageKey, {
                      name: pick(edge()!.being.name),
                    })
                  : t('mythic.affinity.even')}
              </dd>
              <dt>{t('mythic.odds')}</dt>
              <dd>
                {t('mythic.oddsValue', {
                  name: pick(being().name),
                  percent: formatPercent(odds(), l()),
                })}
              </dd>
              {/* 신화에서 맞수인 사이면 알림 */}
              <Show when={areRivals(being(), r())}>
                <dt>{t('mythic.legend')}</dt>
                <dd>{t('mythic.rivals')}</dd>
              </Show>
              <dt>{t('mythic.duration')}</dt>
              <dd>{formatDuration(battleDays(being(), r()) / 365.25, l())}</dd>
              <dt>{t('mythic.calamities')}</dt>
              <dd>{calamityList(being(), r())}</dd>
              <dt>{t('mythic.ending')}</dt>
              <dd>
                {aftermathText(being(), site(), l())}
                <br />
                {aftermathText(r(), site(), l())}
              </dd>
            </>
          )}
        </Show>
      </dl>
      <Button variant="danger" onClick={launch}>
        {descent()
          ? t('mythic.oppose')
          : rival()
            ? t('mythic.clash')
            : t('mythic.descend')}
      </Button>
      <StatusMessage message={feedback.message()} tone={feedback.tone()} />
      <Show when={active().length > 0}>
        <section aria-labelledby="mythic-active-title" class={styles.panel}>
          <h3 id="mythic-active-title" class={styles.caption}>
            {t('mythic.active')}
          </h3>
          <ul class={styles.cards}>
            <For each={active()}>
              {(id) => <ActiveCard id={id} onAnswer={answer} />}
            </For>
          </ul>
        </section>
      </Show>
    </div>
  )
}
