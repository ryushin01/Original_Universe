/**
 * 소개 화면의 머리말입니다: 왼쪽 위 로고, 구간 메뉴, 언어 전환, 오른쪽 세로 링크(저장소·Storybook).
 */
import { For } from 'solid-js'
import type { JSX } from 'solid-js'
import { Logotype } from '@/shared/ui'
import { cn } from '@/shared/lib'
import { BASE, REPOSITORY_URL } from '@/shared/config'
import { t } from '../i18n'
import { JOURNEY, stopElementId } from './journey'
import { activeStop, phase } from './journeyState'
import styles from './IntroBar.module.css'

/** 소개 화면의 머리말: 왼쪽 위 로고, 구간 메뉴, 언어, 오른쪽 세로 링크 (불러오는 동안은 언어만) */
export function IntroBar(props: { languages: JSX.Element }) {
  // 불러오는 동안에는 언어 전환만 쓰게 합니다. inert 속성은 true일 때만 붙여야 해서 아니면 undefined
  const hidden = () => (phase() === 'loading' ? true : undefined)
  return (
    <header class={cn(styles.bar, hidden() && styles.loading)}>
      <a
        href={`#${stopElementId('earth')}`}
        class={styles.brand}
        aria-label={t('intro.home')}
        // inert: 그 요소와 안쪽 전체를 클릭·초점·화면 낭독기에서 빼는 HTML 속성
        inert={hidden()}
      >
        <Logotype decorative />
      </a>
      {/* 구간 메뉴. 평범한 #링크라 스크립트 없이도 그 구간으로 이동합니다 */}
      <nav aria-label={t('intro.nav')} class={styles.nav} inert={hidden()}>
        <ul>
          <For each={JOURNEY}>
            {(stop) => (
              <li>
                <a
                  href={`#${stopElementId(stop.id)}`}
                  // 지금 머문 구간을 화면 낭독기에 알림
                  aria-current={activeStop() === stop.id ? 'true' : undefined}
                >
                  {t(stop.nav)}
                </a>
              </li>
            )}
          </For>
        </ul>
      </nav>
      {/* 언어 전환은 부모가 만들어 넘겨 줍니다 (소개가 닫힌 뒤의 머리글과 같은 컴포넌트를 쓰려고) */}
      <div class={styles.languages}>{props.languages}</div>
      {/* 바깥으로 나가는 링크. 아이콘만 있으므로 aria-label로 이름을 주고 그림은 숨깁니다 */}
      <ul aria-label={t('intro.links')} class={styles.links} inert={hidden()}>
        <li>
          <a href={REPOSITORY_URL} aria-label={t('intro.repository')}>
            <svg viewBox="0 0 24 24" aria-hidden="true">
              <path d="M8 7 3 12l5 5M16 7l5 5-5 5M14 4.5l-4 15" />
            </svg>
          </a>
        </li>
        <li>
          <a href={`${BASE}storybook/`} aria-label={t('intro.storybook')}>
            <svg viewBox="0 0 24 24" aria-hidden="true">
              <path d="M5 4.5h11a3 3 0 0 1 3 3v12H8a3 3 0 0 1-3-3zM5 16.5a3 3 0 0 1 3-3h11M9 8h6" />
            </svg>
          </a>
        </li>
      </ul>
    </header>
  )
}
