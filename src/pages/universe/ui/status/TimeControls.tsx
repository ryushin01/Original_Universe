/**
 * 시간 조작: 재생·멈춤 버튼, 지금 날짜, 시간 속도 슬라이더, 처음으로 버튼.
 */
import { Index, Show } from 'solid-js'
import { locale } from '@/shared/i18n'
import { Button, RangeField } from '@/shared/ui'
import { cn, formatYears } from '@/shared/lib'
import { world, worldActions } from '../../model/world/store'
import { SPEEDS, isOrbitFrozen } from '../../model/world/time'
import { sunAgeGyr } from '../../model/solar/sun'
import { formatSimDate } from '../../model/world/text'
import { pick, t } from '../i18n'
import styles from './status.module.css'

/** 재생·멈춤, 날짜, 시간 속도 */
export function TimeControls() {
  // world()에서 필요한 값만 꺼내는 작은 함수들
  const running = () => world().running
  const speed = () => world().speedIndex
  // 속도 설명: N체 계산 중인지, 빠른 속도라 공전을 멈춰 보이는지, 평소인지
  const note = () =>
    world().nbody
      ? t('time.nbody')
      : isOrbitFrozen(speed())
        ? t('time.frozen')
        : t('time.moving')
  // 느린 속도에서는 시각까지
  const date = () => formatSimDate(world().year, locale(), speed() <= 1)
  return (
    <section aria-labelledby="time-title" class={styles.block}>
      <h3 id="time-title" class={styles.heading}>
        {t('time.title')}
      </h3>
      <div class={styles.row}>
        <button
          type="button"
          class={cn(styles.ringButton, running() && styles.playing)}
          onClick={() => worldActions.setRunning(!running())}
          // 미션이 끝나 결과를 보는 동안에는 재생·멈춤을 끔
          disabled={
            world().mission?.status !== undefined &&
            world().mission?.status !== 'running'
          }
        >
          {/* 재생이면 ▶, 재생 중이면 ⏸ 그림 (장식이라 숨김) */}
          <svg width="20" height="20" viewBox="0 0 20 20" aria-hidden="true">
            <Show
              when={running()}
              fallback={<path d="M6 3.5v13l11-6.5z" fill="currentColor" />}
            >
              <path
                d="M5 3.5h3.5v13H5zM11.5 3.5H15v13h-3.5z"
                fill="currentColor"
              />
            </Show>
          </svg>
          {/* 버튼 이름은 숨김 글자로 줍니다. 상태에 따라 '재생'/'멈춤'으로 바뀜 */}
          <span class="sr-only">
            {running() ? t('time.pause') : t('time.play')}
          </span>
        </button>
        <p class={styles.date}>
          <span class="label-caps">{t('time.date')}</span>
          {/* 느린 속도에서는 시각까지 보여 줌 */}
          <span class={styles.dateValue}>
            {/* 읽어 주는 글자는 통째로 두고, 보이는 글자만 한 글자씩 나눔(숫자를 하나씩 끊어 읽지 않게) */}
            <span class="sr-only">{date()}</span>
            <span aria-hidden="true">
              {/* 0.2초마다 바뀌므로 자리(Index)로 그려 글자만 갈아 끼움 */}
              <Index each={[...date()]}>
                {(char) => (
                  <span classList={{ [styles.digit]: /\d/.test(char()) }}>
                    {char()}
                  </span>
                )}
              </Index>
            </span>
          </span>
          <span class={styles.small}>
            {t('time.sunAge', {
              age: formatYears(
                Number((sunAgeGyr(world().year) * 1e9).toPrecision(4)),
                locale(),
              ),
            })}
          </span>
        </p>
      </div>
      <RangeField
        label={t('time.speed')}
        min={0}
        max={SPEEDS.length - 1}
        value={speed()}
        // 슬라이더 값(번호) 대신 '1일/초' 같은 이름을 보여 주고 읽어 줌
        valueText={pick(SPEEDS[speed()].label)}
        onInput={(value) => worldActions.setSpeed(value)}
        description={note()}
      />
      <div class={styles.actions}>
        <Button
          size="sm"
          onClick={() => worldActions.reset()}
          // 미션 중에는 처음으로 되돌릴 수 없음
          disabled={world().mission?.status === 'running'}
        >
          {t('time.reset')}
        </Button>
      </div>
    </section>
  )
}
