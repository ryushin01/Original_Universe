/**
 * 정보 카드(여권 카드)의 내용입니다. 고른 대상이 무엇인지(천체, 별, 은하 천체, 은하, 거대 구조,
 * 지나가는 천체, 우주적 존재, 우주 대전)에 따라 알맞은 카드를 그립니다.
 */
import { For, Match, Show, Switch, onMount } from 'solid-js'
import { locale } from '@/shared/i18n'
import type { Locale } from '@/shared/i18n'
import { Button, RangeField, SelectField } from '@/shared/ui'
import {
  formatBig,
  formatNumber,
  formatPercent,
  formatPower,
  formatSig,
  formatTemperature,
  length,
} from '@/shared/lib'
import { asset } from '@/shared/config'
import {
  cosmicAge,
  focus,
  scale,
  selected,
  viewActions,
} from '../../model/view'
import { collisionInfo } from '../../model/local/collisionInfo'
import {
  AGE_NOW,
  cosmicAgeAtYear,
  redshift,
  scaleFactor,
} from '../../model/cosmic/cosmology'
import {
  beingIdOf,
  beingObject,
  objectsOf,
  warIdOf,
  warObject,
} from '../../model/objects'
import {
  FACTION_BY_ID,
  FLEET_SIZES,
  MOTIFS,
  WEAPONS,
} from '../../model/war/catalog'
import { extrasOf, warMotifs, warStrength } from '../../model/world/war'
import { championsLine } from '../warChampions'
import {
  ALIGNMENT_NAME,
  BEING_BY_ID,
  CALAMITIES,
  ELEMENT_NAME,
  FACTION_NAME,
  SITE_BY_ID,
} from '../../model/mythic/catalog'
import { visibleBeings } from '../../model/world/mythic'
import { BODIES, isBodyId, moonsOf } from '../../model/solar/bodies'
import type { BodyId } from '../../model/solar/bodies'
import { blackbodyColor } from '../../model/solar/sun'
import { STAR_BY_ID, starClassName } from '../../model/stars/catalog'
import { GALAXY_OBJECT_BY_ID } from '../../model/galaxy/catalog'
import { OUTBURST_TYPE_NAME } from '../../model/galaxy/outburst'
import type { GalaxyObjectKind, Outburst } from '../../model/galaxy/catalog'
import { GALAXY_TYPE_NAME, LOCAL_GALAXY_BY_ID } from '../../model/local/catalog'
import { COSMIC_BY_ID, STRUCTURE_KIND_NAME } from '../../model/cosmic/catalog'
import { PROJECT_BY_KIND } from '../../model/projects/catalog'
import { world, worldActions } from '../../model/world/store'
import { INTRUDERS } from '../../model/hazards/flyby'
import {
  activeFlyby,
  bodyDistanceAu,
  bodyTemperatureC,
  explorationLevel,
  habitabilityScore,
  intruderPositionAu,
  isComplete,
  structuresAt,
  sunState,
} from '../../model/world/selectors'
import { formatDuration } from '../../model/world/text'
import { orbitalPeriodDays } from '../../model/solar/kepler'
import { bothNames, otherLocale, pick, pickOther, t } from '../i18n'
import type { MessageKey } from '../i18n'
import { PassportCard } from './PassportCard'
import { createLore } from '../mythicLore'
import { createSkyDetails, preloadSkyDetails } from '../skyDetails'
import styles from './status.module.css'

// 천체 종류의 이름 [한국어, 영어]
const KIND_NAME = {
  star: ['항성', 'Star'],
  planet: ['행성', 'Planet'],
  dwarf: ['왜소 행성', 'Dwarf planet'],
  moon: ['위성', 'Moon'],
  comet: ['혜성', 'Comet'],
  asteroid: ['소행성', 'Asteroid'],
} as const

// 온도(켈빈) → CSS 색. 흑체 색(뜨거우면 푸르고 식으면 붉음)을 0~255로 바꿉니다
const rgb = (k: number) => {
  const [r, g, b] = blackbodyColor(k)
  return `rgb(${Math.round(r * 255)} ${Math.round(g * 255)} ${Math.round(b * 255)})`
}

// 카드 가운데 원에 넣을 그림 (CSS background 값)
function bodyImage(id: BodyId): string {
  const body = BODIES[id]
  // 태양은 지금 표면 온도의 색으로
  if (id === 'sun')
    return `radial-gradient(circle at 40% 40%, #fff6d8, ${rgb(sunState(world()).temperature)} 55%, #b8551a)`
  // 텍스처가 있으면 그 그림을 가로로 두 배 늘려 옆으로 흘릴 수 있게
  if (body.texture) {
    const name = id === 'earth' ? 'earth-albedo-1024' : body.texture
    return `url(${asset(`textures/${name}.webp`)}) 0% 50% / 200% 100% repeat-x`
  }
  // 없으면 천체 색의 둥근 그러데이션
  return `radial-gradient(circle at 38% 35%, ${body.color}, #1b1712 92%)`
}

// 하루의 길이. 이틀 이상이면 '○일/년'으로, 음수면 역방향 자전
const lengthOfDay = (hours: number, l: Locale) => {
  const h = Math.abs(hours)
  const text =
    h >= 48
      ? formatDuration(h / 24 / 365.25, l)
      : l === 'ko'
        ? `${formatSig(h, l, 3)}시간`
        : `${formatSig(h, l, 3)} h`
  return hours < 0
    ? l === 'ko'
      ? `${text} (역방향)`
      : `${text} (retrograde)`
    : text
}

// 태양계 천체의 카드
function BodyDossier(props: { id: BodyId }) {
  const l = () => locale()
  const body = () => BODIES[props.id]
  // 사라졌는지 (위성은 모행성이 사라져도 사라진 것으로)
  const removed = () =>
    world().removed[props.id] ??
    (body().parent ? world().removed[body().parent!] : undefined)
  // 태양에서의 거리, 기온, 탐사 단계, 거주 가능도
  const distance = () => bodyDistanceAu(world(), props.id)
  const temp = () => bodyTemperatureC(world(), props.id)
  const level = () => explorationLevel(world(), props.id)
  const habit = () => habitabilityScore(world(), props.id)
  // 공전 주기. 궤도 자료의 종류(위성, 달, 없음, 행성)에 따라 구하는 법이 다릅니다
  const year = () => {
    const b = body()
    if (b.orbit.type === 'satellite')
      return formatDuration(b.orbit.periodDays / 365.25, l())
    if (b.orbit.type === 'moon') return formatDuration(27.3217 / 365.25, l())
    if (b.orbit.type === 'none') return '—'
    const a = b.orbit.type === 'secular' ? b.orbit.row.a[0] : b.orbit.elements.a
    return formatDuration(orbitalPeriodDays(a) / 365.25, l())
  }
  // 부제: 종류와 태양에서의 거리
  const subtitle = () => {
    const kind = KIND_NAME[body().kind][l() === 'en' ? 1 : 0]
    const d = distance()
    if (props.id === 'sun') return kind
    if (d === null) return kind
    return l() === 'ko'
      ? `${kind} · 태양에서 ${formatSig(d, l(), 3)} AU`
      : `${kind} · ${formatSig(d, l(), 3)} AU from the Sun`
  }
  const moons = () => moonsOf(props.id)
  // 태양은 나이에 따라 질량·반지름이 바뀜 (블랙홀 사고 실험이면 사건의 지평선)
  const sun = () => (props.id === 'sun' ? sunState(world()) : null)
  const massEarth = () => body().massEarth * (sun()?.mass ?? 1)
  const radiusKm = () => body().radiusKm * (sun()?.radius ?? 1)
  // 표면 중력은 질량에 비례하고 반지름의 제곱에 반비례
  const gravity = () => {
    const s = sun()
    if (!s) return body().gravity
    return s.blackHole ? null : (body().gravity * s.mass) / s.radius ** 2
  }
  return (
    <PassportCard
      title={pick(body().name)}
      altTitle={pickOther(body().name)}
      altLang={otherLocale()}
      subtitle={subtitle()}
      image={bodyImage(props.id)}
      spin={Boolean(body().texture)}
      ring={props.id === 'sun' ? null : habit()}
      ringLabel={
        props.id === 'sun'
          ? undefined
          : `${t('dossier.habitability')} ${formatPercent(habit(), l())}`
      }
      badge={`LV ${level()}`}
      badgeLabel={`${t('dossier.level')}: ${t(`level.${level()}` as MessageKey)}`}
      // 둘레 항목 6개: 질량, 반지름, 표면 중력, 하루, 1년, 기온
      fields={[
        {
          label: t('dossier.mass'),
          value:
            massEarth() >= 0.01
              ? `${formatSig(massEarth(), l(), 3)} M⊕`
              : `${formatPower(massEarth() * 5.972e24, 2)} kg`,
        },
        {
          label: t('dossier.radius'),
          value: `${formatBig(Math.max(1, Math.round(radiusKm())), l())} km`,
        },
        {
          label: t('dossier.gravity'),
          value:
            gravity() === null ? '—' : `${formatSig(gravity()!, l(), 3)} m/s²`,
        },
        {
          label: t('dossier.day'),
          value: lengthOfDay(body().rotationHours, l()),
        },
        { label: t('dossier.year'), value: year() },
        {
          label: t('dossier.temperature'),
          value: temp() === null ? '—' : formatTemperature(temp()!, l()),
        },
      ]}
    >
      <p class={styles.small}>{pick(body().summary)}</p>
      <dl class={styles.list}>
        <dt>{t('dossier.atmosphere')}</dt>
        <dd>{pick(body().atmosphere)}</dd>
        <Show when={body().moons}>
          <dt>{t('dossier.moons')}</dt>
          <dd>
            {formatNumber(body().moons!.count, l())}
            {body().moons!.plus ? '+' : ''}
          </dd>
        </Show>
        <dt>{t('dossier.level')}</dt>
        <dd>{pick(body().exploredNote)}</dd>
      </dl>
      {/* 사라진 천체면 까닭을 알림 */}
      <Show when={removed()}>
        <p class={styles.danger}>
          {t('dossier.removed', {
            reason: t(`removed.${removed()!.reason}` as MessageKey),
          })}
        </p>
      </Show>
      {/* 이 천체에 지은 구조물 */}
      <Show when={structuresAt(world(), props.id).length > 0}>
        <div class={styles.group}>
          <p class={styles.heading}>{t('dossier.structures')}</p>
          <ul class={styles.small}>
            <For each={structuresAt(world(), props.id)}>
              {(s) => (
                <li>
                  {pick(PROJECT_BY_KIND[s.kind].name)} ·{' '}
                  {isComplete(world(), s)
                    ? l() === 'ko'
                      ? '완공'
                      : 'complete'
                    : l() === 'ko'
                      ? '건설 중'
                      : 'building'}
                </li>
              )}
            </For>
          </ul>
        </div>
      </Show>
      {/* 위성으로 가는 버튼 */}
      <Show when={moons().length > 0}>
        <div class={styles.group}>
          <p class={styles.heading}>{t('dossier.moonList')}</p>
          <div class={styles.actions}>
            <For each={moons()}>
              {(moon) => (
                <Button size="sm" onClick={() => viewActions.select(moon)}>
                  {pick(BODIES[moon].name)}
                </Button>
              )}
            </For>
          </div>
        </div>
      </Show>
      {/* 위성이면 모행성으로 가는 버튼 */}
      <Show when={body().parent}>
        <div class={styles.actions}>
          <Button size="sm" onClick={() => viewActions.select(body().parent!)}>
            {pick(BODIES[body().parent!].name)}
          </Button>
        </div>
      </Show>
    </PassportCard>
  )
}

// 이웃 별의 카드
function StarDossier(props: { id: string }) {
  const l = () => locale()
  const star = () => STAR_BY_ID[props.id]
  // 별 설명 (따로 받는 묶음)
  const details = createSkyDetails()
  const detail = () => details()?.STAR_DETAILS[props.id]
  return (
    <Show
      when={star()}
      // 목록에 없는 id면 태양 카드 (이웃 별 규모에서 태양을 고른 경우)
      fallback={
        <PassportCard
          title={l() === 'ko' ? '태양' : 'Sun'}
          altTitle={l() === 'ko' ? 'Sun' : '태양'}
          altLang={otherLocale()}
          subtitle={l() === 'ko' ? 'G2V · 우리 별' : 'G2V · our star'}
          image={`radial-gradient(circle at 40% 40%, #fff6d8, ${rgb(5772)} 55%, #b8551a)`}
          ring={null}
          fields={[
            { label: t('dossier.spectral'), value: 'G2V' },
            { label: t('dossier.luminosity'), value: '1 L☉' },
            { label: t('dossier.mass'), value: '1 M☉' },
            { label: t('dossier.radius'), value: '1 R☉' },
            { label: t('dossier.surface'), value: '5,772 K' },
            { label: t('dossier.lightYears'), value: '0' },
          ]}
        />
      }
    >
      {(s) => (
        <PassportCard
          title={pick(s().name)}
          altTitle={pickOther(s().name)}
          altLang={otherLocale()}
          subtitle={pick(starClassName(s().spectral))}
          image={`radial-gradient(circle at 40% 40%, #ffffff, ${rgb(s().temperature)} 50%, #050810 95%)`}
          ring={null}
          fields={[
            { label: t('dossier.spectral'), value: s().spectral },
            {
              label: t('dossier.lightYears'),
              value:
                l() === 'ko'
                  ? `${formatSig(s().distanceLy, l(), 3)}광년`
                  : `${formatSig(s().distanceLy, l(), 3)} ly`,
            },
            {
              label: t('dossier.magnitude'),
              value: formatSig(s().magnitude, l(), 3),
            },
            {
              label: t('dossier.mass'),
              value: `${formatSig(s().mass, l(), 3)} M☉`,
            },
            {
              label: t('dossier.radius'),
              value: `${formatSig(s().radius, l(), 3)} R☉`,
            },
            {
              label: t('dossier.surface'),
              value: `${formatBig(Math.round(s().temperature), l())} K`,
            },
          ]}
        >
          <Show when={detail()}>
            {(d) => <p class={styles.small}>{pick(d().note)}</p>}
          </Show>
          <dl class={styles.list}>
            <dt>{t('dossier.luminosity')}</dt>
            <dd>{formatBig(s().luminosity, l())} L☉</dd>
            {/* 설명을 받았으면 별자리·동양 이름·동반성·행성·신화 */}
            <Show when={detail()}>
              {(d) => (
                <>
                  <dt>{t('dossier.constellation')}</dt>
                  <dd>{pick(d().constellation)}</dd>
                  <Show when={d().eastName}>
                    {(name) => (
                      <>
                        <dt>{t('dossier.eastName')}</dt>
                        <dd>{pick(name())}</dd>
                      </>
                    )}
                  </Show>
                  <Show when={d().companion}>
                    {(companion) => (
                      <>
                        <dt>{t('dossier.companion')}</dt>
                        <dd>{pick(companion())}</dd>
                      </>
                    )}
                  </Show>
                  <Show when={d().planets}>
                    {(planets) => (
                      <>
                        <dt>{t('dossier.planets')}</dt>
                        <dd>{pick(planets())}</dd>
                      </>
                    )}
                  </Show>
                  <Show when={d().lore}>
                    {(lore) => (
                      <>
                        <dt>{t('dossier.lore')}</dt>
                        <dd>{pick(lore())}</dd>
                      </>
                    )}
                  </Show>
                </>
              )}
            </Show>
          </dl>
          {/* 폭발시킬 수 있는 별이면 버튼 */}
          <Show when={s().blastId}>
            <div class={styles.actions}>
              <Button
                variant="danger"
                size="sm"
                onClick={() => worldActions.triggerBlast(s().blastId!)}
              >
                {t('dossier.explode')}
              </Button>
            </div>
          </Show>
        </PassportCard>
      )}
    </Show>
  )
}

// 광년 표기
const lightYears = (ly: number, l: Locale) =>
  l === 'ko' ? `${formatBig(ly, l)}광년` : `${formatBig(ly, l)} ly`

/** 폭발한 해: '1866년, 1946년' 또는 '약 1680년 (추정)' */
const outburstYears = (o: Outburst) =>
  o.years
    .map((year) =>
      t(o.yearApprox ? 'dossier.outburstYearApprox' : 'dossier.outburstYear', {
        year: String(year),
      }),
    )
    .join(', ')

/** 정보 카드의 그림: 블랙홀·신성·초신성 잔해는 따로, 나머지는 성운빛 */
function galaxyImage(kind: GalaxyObjectKind): string {
  switch (kind) {
    case 'blackHole':
      return 'radial-gradient(circle, #000 0 38%, #ffcf8a 41%, #3a1d08 55%, #04060d 72%)'
    case 'nova':
      return 'radial-gradient(circle at 45% 45%, #ffffff 0 12%, #fff0b8 22%, #ff9e5e 40%, #04060d 72%)'
    case 'remnant':
      return 'radial-gradient(circle, #04060d 0 30%, #9fd0ff 44%, #ff8ac8 56%, #1a1430 70%, #04060d 80%)'
    default:
      return 'radial-gradient(circle at 45% 40%, #ffe9c8, #c58ad8 40%, #26305f 75%)'
  }
}

// 우리 은하 천체(성운, 성단, 블랙홀, 신성, 초신성 잔해)의 카드
function GalaxyObjectDossier(props: { id: string }) {
  const l = () => locale()
  const o = () => GALAXY_OBJECT_BY_ID[props.id]
  const details = createSkyDetails()
  const detail = () => details()?.GALAXY_DETAILS[props.id]
  return (
    <Show when={o()}>
      {(obj) => (
        <PassportCard
          title={pick(obj().name)}
          altTitle={pickOther(obj().name)}
          altLang={otherLocale()}
          subtitle={detail() ? pick(detail()!.facts) : ''}
          image={galaxyImage(obj().kind)}
          ring={null}
          fields={[
            {
              label: t('dossier.lightYears'),
              value:
                obj().id === 'sun' ? '0' : lightYears(obj().distanceLy, l()),
            },
            // 폭발 기록이 있으면 항목 세 개를 더함. 조건에 따라 배열을 펼쳐 넣는 관용 표현입니다
            ...(obj().outburst
              ? [
                  {
                    label: t('dossier.outburstType'),
                    value: pick(OUTBURST_TYPE_NAME[obj().outburst!.type]),
                  },
                  {
                    label: t('dossier.outburstYears'),
                    value: outburstYears(obj().outburst!),
                  },
                  {
                    label: t('dossier.peak'),
                    value:
                      obj().outburst!.peakMag === undefined
                        ? '—'
                        : formatSig(obj().outburst!.peakMag!, l(), 2),
                  },
                ]
              : []),
          ]}
        >
          <Show when={detail()}>
            {(d) => (
              <>
                <p class={styles.small}>{pick(d().note)}</p>
                <dl class={styles.list}>
                  <Show when={d().lightCurve}>
                    {(curve) => (
                      <>
                        <dt>{t('dossier.lightCurve')}</dt>
                        <dd>{pick(curve())}</dd>
                      </>
                    )}
                  </Show>
                  <Show when={d().lore}>
                    {(lore) => (
                      <>
                        <dt>{t('dossier.lore')}</dt>
                        <dd>{pick(lore())}</dd>
                      </>
                    )}
                  </Show>
                  <Show when={d().source}>
                    {(source) => (
                      <>
                        <dt>{t('dossier.source')}</dt>
                        <dd>{pick(source())}</dd>
                      </>
                    )}
                  </Show>
                </dl>
              </>
            )}
          </Show>
        </PassportCard>
      )}
    </Show>
  )
}

// 국부 은하군 은하의 카드
function LocalDossier(props: { id: string }) {
  const l = () => locale()
  const g = () => LOCAL_GALAXY_BY_ID[props.id]
  const details = createSkyDetails()
  const detail = () => details()?.LOCAL_DETAILS[props.id]
  return (
    // 안드로메다나 우리 은하면 두 은하 사이 거리 (3D 장면이 계산해 알려 줌)
    <Show when={g()}>
      {(galaxy) => (
        <PassportCard
          title={pick(galaxy().name)}
          altTitle={pickOther(galaxy().name)}
          altLang={otherLocale()}
          subtitle={
            galaxy().outside
              ? `${pick(GALAXY_TYPE_NAME[galaxy().type])} · ${t('local.outside')}`
              : pick(GALAXY_TYPE_NAME[galaxy().type])
          }
          image="conic-gradient(from 30deg, #2b3f80, #c8d4ff, #7c9cff, #fff1d6, #2b3f80)"
          ring={null}
          fields={[
            {
              label: t('dossier.type'),
              value: pick(GALAXY_TYPE_NAME[galaxy().type]),
            },
            {
              label: t('dossier.lightYears'),
              value:
                galaxy().id === 'milky-way'
                  ? '0'
                  : lightYears(galaxy().distanceLy, l()),
            },
            {
              label: t('dossier.size'),
              value: lightYears(galaxy().diameterLy, l()),
            },
          ]}
        >
          <Show when={detail()}>
            {(d) => (
              <>
                <p class={styles.small}>{pick(d().note)}</p>
                <dl class={styles.list}>
                  <Show when={d().blackHole}>
                    {(hole) => (
                      <>
                        <dt>{t('dossier.blackHole')}</dt>
                        <dd>{pick(hole())}</dd>
                      </>
                    )}
                  </Show>
                  <Show when={d().supernova}>
                    {(sn) => (
                      <>
                        <dt>{t('dossier.supernova')}</dt>
                        <dd>{pick(sn())}</dd>
                      </>
                    )}
                  </Show>
                  <Show when={d().lore}>
                    {(lore) => (
                      <>
                        <dt>{t('dossier.lore')}</dt>
                        <dd>{pick(lore())}</dd>
                      </>
                    )}
                  </Show>
                </dl>
              </>
            )}
          </Show>
          <Show
            when={
              (galaxy().id === 'andromeda' || galaxy().id === 'milky-way') &&
              collisionInfo()
            }
          >
            {(info) => (
              <dl class={styles.list}>
                <dt>{t('local.separation')}</dt>
                <dd>{lightYears(Math.round(info().separationLy), l())}</dd>
              </dl>
            )}
          </Show>
          <Show when={collisionInfo()?.merged}>
            <p class={styles.good}>{t('local.merged')}</p>
          </Show>
          <Show when={collisionInfo()?.catchingUp}>
            <p class={styles.small}>{t('local.catchingUp')}</p>
          </Show>
          <p class={styles.small}>{t('local.help')}</p>
        </PassportCard>
      )}
    </Show>
  )
}

// 우주 거대 구조(초은하단, 거대 공동 등)의 카드
function CosmicDossier(props: { id: string }) {
  const l = () => locale()
  const s = () => COSMIC_BY_ID[props.id]
  return (
    <Show when={s()}>
      {(structure) => (
        <PassportCard
          title={pick(structure().name)}
          altTitle={pickOther(structure().name)}
          altLang={otherLocale()}
          subtitle={pick(STRUCTURE_KIND_NAME[structure().kind])}
          image={
            structure().kind === 'void'
              ? 'radial-gradient(circle, #04060d 0 55%, #7c9cff 70%, #04060d 80%)'
              : 'radial-gradient(circle at 30% 40%, #fff 0 2%, transparent 3%), radial-gradient(circle at 65% 60%, #c8d4ff 0 2%, transparent 3%), radial-gradient(circle, #7c9cff, #1a2550 70%)'
          }
          ring={null}
          fields={[
            {
              label: t('dossier.type'),
              value: pick(STRUCTURE_KIND_NAME[structure().kind]),
            },
            {
              label: t('dossier.lightYears'),
              value:
                structure().distanceMly === 0
                  ? '—'
                  : lightYears(structure().distanceMly * 1e6, l()),
            },
            {
              label: t('dossier.size'),
              value: lightYears(structure().sizeMly * 1e6, l()),
            },
          ]}
        >
          <p class={styles.small}>{pick(structure().note)}</p>
        </PassportCard>
      )}
    </Show>
  )
}

/** 블랙홀·떠돌이 별처럼 태양계를 지나가는 천체 (3D에서 고르거나 블랙홀 탭에서 따라가기) */
function IntruderDossier() {
  const l = () => locale()
  return (
    <Show
      when={activeFlyby(world())}
      fallback={<p class={styles.small}>{t('dossier.intruderGone')}</p>}
    >
      {(f) => {
        const spec = () => INTRUDERS[f().kind]
        const au = (value: number) => `${formatSig(value, l(), 3)} AU`
        return (
          <PassportCard
            title={pick(f().name)}
            altTitle={pickOther(f().name)}
            altLang={otherLocale()}
            subtitle={`${pick(spec().name)} · ${t('dossier.intruder')}`}
            image={
              spec().blackHole
                ? 'radial-gradient(circle, #000 0 38%, #ffcf8a 41%, #3a1d08 55%, #04060d 72%)'
                : `radial-gradient(circle at 40% 40%, #ffffff, ${spec().color} 50%, #050810 95%)`
            }
            ring={null}
            fields={[
              {
                label: t('dossier.mass'),
                value: `${formatSig(f().massSun, l(), 3)} M☉`,
              },
              {
                label: t('dossier.distance'),
                value: au(length(intruderPositionAu(world(), f()))),
              },
              {
                label: t('dossier.speed'),
                value:
                  l() === 'ko'
                    ? `초속 ${formatSig(f().speedKms, l(), 3)}km`
                    : `${formatSig(f().speedKms, l(), 3)} km/s`,
              },
              {
                label: t('dossier.closest'),
                value: au(f().closestAu + f().shiftAu),
              },
              {
                label: t('dossier.phase'),
                value: t(`hole.phase.${f().phase}` as MessageKey),
              },
            ]}
          />
        )
      }}
    </Show>
  )
}

/** 우주 대전: 두 세력의 주포·남은 전력, 전장·규모, 진행, 스페이스 오페라 소재 */
function WarDossier(props: { id: number }) {
  const l = () => locale()
  const war = () => world().wars.find((w) => w.id === props.id)
  return (
    <Show
      when={war()}
      fallback={<p class={styles.small}>{t('dossier.warOver')}</p>}
    >
      {(w) => {
        const a = () => FACTION_BY_ID[w().a]
        const b = () => FACTION_BY_ID[w().b]
        const strength = () => warStrength(w(), world().year)
        const progress = () =>
          Math.min(
            1,
            Math.max(
              0,
              (world().year - w().startYear) /
                Math.max(1e-9, w().endYear - w().startYear),
            ),
          )
        const name = () => warObject(w()).name
        return (
          <PassportCard
            title={pick(name())}
            altTitle={pickOther(name())}
            altLang={otherLocale()}
            subtitle={`${pick(SITE_BY_ID[w().site].name)} · ${pick(FLEET_SIZES[w().size].name)}`}
            image={`conic-gradient(from 90deg, ${a().color} 0 50%, ${b().color} 50% 100%)`}
            ring={w().status === 'raging' ? progress() : null}
            ringLabel={t('dossier.warProgress')}
            fields={[
              { label: t('dossier.warSideA'), value: pick(a().name) },
              {
                label: t('dossier.warGuns'),
                value: pick(WEAPONS[a().weapon].name),
              },
              {
                label: t('dossier.warLeft'),
                value: formatPercent(strength().a, l()),
              },
              { label: t('dossier.warSideB'), value: pick(b().name) },
              {
                label: t('dossier.warGuns'),
                value: pick(WEAPONS[b().weapon].name),
              },
              {
                label: t('dossier.warLeft'),
                value: formatPercent(strength().b, l()),
              },
            ]}
          >
            <Show when={championsLine(w(), world().year)}>
              {(text) => <p class={styles.small}>{text()}</p>}
            </Show>
            <ul class={styles.chips}>
              <For each={warMotifs(w().a, w().b, extrasOf(w()))}>
                {(id) => <li>{pick(MOTIFS[id])}</li>}
              </For>
            </ul>
          </PassportCard>
        )
      }}
    </Show>
  )
}

/** 우주적 존재: 3D에서 고르거나 우주적 존재 탭에서 따라가기 */
function BeingDossier(props: { id: string }) {
  const l = () => locale()
  const lore = createLore()
  const being = () => BEING_BY_ID[props.id]
  // 가장 최근의 격돌 (끝났으면 잠시 남아 있음). 뒤에서부터 찾으려고 복사본을 뒤집습니다
  const battle = () =>
    [...world().battles]
      .reverse()
      .find((b) => b.a === props.id || b.b === props.id)
  const rival = () => {
    const b = battle()
    if (!b) return null
    const other = b.a === props.id ? b.b : b.a
    return other ? BEING_BY_ID[other] : null
  }
  // 격돌 진행률 (진행 중일 때만)
  const progress = () => {
    const b = battle()
    if (!b || b.status !== 'raging') return null
    return Math.min(
      1,
      Math.max(0, (world().year - b.startYear) / (b.endYear - b.startYear)),
    )
  }
  // 단계: 이김·짐·격돌 중·강림 중
  const phase = () => {
    const b = battle()
    if (!b) return '—'
    if (b.status === 'over')
      return b.winner === props.id ? t('being.won') : t('being.lost')
    return b.b ? t('being.raging') : t('being.descending')
  }
  return (
    <Show
      when={battle()}
      fallback={<p class={styles.small}>{t('being.gone')}</p>}
    >
      {(b) => (
        <PassportCard
          title={pick(being().name)}
          altTitle={pickOther(being().name)}
          altLang={otherLocale()}
          subtitle={`${pick(FACTION_NAME[being().faction])} · ${pick(being().origin)}`}
          image={
            being().element === 'void'
              ? `radial-gradient(circle, #000 0 34%, ${being().color} 46%, #12081f 70%, #04060d 92%)`
              : `radial-gradient(circle at 40% 40%, #ffffff, ${being().color} 46%, #050810 95%)`
          }
          ring={progress()}
          ringLabel={
            progress() === null
              ? undefined
              : t('being.progress', {
                  percent: formatPercent(progress()!, l()),
                })
          }
          badge={`P${being().power}`}
          badgeLabel={t('being.powerBadge', { power: being().power })}
          fields={[
            {
              label: t('being.faction'),
              value: pick(FACTION_NAME[being().faction]),
            },
            {
              label: t('being.element'),
              value: pick(ELEMENT_NAME[being().element]),
            },
            {
              label: t('being.power'),
              value: t('being.powerValue', { power: being().power }),
            },
            {
              label: t('being.site'),
              value: pick(SITE_BY_ID[b().site].name),
            },
            {
              label: t('being.rival'),
              value: rival() ? pick(rival()!.name) : t('being.alone'),
            },
            { label: t('being.phase'), value: phase() },
          ]}
        >
          <Show when={lore()?.[props.id]}>
            {(story) => <p class={styles.small}>{pick(story())}</p>}
          </Show>
          <dl class={styles.list}>
            <dt>{t('being.alignment')}</dt>
            <dd>{pick(ALIGNMENT_NAME[being().alignment])}</dd>
            <dt>{t('being.calamities')}</dt>
            <dd>
              {being()
                .calamities.map((c) => pick(CALAMITIES[c].name))
                .join(', ')}
            </dd>
            <dt>{t('being.origin')}</dt>
            <dd>{pick(being().origin)}</dd>
          </dl>
        </PassportCard>
      )}
    </Show>
  )
}

// 우주 나이 슬라이더의 칸 수
const AGE_STEPS = 60

/** 우주 거대 구조가 자라는 모습: 우주 나이 조절 */
function CosmicAgeControl() {
  const l = () => locale()
  // 사용자가 정한 나이가 없으면 시뮬레이션 날짜의 우주 나이
  const age = () => cosmicAge() ?? cosmicAgeAtYear(world().year)
  const step = () =>
    Math.round((Math.min(age(), AGE_NOW) / AGE_NOW) * AGE_STEPS)
  // '○억 년 (z = ○)'. z는 적색 편이로, 그때의 빛이 얼마나 늘어져 보이는지입니다
  const label = () => {
    const a = age()
    const z = redshift(scaleFactor(Math.max(a, 0.05)))
    const text =
      l() === 'ko'
        ? `${formatSig(a * 10, l(), 3)}억 년`
        : `${formatSig(a, l(), 3)} billion yr`
    return t('cosmic.ageValue', {
      age: text,
      z: formatSig(Math.max(z, 0), l(), 2),
    })
  }
  return (
    <div class={styles.block}>
      <RangeField
        label={t('cosmic.age')}
        min={1}
        max={AGE_STEPS}
        value={Math.max(1, step())}
        valueText={label()}
        onInput={(v) => viewActions.setCosmicAge((v / AGE_STEPS) * AGE_NOW)}
        description={t('cosmic.help')}
      />
      <div class={styles.actions}>
        <Button
          size="sm"
          disabled={cosmicAge() === null}
          onClick={() => viewActions.setCosmicAge(null)}
        >
          {t('cosmic.now')}
        </Button>
      </div>
    </div>
  )
}

/** 고른 대상의 정보 (규모마다 다름) */
export function Dossier() {
  const id = () => selected()
  // 설명 묶음을 한가할 때 미리 받아 둠
  onMount(preloadSkyDetails)
  // 지나가는 천체도 목적지처럼 고를 수 있게 (고른 상태가 빈칸으로 보이지 않도록)
  const intruderOption = () => {
    const f = scale() === 'solar' ? activeFlyby(world()) : undefined
    return f ? [{ value: 'intruder', label: bothNames(f.name) }] : []
  }
  // 싸움터의 우주적 존재도 고를 수 있게 (고른 상태가 빈칸으로 보이지 않도록 고른 존재는 늘 넣음)
  const beingOptions = () => {
    if (scale() !== 'solar') return []
    const ids = visibleBeings(world())
    const chosen = id() ? beingIdOf(id()!) : null
    if (chosen && !ids.includes(chosen)) ids.push(chosen)
    return ids.map((beingId) => ({
      value: beingObject(beingId).id,
      label: bothNames(BEING_BY_ID[beingId].name),
    }))
  }
  // 우주 대전의 전장도 고를 수 있게
  const warOptions = () =>
    scale() === 'solar'
      ? world().wars.map((w) => ({
          value: warObject(w).id,
          label: pick(warObject(w).name),
        }))
      : []
  return (
    <section aria-labelledby="dossier-title" class={styles.block}>
      <h3 id="dossier-title" class={styles.heading}>
        {t('dossier.title')}
      </h3>
      {/* 목적지 바로 가기. 목록이 시간에 따라 새로 만들어져도 SelectField가 값으로 그려 option을 다시 만들지 않습니다 */}
      <SelectField
        label={t('dossier.goTo')}
        value={id() ?? ''}
        onChange={(value) => viewActions.select(value || null)}
        options={[
          { value: '', label: '—' },
          ...objectsOf(scale()).map((o) => ({
            value: o.id,
            label: bothNames(o.name),
          })),
          ...intruderOption(),
          ...beingOptions(),
          ...warOptions(),
        ]}
      />
      <Show when={scale() === 'cosmic'}>
        <CosmicAgeControl />
      </Show>
      <Show when={scale() === 'galaxy'}>
        <p class={styles.small}>{t('galaxy.help')}</p>
      </Show>
      <Show
        when={id()}
        fallback={<p class={styles.small}>{t('dossier.none')}</p>}
      >
        {(current) => (
          <>
            {/* Switch·Match: 여러 조건 중 처음 맞는 하나만 그립니다 (if / else if에 해당) */}
            <Switch>
              <Match when={scale() === 'solar' && isBodyId(current())}>
                <BodyDossier id={current() as BodyId} />
              </Match>
              <Match when={scale() === 'solar' && current() === 'intruder'}>
                <IntruderDossier />
              </Match>
              <Match when={scale() === 'solar' && beingIdOf(current())}>
                {(beingId) => <BeingDossier id={beingId()} />}
              </Match>
              <Match when={scale() === 'solar' && warIdOf(current()) !== null}>
                <WarDossier id={warIdOf(current())!} />
              </Match>
              <Match when={scale() === 'stars'}>
                <StarDossier id={current()} />
              </Match>
              <Match when={scale() === 'galaxy'}>
                <GalaxyObjectDossier id={current()} />
              </Match>
              <Match when={scale() === 'local'}>
                <LocalDossier id={current()} />
              </Match>
              <Match when={scale() === 'cosmic'}>
                <CosmicDossier id={current()} />
              </Match>
            </Switch>
            <div class={styles.actions}>
              {/* 따라가는 중이면 '전체 보기', 아니면 '따라가기' */}
              <Show
                when={focus() === current()}
                fallback={
                  <Button
                    size="sm"
                    onClick={() => viewActions.select(current())}
                  >
                    {t('dossier.follow')}
                  </Button>
                }
              >
                <Button size="sm" onClick={() => viewActions.overview()}>
                  {t('dossier.overview')}
                </Button>
              </Show>
            </div>
          </>
        )}
      </Show>
    </section>
  )
}
