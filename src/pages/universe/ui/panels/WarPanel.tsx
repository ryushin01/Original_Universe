/**
 * 우주 대전 탭(스페이스 오페라 모드): 두 세력·가세할 신적 존재·대형 병기·함대 규모·전장을 고르고 개전합니다.
 */
import { For, Show, createMemo, createSignal } from 'solid-js'
import { locale } from '@/shared/i18n'
import { Button, ChoiceGroup, SelectField, StatusMessage } from '@/shared/ui'
import type { SelectOption } from '@/shared/ui'
import { formatPercent } from '@/shared/lib'
import { BEING_BY_ID, SITES, SITE_BY_ID } from '../../model/mythic/catalog'
import type { SiteId } from '../../model/mythic/catalog'
import {
  FACTIONS,
  FACTION_BY_ID,
  FLEET_SIZES,
  FLEET_SIZE_IDS,
  MEGAWEAPONS,
  MEGAWEAPON_IDS,
  MOTIFS,
  SPECIALS,
  WEAPONS,
  fleetOf,
  fleetPower,
} from '../../model/war/catalog'
import type {
  Faction,
  FactionId,
  FleetSize,
  MegaweaponId,
} from '../../model/war/catalog'
import {
  MAX_BEINGS,
  duelOdds,
  specialApplies,
  warDays,
  warOdds,
} from '../../model/war/combat'
import type { WarExtras } from '../../model/war/combat'
import { viewActions } from '../../model/view'
import { warSceneId } from '../../model/objects'
import { world, worldActions } from '../../model/world/store'
import {
  hasSpecial,
  ragingWars,
  superweaponTargets,
  warMotifs,
  warStrength,
  warSupport,
} from '../../model/world/war'
import { formatDuration } from '../../model/world/text'
import { bothNames, createActionMessage, pick, t } from '../i18n'
import { BODIES } from '../../model/solar/bodies'
import { championsLine } from '../warChampions'
import { BeingRoster } from './BeingRoster'
import styles from './panels.module.css'

// 세력 선택 목록. SelectOption<FactionId>라 고른 값이 세력 id 타입 그대로 돌아옵니다
const factionOptions = (): Array<SelectOption<FactionId>> =>
  FACTIONS.map((f) => ({ value: f.id, label: pick(f.name) }))

/** 대형 병기 선택: 빈 문자열은 '없음' */
type WeaponChoice = MegaweaponId | ''

// 대형 병기 선택 목록 (맨 위는 '없음')
const weaponOptions = (): Array<SelectOption<WeaponChoice>> => [
  { value: '', label: t('war.noWeapon') },
  ...MEGAWEAPON_IDS.map((id) => ({
    value: id,
    label: bothNames(MEGAWEAPONS[id].name),
  })),
]

/** '우주항공모함 2 · 우주전함 4 · …' */
const fleetText = (faction: Faction, size: FleetSize) =>
  fleetOf(faction, size)
    .map((x) => `${pick(x.cls.name)} ${x.count}`)
    .join(' · ')

/** 진행 중인 우주 대전 카드: 두 세력의 남은 전력과 끝나기까지 남은 시간 */
function ActiveWar(props: { id: number }) {
  const l = locale
  const war = () => world().wars.find((w) => w.id === props.id)
  return (
    <Show when={war()}>
      {(w) => {
        const a = () => FACTION_BY_ID[w().a]
        const b = () => FACTION_BY_ID[w().b]
        // 두 세력의 남은 전력 (0~1)
        const strength = () => warStrength(w(), world().year)
        // 전력 막대를 그리는 작은 함수 (두 세력이 색만 다르게 씀)
        const meter = (value: number, color: string) => (
          <div class={styles.meter} aria-hidden="true">
            <span
              style={{
                width: `${Math.min(1, value) * 100}%`,
                'background-color': color,
              }}
            />
          </div>
        )
        // 가세한 신적 존재·대형 병기 한 줄
        const champions = () => championsLine(w(), world().year)
        return (
          <li class={styles.card}>
            <div class={styles.cardHead}>
              <span class={styles.cardTitle}>
                {t('war.vs', { a: pick(a().name), b: pick(b().name) })}
              </span>
              <span class={styles.tag}>{pick(FLEET_SIZES[w().size].name)}</span>
            </div>
            <p class={styles.small}>
              {t('war.left', {
                site: pick(SITE_BY_ID[w().site].name),
                time: formatDuration(
                  Math.max(0, w().endYear - world().year),
                  l(),
                ),
              })}
            </p>
            <Show when={champions()}>
              {(text) => <p class={styles.small}>{text()}</p>}
            </Show>
            <p class={styles.small}>
              {t('war.strength', {
                name: pick(a().name),
                percent: formatPercent(strength().a, l()),
              })}
            </p>
            {meter(strength().a, a().color)}
            <p class={styles.small}>
              {t('war.strength', {
                name: pick(b().name),
                percent: formatPercent(strength().b, l()),
              })}
            </p>
            {meter(strength().b, b().color)}
            <div class={styles.row}>
              <Button
                size="sm"
                variant="ghost"
                onClick={() =>
                  viewActions.selectIn('solar', warSceneId(w().id))
                }
              >
                {t('war.follow')}
              </Button>
            </div>
          </li>
        )
      }}
    </Show>
  )
}

/**
 * 우주 대전 (스페이스 오페라 모드): 두 세력·가세할 신적 존재·대형 병기·함대 규모·전장을 고르고 개전.
 * 세력을 고르면 그 세력의 수호 존재와 대표 병기가 기본으로 들어감 (바꾸거나 뺄 수 있음)
 */
export function WarPanel() {
  const l = locale
  // 두 세력
  const [aId, setAId] = createSignal<FactionId>('axis')
  const [bId, setBId] = createSignal<FactionId>('alliance')
  // 각 편의 신적 존재 명단 (처음에는 그 세력의 수호 존재)
  const [aBeings, setABeings] = createSignal([FACTION_BY_ID.axis.patron])
  const [bBeings, setBBeings] = createSignal([FACTION_BY_ID.alliance.patron])
  // 각 편의 대형 병기
  const [aWeapon, setAWeapon] = createSignal<WeaponChoice>(
    FACTION_BY_ID.axis.megaweapon,
  )
  const [bWeapon, setBWeapon] = createSignal<WeaponChoice>(
    FACTION_BY_ID.alliance.megaweapon,
  )
  // 함대 규모, 전장, 행성 파괴 병기의 표적
  const [size, setSize] = createSignal<FleetSize>('fleet')
  const [site, setSite] = createSignal<SiteId>('earth')
  const [target, setTarget] = createSignal('')
  const feedback = createActionMessage()

  const a = () => FACTION_BY_ID[aId()]
  const b = () => FACTION_BY_ID[bId()]
  // 가세한 존재와 병기 묶음. '' || null 은 null이 됩니다 (빈 문자열은 거짓)
  const extras = (): WarExtras => ({
    aBeings: aBeings(),
    bBeings: bBeings(),
    aWeapon: aWeapon() || null,
    bWeapon: bWeapon() || null,
  })
  // 그 전장에서 받는 지원 (지어 둔 거대 구조물, 기지)
  const support = () => warSupport(world(), site())
  // A 세력의 승산. 계산이 무거워 입력이 바뀔 때만 다시 하도록 메모로 둡니다
  const odds = createMemo(() =>
    warOdds(aId(), bId(), size(), support(), extras()),
  )
  // 신적 존재끼리의 결투 짝과 승산
  const duel = () => duelOdds(extras())
  // 행성 파괴 병기를 가진 세력이 있는지
  const killer = () =>
    hasSpecial(aId(), 'planet-killer') || hasSpecial(bId(), 'planet-killer')
  // 그 전장에서 겨눌 수 있는 천체
  const targets = () => superweaponTargets(world(), site())
  /** 전장을 바꾸면 그 전장에 없는 표적은 비움 */
  const chosenTarget = () =>
    targets().includes(target() as never) ? target() : ''

  /** 세력을 고르면 그 세력의 수호 존재와 대표 병기로 (상대 편에 같은 존재가 있으면 거기서 뺌) */
  const useDefaults = (side: 'a' | 'b', faction: Faction) => {
    const without = (ids: string[]) => ids.filter((x) => x !== faction.patron)
    if (side === 'a') {
      setABeings([faction.patron])
      setBBeings(without(bBeings()))
      setAWeapon(faction.megaweapon)
    } else {
      setBBeings([faction.patron])
      setABeings(without(aBeings()))
      setBWeapon(faction.megaweapon)
    }
  }
  // A 세력을 고름. 상대와 같은 세력이면 상대를 다른 세력으로 바꿉니다
  const chooseA = (id: FactionId) => {
    setAId(id)
    useDefaults('a', FACTION_BY_ID[id])
    if (id === bId()) {
      const other = FACTIONS.find((f) => f.id !== id)!
      setBId(other.id)
      useDefaults('b', other)
    }
  }
  const chooseB = (id: FactionId) => {
    setBId(id)
    useDefaults('b', FACTION_BY_ID[id])
    if (id === aId()) {
      const other = FACTIONS.find((f) => f.id !== id)!
      setAId(other.id)
      useDefaults('a', other)
    }
  }

  // 그 전장에서 쓸 수 있는 특수 전력 이름
  const specialsText = (faction: Faction) =>
    faction.specials
      .filter((id) => specialApplies(id, support()))
      .map((id) => pick(SPECIALS[id].name))
      .join(' · ') || '—'

  const beingNames = (ids: string[]) =>
    ids.map((id) => pick(BEING_BY_ID[id].name)).join(' · ') || t('war.none')
  // 고른 병기의 설명 (없으면 undefined로 설명을 그리지 않음)
  const weaponSummary = (id: WeaponChoice) =>
    id ? pick(MEGAWEAPONS[id].summary) : undefined
  const weaponName = (id: WeaponChoice) =>
    id ? pick(MEGAWEAPONS[id].name) : t('war.none')

  // 개전
  const declare = () =>
    feedback.report(
      worldActions.declareWar({
        a: aId(),
        b: bId(),
        site: site(),
        size: size(),
        target: killer() && chosenTarget() ? chosenTarget() : null,
        ...extras(),
      }),
    )

  // 이 대진에서 나오는 스페이스 오페라 소재
  const motifs = () => warMotifs(aId(), bId(), extras())

  return (
    <div class={styles.panel}>
      <p class={styles.intro}>{t('war.intro')}</p>
      <SelectField
        label={t('war.a')}
        value={aId()}
        onChange={chooseA}
        options={factionOptions()}
        description={pick(a().summary)}
      />
      <BeingRoster
        legend={t('war.beingsA', { n: MAX_BEINGS })}
        addLabel={t('war.addBeingA')}
        beings={aBeings()}
        taken={bBeings()}
        onChange={setABeings}
      />
      <SelectField
        label={t('war.weaponA')}
        value={aWeapon()}
        onChange={setAWeapon}
        options={weaponOptions()}
        description={weaponSummary(aWeapon())}
      />
      <SelectField
        label={t('war.b')}
        value={bId()}
        onChange={chooseB}
        // 상대 세력 목록에서는 A 세력을 뺌
        options={factionOptions().filter((o) => o.value !== aId())}
        description={pick(b().summary)}
      />
      <BeingRoster
        legend={t('war.beingsB', { n: MAX_BEINGS })}
        addLabel={t('war.addBeingB')}
        beings={bBeings()}
        taken={aBeings()}
        onChange={setBBeings}
      />
      <SelectField
        label={t('war.weaponB')}
        value={bWeapon()}
        onChange={setBWeapon}
        options={weaponOptions()}
        description={weaponSummary(bWeapon())}
      />
      <ChoiceGroup<FleetSize>
        legend={t('war.size')}
        value={size()}
        onChange={setSize}
        columns={2}
        choices={FLEET_SIZE_IDS.map((id) => ({
          value: id,
          label: pick(FLEET_SIZES[id].name),
        }))}
      />
      <ChoiceGroup<SiteId>
        legend={t('war.site')}
        value={site()}
        onChange={setSite}
        columns={2}
        choices={SITES.map((s) => ({ value: s.id, label: pick(s.name) }))}
      />
      {/* 행성 파괴 병기가 있고 겨눌 천체가 있을 때만 표적 선택 */}
      <Show when={killer() && targets().length > 0}>
        <SelectField
          label={t('war.target')}
          value={chosenTarget()}
          onChange={setTarget}
          options={[
            { value: '', label: t('war.noTarget') },
            ...targets().map((id) => ({
              value: id,
              label: bothNames(BODIES[id].name),
            })),
          ]}
          description={t('war.targetHint')}
        />
      </Show>
      <dl class={styles.preview}>
        <dt>{t('war.power')}</dt>
        <dd>
          {t('war.vs', {
            a: `${pick(a().name)} ${Math.round(fleetPower(a(), size()))}`,
            b: `${pick(b().name)} ${Math.round(fleetPower(b(), size()))}`,
          })}
        </dd>
        <dt>{t('war.fleet')}</dt>
        <dd>
          {fleetText(a(), size())}
          <br />
          {fleetText(b(), size())}
        </dd>
        <dt>{t('war.weapons')}</dt>
        <dd>
          {t('war.vs', {
            a: pick(WEAPONS[a().weapon].name),
            b: pick(WEAPONS[b().weapon].name),
          })}
        </dd>
        <dt>{t('war.beings')}</dt>
        <dd>
          {t('war.vs', { a: beingNames(aBeings()), b: beingNames(bBeings()) })}
        </dd>
        <Show when={duel().length > 0}>
          <dt>{t('war.duel')}</dt>
          <dd>
            <For each={duel()}>
              {(pair, i) => (
                <>
                  {/* 둘째 줄부터 줄바꿈 */}
                  <Show when={i() > 0}>
                    <br />
                  </Show>
                  {t('war.duelPair', {
                    a: pick(BEING_BY_ID[pair.a].name),
                    b: pick(BEING_BY_ID[pair.b].name),
                    percent: formatPercent(pair.chance, l()),
                  })}
                </>
              )}
            </For>
          </dd>
        </Show>
        <dt>{t('war.megaweapons')}</dt>
        <dd>
          {t('war.vs', { a: weaponName(aWeapon()), b: weaponName(bWeapon()) })}
        </dd>
        <dt>{t('war.specials')}</dt>
        <dd>
          {specialsText(a())}
          <br />
          {specialsText(b())}
        </dd>
        <dt>{t('war.support')}</dt>
        <dd>
          {t('war.supportValue', {
            count: support().megastructures,
            colonies: support().colonies ? t('war.yes') : t('war.no'),
          })}
        </dd>
        <dt>{t('war.odds')}</dt>
        <dd>
          {t('war.oddsValue', {
            name: pick(a().name),
            percent: formatPercent(odds(), l()),
          })}
        </dd>
        <dt>{t('war.duration')}</dt>
        <dd>
          {formatDuration(
            warDays(fleetPower(a(), size()) + fleetPower(b(), size())) / 365.25,
            l(),
          )}
        </dd>
      </dl>
      <section aria-labelledby="war-motifs-title" class={styles.panel}>
        <h3 id="war-motifs-title" class={styles.caption}>
          {t('war.motifs', { count: motifs().length })}
        </h3>
        <ul class={styles.chips}>
          <For each={motifs()}>{(id) => <li>{pick(MOTIFS[id])}</li>}</For>
        </ul>
      </section>
      <Button variant="danger" onClick={declare}>
        {t('war.declare')}
      </Button>
      <StatusMessage message={feedback.message()} tone={feedback.tone()} />
      <Show when={ragingWars(world()).length > 0}>
        <section aria-labelledby="war-active-title" class={styles.panel}>
          <h3 id="war-active-title" class={styles.caption}>
            {t('war.active')}
          </h3>
          <ul class={styles.cards}>
            <For each={ragingWars(world()).map((w) => w.id)}>
              {(id) => <ActiveWar id={id} />}
            </For>
          </ul>
        </section>
      </Show>
    </div>
  )
}
