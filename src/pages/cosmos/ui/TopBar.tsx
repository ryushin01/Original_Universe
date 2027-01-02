/** 왼쪽 위 단추 넷: 지구로 돌아가기, 둘러보기, 사진 저장, 공유 */
import { For, Show, createSignal, onCleanup, onMount } from 'solid-js'
import type { JSX } from 'solid-js'
import { BASE } from '@/shared/config'
import { LOCALES, locale, setLocale } from '@/shared/i18n'
import { t } from './i18n'
import { CameraIcon, CompassIcon, ShareIcon } from './icons'
import styles from './TopBar.module.css'

/** 단추를 누르면 열리고, 밖을 누르거나 Escape를 누르면 닫히는 창 */
function Menu(props: {
  label: string
  icon: JSX.Element
  text?: string
  kind: 'explore' | 'share'
  children: (close: () => void) => JSX.Element
}) {
  const [open, setOpen] = createSignal(false)
  let root: HTMLDivElement | undefined
  let button: HTMLButtonElement | undefined
  onMount(() => {
    const outside = (event: PointerEvent) => {
      if (event.target instanceof Node && !root?.contains(event.target))
        setOpen(false)
    }
    // 창이 열려 있을 때의 Escape는 정보 창까지 닫지 않도록 여기서 멈춤
    const escape = (event: KeyboardEvent) => {
      if (event.key !== 'Escape' || !open()) return
      event.stopImmediatePropagation()
      setOpen(false)
      button?.focus()
    }
    // 초점이 창 밖으로 나가면 닫음
    const left = (event: FocusEvent) => {
      if (event.target instanceof Node && !root?.contains(event.target))
        setOpen(false)
    }
    document.addEventListener('pointerdown', outside)
    document.addEventListener('keydown', escape, true)
    document.addEventListener('focusin', left)
    onCleanup(() => {
      document.removeEventListener('pointerdown', outside)
      document.removeEventListener('keydown', escape, true)
      document.removeEventListener('focusin', left)
    })
  })
  return (
    <div ref={root} class={styles.menu} data-kind={props.kind}>
      <button
        ref={button}
        type="button"
        class={styles.round}
        data-wide={props.text ? 'true' : undefined}
        aria-label={props.label}
        aria-expanded={open()}
        onClick={() => setOpen(!open())}
      >
        {props.icon}
        <Show when={props.text}>
          <span>{props.text}</span>
        </Show>
      </button>
      <Show when={open()}>
        <div class={styles.popup}>{props.children(() => setOpen(false))}</div>
      </Show>
    </div>
  )
}

interface Props {
  onBack: () => void
  onFilm: () => void
  onPhoto: () => void
  onMission: () => void
  shareUrl: () => string
  onSay: (text: string) => void
  places: { label: string; go: () => void }[]
}

/** 형제 프로젝트의 주소 (같은 GitHub Pages 아래) */
export const TERRANOVA = '/TerraNova/'
/** 그 안의 날씨 지구본. "지구로 돌아가기"가 가는 곳 */
export const WEATHER = `${TERRANOVA}weather/`

export function TopBar(props: Props) {
  const copy = async (close: () => void) => {
    try {
      await navigator.clipboard.writeText(props.shareUrl())
      props.onSay(t('share.copied'))
    } catch {
      props.onSay(t('share.copyFailed'))
    }
    close()
  }
  const canShare = typeof navigator !== 'undefined' && 'share' in navigator
  return (
    <div class={styles.bar}>
      <a
        class={styles.back}
        href={WEATHER}
        onClick={(event) => {
          if (event.metaKey || event.ctrlKey || event.shiftKey) return
          event.preventDefault()
          props.onBack()
        }}
      >
        <span aria-hidden="true">←&nbsp;</span>
        <span class={styles.long}>{t('nav.back')}</span>
        <span class={styles.brief}>{t('nav.backShort')}</span>
      </a>
      <Menu
        kind="explore"
        label={t('nav.explore')}
        text={t('nav.explore')}
        icon={<CompassIcon />}
      >
        {(close) => (
          <>
            <div class={styles.columns}>
              <section>
                <h2>{t('explore.modes')}</h2>
                <ul class={styles.modes}>
                  <li data-here="true">
                    <span>
                      <b>{t('explore.cosmos')}</b> <em>{t('explore.here')}</em>
                      <small>{t('explore.cosmosNote')}</small>
                    </span>
                  </li>
                  <li>
                    <a href={BASE}>
                      <b>{t('explore.simulator')}</b>
                      <small>{t('explore.simulatorNote')}</small>
                    </a>
                  </li>
                  <li>
                    <a href={`${WEATHER}?from=cosmos`}>
                      <b>{t('explore.weather')}</b>
                      <small>{t('explore.weatherNote')}</small>
                    </a>
                  </li>
                  <li>
                    <a href={TERRANOVA}>
                      <b>{t('explore.terranova')}</b>
                      <small>{t('explore.terranovaNote')}</small>
                    </a>
                  </li>
                  <li>
                    <button
                      type="button"
                      onClick={() => {
                        close()
                        props.onFilm()
                      }}
                    >
                      <b>{t('explore.voyage')}</b>
                      <small>{t('explore.voyageNote')}</small>
                    </button>
                  </li>
                  <li>
                    <button
                      type="button"
                      onClick={() => {
                        close()
                        props.onMission()
                      }}
                    >
                      <b>{t('mission.title')}</b>
                      <small>{t('mission.lead')}</small>
                    </button>
                  </li>
                </ul>
                <h2>{t('explore.language')}</h2>
                <div class={styles.languages}>
                  <For each={LOCALES}>
                    {(value) => (
                      <button
                        type="button"
                        lang={value}
                        aria-pressed={locale() === value}
                        onClick={() => setLocale(value)}
                      >
                        {value === 'ko' ? '한국어' : 'English'}
                      </button>
                    )}
                  </For>
                </div>
              </section>
              <section>
                <h2>{t('explore.places')}</h2>
                <ul class={styles.places}>
                  <For each={props.places}>
                    {(place) => (
                      <li>
                        <button
                          type="button"
                          onClick={() => {
                            close()
                            place.go()
                          }}
                        >
                          {place.label}
                        </button>
                      </li>
                    )}
                  </For>
                </ul>
              </section>
            </div>
            <button
              type="button"
              class={styles.copy}
              onClick={() => void copy(close)}
            >
              {t('share.copy')}
            </button>
            <p class={styles.foot}>{t('explore.foot')}</p>
          </>
        )}
      </Menu>
      <button
        type="button"
        class={styles.round}
        aria-label={t('nav.photo')}
        onClick={() => props.onPhoto()}
      >
        <CameraIcon />
      </button>
      <Menu kind="share" label={t('nav.share')} icon={<ShareIcon />}>
        {(close) => (
          <ul class={styles.share}>
            <li>
              <button type="button" onClick={() => void copy(close)}>
                {t('share.copy')}
              </button>
            </li>
            <Show when={canShare}>
              <li>
                <button
                  type="button"
                  onClick={() => {
                    close()
                    navigator
                      .share({ url: props.shareUrl(), title: t('page.title') })
                      .catch(() => {})
                  }}
                >
                  {t('share.device')}
                </button>
              </li>
            </Show>
            <For
              each={[
                ['WhatsApp', 'https://wa.me/?text='],
                ['Facebook', 'https://www.facebook.com/sharer/sharer.php?u='],
                ['X', 'https://x.com/intent/post?url='],
                ['Bluesky', 'https://bsky.app/intent/compose?text='],
              ]}
            >
              {([name, url]) => (
                <li>
                  <a
                    href={`${url}${encodeURIComponent(props.shareUrl())}`}
                    target="_blank"
                    rel="noopener noreferrer"
                  >
                    {name}
                  </a>
                </li>
              )}
            </For>
            <li>
              <a
                href={`mailto:?subject=${encodeURIComponent(t('page.title'))}&body=${encodeURIComponent(props.shareUrl())}`}
              >
                {t('share.mail')}
              </a>
            </li>
          </ul>
        )}
      </Menu>
    </div>
  )
}
