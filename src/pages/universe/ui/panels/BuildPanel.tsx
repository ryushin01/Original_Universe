/**
 * 건설 탭: 방어·거주·기후·거대 구조물을 짓습니다. 구조물마다 카드 한 장입니다.
 */
import { For, Show, createSignal } from 'solid-js'
import { locale } from '@/shared/i18n'
import type { Text } from '@/shared/i18n'
import { Button, StatusMessage } from '@/shared/ui'
import { formatMoney, formatNumber, formatPercent } from '@/shared/lib'
import {
  CATEGORY_NAME,
  PROJECTS,
  PROJECT_BY_KIND,
} from '../../model/projects/catalog'
import type { ProjectCategory, ProjectKind } from '../../model/projects/catalog'
import { world, worldActions } from '../../model/world/store'
import { canBuild } from '../../model/world/actions'
import {
  isComplete,
  projectCost,
  projectProgress,
} from '../../model/world/selectors'
import { formatPeople } from '../../model/world/text'
import { createActionMessage, pick, t } from '../i18n'
import { CivLevelPicker } from './CivLevelPicker'
import { DrakeCalculator } from './DrakeCalculator'
import styles from './panels.module.css'

// 구조물 갈래 (화면에 나오는 순서)
const CATEGORIES: ProjectCategory[] = ['defense', 'habitat', 'climate', 'mega']

// 구조물 한 개의 카드: 효과, 위치·비용·기간, 짓기 버튼 또는 진행 상황
function ProjectCard(props: {
  kind: ProjectKind
  instant: boolean
  // 지은 결과를 부모(패널)에게 알림. 안내 영역은 패널에 하나만 둡니다
  onResult: (message: Text, error: boolean) => void
}) {
  const l = () => locale()
  // 이 구조물의 자료
  const spec = () => PROJECT_BY_KIND[props.kind]
  // 이미 지었거나 짓는 중이면 그 구조물
  const built = () => world().structures.find((s) => s.kind === props.kind)
  // 지을 수 있는지와 안 되는 까닭
  const check = () => canBuild(world(), props.kind)
  const build = () => {
    const result = worldActions.build(props.kind, props.instant)
    props.onResult(result.message, !result.ok)
  }
  return (
    <li class={styles.card}>
      <div class={styles.cardHead}>
        <span class={styles.cardTitle}>{pick(spec().name)}</span>
        {/* 아직 실현되지 않은 구상(공상 과학)이면 꼬리표 */}
        <Show when={spec().sf}>
          <span class={styles.tag}>{t('build.sf')}</span>
        </Show>
      </div>
      <p class={styles.small}>{pick(spec().effect)}</p>
      <dl class={styles.preview}>
        <dt>{t('build.site')}</dt>
        <dd>{pick(spec().site)}</dd>
        <dt>{t('build.cost')}</dt>
        <dd>{formatMoney(projectCost(world(), props.kind), l())}</dd>
        <dt>{t('build.time')}</dt>
        <dd>
          {t('common.years', { n: formatNumber(spec().buildYears, l()) })}
        </dd>
        {/* 사람이 사는 시설이면 수용 인원 */}
        <Show when={spec().population}>
          <dt>{t('build.people')}</dt>
          <dd>{formatPeople(spec().population!, l())}</dd>
        </Show>
        {/* 먼저 지어야 하는 구조물이 있으면 */}
        <Show when={spec().requires}>
          <dt>{t('build.requires')}</dt>
          <dd>
            {spec()
              .requires!.map((r) => pick(PROJECT_BY_KIND[r].name))
              .join(', ')}
          </dd>
        </Show>
      </dl>
      <Show
        when={built()}
        // 아직 안 지었으면 짓기 버튼
        fallback={
          <>
            <Button
              size="sm"
              variant="primary"
              disabled={!check().ok}
              aria-label={t('build.button', { name: pick(spec().name) })}
              // 지을 수 없으면 그 까닭(아래 문단)을 버튼 설명으로 이어 줌
              aria-describedby={!check().ok ? `why-${props.kind}` : undefined}
              onClick={build}
            >
              {t('build.short')}
            </Button>
            <Show when={!check().ok}>
              <p id={`why-${props.kind}`} class={styles.small}>
                {pick(check().message)}
              </p>
            </Show>
          </>
        }
      >
        {/* 지었거나 짓는 중이면 진행 상황 */}
        {(s) => (
          <p class={isComplete(world(), s()) ? styles.good : styles.warn}>
            {isComplete(world(), s())
              ? t('build.done')
              : t('build.building', {
                  percent: formatPercent(projectProgress(world(), s()), l()),
                })}
          </p>
        )}
      </Show>
    </li>
  )
}

/** 거대 우주 구조물과 시설 */
export function BuildPanel() {
  // '바로 완공'을 켰는지
  const [instant, setInstant] = createSignal(false)
  const feedback = createActionMessage()
  // 미션 중에는 바로 완공을 쓸 수 없음
  const inMission = () => world().mission?.status === 'running'
  // 카드가 알려 준 결과를 안내에 띄움
  const onResult = (text: Text, failed: boolean) =>
    feedback.report({ ok: !failed, message: text })
  return (
    <div class={styles.panel}>
      <p class={styles.intro}>{t('build.intro')}</p>
      <CivLevelPicker />
      <DrakeCalculator />
      {/* <label>로 감싸면 글자를 눌러도 체크됩니다 */}
      <label class={styles.check}>
        <input
          type="checkbox"
          checked={instant() && !inMission()}
          disabled={inMission()}
          onChange={(e) => setInstant(e.currentTarget.checked)}
        />
        {t('build.instant')}
      </label>
      <StatusMessage message={feedback.message()} tone={feedback.tone()} />
      <For each={CATEGORIES}>
        {(category) => (
          <section aria-labelledby={`build-${category}`} class={styles.panel}>
            <h3 id={`build-${category}`} class={styles.caption}>
              {pick(CATEGORY_NAME[category])}
            </h3>
            <ul class={styles.cards}>
              <For each={PROJECTS.filter((p) => p.category === category)}>
                {(p) => (
                  <ProjectCard
                    kind={p.kind}
                    instant={instant() && !inMission()}
                    onResult={onResult}
                  />
                )}
              </For>
            </ul>
          </section>
        )}
      </For>
    </div>
  )
}
