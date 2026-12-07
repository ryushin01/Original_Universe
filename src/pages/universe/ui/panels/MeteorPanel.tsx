/**
 * 유성우 탭: 해마다 오는 유성우의 다음 극대일을 보여 주고, 그날로 가거나 유성 폭풍을 일으킵니다.
 */
import { For, createMemo } from 'solid-js'
import { locale } from '@/shared/i18n'
import { Button, StatusMessage } from '@/shared/ui'
import { formatSig } from '@/shared/lib'
import { METEOR_SHOWERS, nextPeakYear } from '../../model/hazards/meteors'
import { world, worldActions } from '../../model/world/store'
import { currentShower, isRemoved } from '../../model/world/selectors'
import { formatSimDate } from '../../model/world/text'
import { viewActions } from '../../model/view'
import { createActionMessage, pick, t } from '../i18n'
import styles from './panels.module.css'

/** 연간 유성우와 유성 폭풍 */
export function MeteorPanel() {
  const feedback = createActionMessage()
  const l = () => locale()
  // 날짜(일 단위)가 바뀔 때만 다시 계산하려고 둔 메모.
  // createMemo는 결과가 같으면 아래쪽을 다시 계산하지 않으므로, 0.2초마다 바뀌는 world()를 "하루에 한 번"으로 줄여 줍니다
  const day = createMemo(() => Math.floor(world().year * 365.25))
  // 유성우마다 다음 극대일
  const peaks = createMemo(() => {
    const year = day() / 365.25
    return METEOR_SHOWERS.map((s) => ({
      shower: s,
      peak: nextPeakYear(s, year),
    }))
  })
  // 지금 보이는 유성우 (없으면 undefined)
  const now = () => currentShower(world())
  // 지구가 사라졌으면 유성우도 없음
  const earthGone = () => isRemoved(world(), 'earth')

  // '보러 가기': 극대 전날로 시간을 건너뜀
  const goTo = (id: string) => {
    const shower = METEOR_SHOWERS.find((m) => m.id === id)
    if (!shower) return
    // 목록은 하루 단위로만 다시 계산하므로 지금 시각으로 다시 구함
    const peak = nextPeakYear(shower, world().year)
    // 극대 전날
    const eve = peak - 1 / 365.25
    // 이미 극대 전날이 지났으면 건너뛸 필요 없이 재생하면 됨 (빠른 속도면 극대를 놓치므로 느리게)
    if (eve <= world().year) {
      worldActions.setSpeed(0)
      viewActions.selectIn('solar', 'earth')
      feedback.say(() =>
        t('meteor.soon', {
          name: pick(shower.name),
          date: formatSimDate(peak, l()),
        }),
      )
      return
    }
    const result = worldActions.jumpTo(eve)
    // 실패했거나 근접 통과로 도중에 멈췄으면 그 이유를 그대로 알림
    if (!result.ok || result.interrupted) {
      feedback.report(result)
      return
    }
    // 가장 느린 속도로 두고 지구를 봄
    worldActions.setSpeed(0)
    viewActions.selectIn('solar', 'earth')
    feedback.say(() => t('meteor.jumped', { name: pick(shower.name) }))
  }

  return (
    <div class={styles.panel}>
      <p class={styles.intro}>{t('meteor.intro')}</p>
      <p class={styles.small}>
        {now()
          ? t('meteor.now', {
              name: pick(now()!.shower.name),
              zhr: formatSig(now()!.zhr, l(), 2),
            })
          : t('meteor.quiet')}
      </p>
      <div
        class={styles.tableWrap}
        // 표가 넘쳐 가로로 스크롤되는 영역. 키보드로도 스크롤할 수 있게 초점을 받고(tabIndex), 이름 있는 region으로 둡니다
        tabIndex={0}
        role="region"
        aria-labelledby="meteor-caption"
      >
        <table class={styles.table}>
          {/* 표 제목 */}
          <caption id="meteor-caption">{t('meteor.caption')}</caption>
          <thead>
            <tr>
              {/* scope="col"은 "이 칸이 그 열의 머리"임을 화면 낭독기에 알립니다 */}
              <th scope="col">{t('meteor.name')}</th>
              <th scope="col">{t('meteor.peak')}</th>
              <th scope="col">{t('meteor.zhr')}</th>
              <th scope="col">{t('meteor.actions')}</th>
            </tr>
          </thead>
          <tbody>
            <For each={peaks()}>
              {(entry) => (
                <tr>
                  {/* 행의 머리 칸: 유성우 이름과 모천체 */}
                  <th scope="row">
                    {pick(entry.shower.name)}
                    <span class={styles.small}>
                      <br />
                      {t('meteor.parent')}: {pick(entry.shower.parent)}
                    </span>
                  </th>
                  <td>{formatSimDate(entry.peak, l())}</td>
                  <td>{entry.shower.zhr}</td>
                  <td>
                    <div class={styles.presets}>
                      <Button
                        size="sm"
                        disabled={earthGone()}
                        // 행마다 같은 글자의 버튼이 있으므로 이름에 유성우를 넣어 구분
                        aria-label={t('meteor.goNamed', {
                          name: pick(entry.shower.name),
                        })}
                        onClick={() => goTo(entry.shower.id)}
                      >
                        {t('meteor.go')}
                      </Button>
                      <Button
                        size="sm"
                        disabled={earthGone()}
                        aria-label={t('meteor.stormNamed', {
                          name: pick(entry.shower.name),
                        })}
                        onClick={() => {
                          feedback.report(
                            worldActions.startMeteorStorm(entry.shower.id),
                          )
                        }}
                      >
                        {t('meteor.storm')}
                      </Button>
                    </div>
                  </td>
                </tr>
              )}
            </For>
          </tbody>
        </table>
      </div>
      <StatusMessage message={feedback.message()} tone={feedback.tone()} />
    </div>
  )
}
