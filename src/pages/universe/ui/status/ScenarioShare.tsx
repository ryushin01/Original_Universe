/**
 * 공유·저장: 지금 상태를 주소(?s=…)에 담아 복사하거나 브라우저(localStorage)에 저장합니다.
 * 서버가 없으므로 "공유"는 상태를 짧게 줄여 주소에 넣는 방식입니다.
 */
import { For, Show, createSignal, onMount } from 'solid-js'
import { locale } from '@/shared/i18n'
import { moveStorageKey } from '@/shared/lib'
import { Button, StatusMessage } from '@/shared/ui'
import { world, worldActions } from '../../model/world/store'
import {
  LEGACY_SAVE_KEY,
  MAX_SAVES,
  SAVE_KEY,
  SHARE_PARAM,
  decodeSnapshot,
  encodeSnapshot,
  fromSnapshot,
  toSnapshot,
  validateSnapshot,
} from '../../model/world/snapshot'
import type { Snapshot } from '../../model/world/snapshot'
import { hasPendingEvents } from '../../model/world/selectors'
import { formatSimDate } from '../../model/world/text'
import { createActionMessage, t } from '../i18n'
import { ScenarioCompare } from './ScenarioCompare'
import styles from './status.module.css'

// 저장한 시나리오 한 개
interface Saved {
  name: string
  savedAt: number
  snapshot: Snapshot
}

// 브라우저에 저장한 목록을 읽음. 저장소 값은 사용자가 고칠 수도, 옛 형식일 수도 있으므로 모양을 확인합니다
function readSaves(): Saved[] {
  // 이름을 바꾸기 전의 키에 저장된 것이 있으면 옮김
  moveStorageKey(window.localStorage, LEGACY_SAVE_KEY, SAVE_KEY)
  try {
    // 저장된 글자를 값으로. 깨진 글자면 예외가 나므로 try 안에서
    const raw = JSON.parse(window.localStorage.getItem(SAVE_KEY) ?? '[]')
    if (!Array.isArray(raw)) return []
    // 이름과 시각이 있는 것만 → 스냅숏을 검사해 통과한 것만 → 정한 개수까지
    return raw
      .filter(
        (s) => s && typeof s.name === 'string' && typeof s.savedAt === 'number',
      )
      .map((s) => ({ ...s, snapshot: validateSnapshot(s.snapshot) }))
      .filter((s): s is Saved => s.snapshot !== null)
      .slice(0, MAX_SAVES)
  } catch {
    return []
  }
}

/** 주소의 ?s= 시나리오를 불러옵니다 (불러오면 true) */
export function openSharedScenario(): boolean {
  // 주소의 ?뒤 부분에서 s 값을 꺼냄
  const code = new URLSearchParams(window.location.search).get(SHARE_PARAM)
  if (!code) return false
  // 글자를 스냅숏으로 풀고 검사 (잘못된 값이면 null)
  const snapshot = decodeSnapshot(code)
  if (!snapshot) return false
  worldActions.replace(fromSnapshot(snapshot))
  return true
}

/** 공유 링크 복사와 브라우저 저장 */
export function ScenarioShare() {
  const feedback = createActionMessage()
  // 저장 목록. localStorage는 브라우저에만 있으므로 마운트한 뒤에 읽습니다
  const [saves, setSaves] = createSignal<Saved[]>([])
  // 저장 이름 입력값
  const [name, setName] = createSignal('')
  onMount(() => setSaves(readSaves()))
  // 진행 중인 사건은 저장 형식에 담지 못하므로 끝난 뒤에 저장·공유
  const blocked = () => hasPendingEvents(world())
  // 막힌 까닭을 적은 문단의 id (버튼의 aria-describedby로 이어 줌)
  const blockedHint = () => (blocked() ? 'share-blocked' : undefined)

  // 공유 링크를 만들어 클립보드에 복사
  const share = async () => {
    if (blocked()) return
    // 지금 주소에서 ?와 #뒤를 지우고 s 값만 넣음
    const url = new URL(window.location.href)
    url.search = ''
    url.hash = ''
    url.searchParams.set(SHARE_PARAM, encodeSnapshot(toSnapshot(world())))
    try {
      // 클립보드에 쓰기는 권한이 없으면 실패할 수 있습니다
      await navigator.clipboard.writeText(url.toString())
      feedback.say(() => t('share.copied'))
    } catch {
      // 복사하지 못하면 주소창을 그 주소로 바꿔 직접 복사하게 함
      window.history.replaceState(null, '', url)
      feedback.say(() => t('share.inAddress'))
    }
  }

  // 저장 (폼 제출)
  const save = (event: SubmitEvent) => {
    // 폼의 기본 동작(페이지 이동)을 막음
    event.preventDefault()
    if (blocked()) return
    // 이름을 비워 두면 지금 날짜를 이름으로
    const label = name().trim() || formatSimDate(world().year, locale())
    // 새 항목을 맨 앞에 두고 정한 개수까지만 남김
    const next = [
      {
        name: label.slice(0, 40),
        savedAt: Date.now(),
        snapshot: toSnapshot(world()),
      },
      ...saves(),
    ].slice(0, MAX_SAVES)
    try {
      // 저장소가 가득 찼거나 막혀 있으면 예외가 납니다
      window.localStorage.setItem(SAVE_KEY, JSON.stringify(next))
      setSaves(next)
      setName('')
      feedback.say(() => t('share.saved', { name: label }))
    } catch {
      feedback.say(() => t('share.saveFailed'), false)
    }
  }

  // 불러오기
  const load = (saved: Saved) => {
    worldActions.replace(fromSnapshot(saved.snapshot))
    feedback.say(() => t('share.loaded', { name: saved.name }))
  }

  // 지우기
  const remove = (saved: Saved) => {
    const next = saves().filter((s) => s !== saved)
    try {
      window.localStorage.setItem(SAVE_KEY, JSON.stringify(next))
    } catch {
      // 저장소에 쓰지 못하면 목록을 그대로 두고 알림 (다시 열면 되살아나므로)
      feedback.say(() => t('share.removeFailed', { name: saved.name }), false)
      return
    }
    setSaves(next)
    feedback.say(() => t('share.removed', { name: saved.name }))
  }

  return (
    <details class={styles.block}>
      <summary class={styles.heading}>{t('share.title')}</summary>
      <p class={styles.small}>{t('share.help')}</p>
      <Show when={blocked()}>
        <p id="share-blocked" class={styles.small}>
          {t('share.blocked')}
        </p>
      </Show>
      <div class={styles.actions}>
        <Button
          size="sm"
          onClick={share}
          disabled={blocked()}
          aria-describedby={blockedHint()}
        >
          {t('share.copy')}
        </Button>
      </div>
      {/* <form>으로 감싸 Enter 키로도 저장되게 합니다 */}
      <form class={styles.actions} onSubmit={save}>
        {/* 입력칸의 이름. placeholder만으로는 이름이 되지 않으므로 숨김 레이블을 둡니다 */}
        <label class="sr-only" for="save-name">
          {t('share.name')}
        </label>
        <input
          id="save-name"
          class={styles.input}
          value={name()}
          maxLength={40}
          placeholder={t('share.name')}
          onInput={(e) => setName(e.currentTarget.value)}
        />
        <Button
          size="sm"
          type="submit"
          disabled={blocked()}
          aria-describedby={blockedHint()}
        >
          {t('share.save')}
        </Button>
      </form>
      <Show when={saves().length > 0}>
        <ul class={styles.saves}>
          <For each={saves()}>
            {(saved) => (
              <li>
                <span>{saved.name}</span>
                <span class={styles.actions}>
                  <Button
                    size="sm"
                    onClick={() => load(saved)}
                    // 줄마다 같은 글자의 버튼이 있으므로 이름을 넣어 구분
                    aria-label={t('share.loadNamed', { name: saved.name })}
                  >
                    {t('share.load')}
                  </Button>
                  <Button
                    size="sm"
                    onClick={() => remove(saved)}
                    aria-label={t('share.removeNamed', { name: saved.name })}
                  >
                    {t('share.remove')}
                  </Button>
                </span>
              </li>
            )}
          </For>
        </ul>
      </Show>
      {/* 저장본이 두 개 이상이면 둘을 골라 나란히 비교 */}
      <Show when={saves().length >= 2}>
        <ScenarioCompare saves={saves()} />
      </Show>
      <StatusMessage message={feedback.message()} tone={feedback.tone()} />
    </details>
  )
}
