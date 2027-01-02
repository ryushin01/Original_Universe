/**
 * 미션 창: 고르기 → 찾기·고르기 걸음 → 빛줄기를 지나 날씨 지구본으로.
 * 지도에서 무엇을 눌렀는지는 CosmosPage가 picked로 알려 주고, 맞으면 이 창이 다음 걸음을 보입니다.
 */
import {
  For,
  Match,
  Show,
  Switch,
  createEffect,
  createSignal,
  on,
} from 'solid-js'
import { MISSIONS, bestOf, findPoints, passOn } from '../../model/mission'
import type { Case, Mission as Plan } from '../../model/mission'
import type { Thing } from '../../model/things'
import { Shell } from '../Card'
import { pick, t } from '../i18n'
import card from '../Card.module.css'
import styles from './Mission.module.css'

interface Props {
  /** 바로 시작할 미션(날씨 지구본에서 넘어온 경우) */
  start?: Plan
  /** 지도에서 마지막으로 고른 것 */
  picked?: Thing
  /** 우주선 이름표를 켬 */
  onCraft: () => void
  /** 찾았음: 그 곁의 우주선을 보임 */
  onFound: (run: Case) => void
  onLeave: (query: string) => void
  onClose: () => void
}

interface Run {
  plan: Plan
  now: Case
  step: number
  wrong: number
  points: number
  /** 방금 누른, 틀린 것 */
  missed?: Thing
  solved: boolean
  way: string
  hours: number
}

const draw = (plan: Plan, last?: string): Case => {
  // 이어서 하면 앞과 다른 판이 나오게
  const rest = plan.cases.filter((one) => one.id !== last)
  const from = rest.length ? rest : plan.cases
  return from[Math.floor(Math.random() * from.length)]
}

export function Mission(props: Props) {
  const [run, setRun] = createSignal<Run>()
  const begin = (plan: Plan) => {
    const now = draw(plan)
    setRun({
      plan,
      now,
      step: 0,
      wrong: 0,
      points: 0,
      solved: false,
      way: '',
      hours: 0,
    })
    if (now.steps.some((step) => step.kind === 'find' && step.craft))
      props.onCraft()
  }
  // eslint-disable-next-line solid/reactivity -- 넘어온 미션은 창이 열릴 때 한 번만 시작
  if (props.start) begin(props.start)

  createEffect(
    on(
      () => props.picked,
      (thing) => {
        const now = run()
        const step = now?.now.steps[now.step]
        if (!thing || !now || step?.kind !== 'find' || now.solved) return
        if (thing.key !== step.answer) {
          setRun({ ...now, wrong: now.wrong + 1, missed: thing })
          return
        }
        setRun({
          ...now,
          solved: true,
          missed: undefined,
          points: now.points + findPoints(now.wrong),
        })
        props.onFound(now.now)
      },
      { defer: true },
    ),
  )
  const next = (now: Run) =>
    setRun({ ...now, step: now.step + 1, solved: false })

  return (
    <Shell
      kicker={t('mission.kicker')}
      title={
        run() ? pick(run()?.plan.name ?? MISSIONS[0].name) : t('mission.title')
      }
      onClose={props.onClose}
      roomy
    >
      <Show
        when={run()}
        fallback={
          <>
            <p class={card.soft}>{t('mission.lead')}</p>
            <ul class={styles.list}>
              <For each={MISSIONS}>
                {(plan) => (
                  <li>
                    <h3>{pick(plan.name)}</h3>
                    <p>{pick(plan.lead)}</p>
                    <div>
                      <button
                        type="button"
                        class={styles.go}
                        onClick={() => begin(plan)}
                      >
                        {t('mission.start')}
                      </button>
                      <Show when={bestOf(plan.id) !== undefined}>
                        <small>
                          {t('mission.best', { n: bestOf(plan.id) ?? 0 })}
                        </small>
                      </Show>
                    </div>
                  </li>
                )}
              </For>
            </ul>
            <p class={card.soft}>{t('mission.note')}</p>
          </>
        }
      >
        {(now) => {
          const step = () => now().now.steps.at(now().step)
          const total = () => now().now.steps.length + 1
          return (
            <>
              <p class={styles.steps}>
                <span>
                  {t('mission.step', { n: now().step + 1, total: total() })}
                </span>
                <For each={Array.from({ length: total() })}>
                  {(_, i) => (
                    <i data-done={i() <= now().step} aria-hidden="true" />
                  )}
                </For>
              </p>
              <Switch
                fallback={
                  <>
                    <p class={card.lead}>{t('mission.ready')}</p>
                    <p>{pick(now().now.leave)}</p>
                    <button
                      type="button"
                      class={styles.go}
                      onClick={() =>
                        props.onLeave(
                          passOn(now().plan.id, {
                            id: now().now.id,
                            way: now().way,
                            hours: now().hours,
                            points: now().points,
                          }),
                        )
                      }
                    >
                      {t('mission.leave')}
                    </button>
                  </>
                }
              >
                <Match when={findOf(step())}>
                  {(find) => (
                    <>
                      <p class={card.lead}>{pick(find().title)}</p>
                      <Show
                        when={!now().solved}
                        fallback={
                          <>
                            <p role="status">{pick(find().found)}</p>
                            <p class={card.soft}>
                              {t('mission.gained', {
                                n: findPoints(now().wrong),
                              })}
                            </p>
                            <button
                              type="button"
                              class={styles.go}
                              onClick={() => next(now())}
                            >
                              {t('mission.next')}
                            </button>
                          </>
                        }
                      >
                        <p>{pick(find().story)}</p>
                        <ol class={styles.clues} aria-live="polite">
                          <For each={find().clues.slice(0, now().wrong + 1)}>
                            {(clue) => <li>{pick(clue)}</li>}
                          </For>
                        </ol>
                        <p class={styles.missed} role="status">
                          <Show when={now().missed}>
                            {(thing) =>
                              t('mission.missed', { name: pick(thing().name) })
                            }
                          </Show>
                        </p>
                      </Show>
                    </>
                  )}
                </Match>
                <Match when={askOf(step())}>
                  {(ask) => (
                    <>
                      <p class={card.lead}>{pick(ask().title)}</p>
                      <p>{pick(ask().story)}</p>
                      <ul class={styles.options}>
                        <For each={ask().options}>
                          {(option) => (
                            <li>
                              <button
                                type="button"
                                onClick={() =>
                                  next({
                                    ...now(),
                                    way: option.id,
                                    hours: option.hours,
                                    points: now().points + option.points,
                                  })
                                }
                              >
                                <b>{pick(option.name)}</b>
                                <span>{pick(option.note)}</span>
                              </button>
                            </li>
                          )}
                        </For>
                      </ul>
                    </>
                  )}
                </Match>
              </Switch>
            </>
          )
        }}
      </Show>
    </Shell>
  )
}

type Step = Case['steps'][number]
const findOf = (step?: Step) => (step?.kind === 'find' ? step : undefined)
const askOf = (step?: Step) => (step?.kind === 'ask' ? step : undefined)
