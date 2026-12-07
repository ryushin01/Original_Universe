import { createSignal, onCleanup, onMount } from 'solid-js'
import type { Accessor } from 'solid-js'
import { whenIdle } from '@/shared/lib'

/** 받지 못했을 때 다시 시도하는 간격 (밀리초)과 횟수 */
const RETRY_MS = 5000
const RETRIES = 3

/**
 * 따로 받는 묶음을 한 번만 받게 하는 함수를 만듭니다 (첫 화면 묶음에 넣지 않고 처음 부를 때 받음).
 * 받지 못하면 기억해 둔 실패를 지워 다음에 다시 받을 수 있게 합니다.
 */
export function lazyChunk<T>(load: () => Promise<T>): () => Promise<T> {
  let pending: Promise<T> | null = null
  return () =>
    (pending ??= load().catch((error: unknown) => {
      pending = null
      throw error
    }))
}

/**
 * 컴포넌트에서 쓰는 따로 받는 묶음: 받기 전에는 undefined.
 * 사전 렌더링한 HTML과 처음 이어받는 화면이 같도록 마운트한 뒤에만 받습니다.
 * `idleTimeoutMs`를 주면 화면을 그린 뒤 한가할 때 받고, 없으면 바로 받습니다.
 * 잠깐 연결이 끊겼으면 조금 뒤 다시 받습니다 (받지 못해도 화면은 그대로 씀).
 */
export function createChunk<T>(
  load: () => Promise<T>,
  idleTimeoutMs?: number,
): Accessor<T | undefined> {
  const [chunk, setChunk] = createSignal<T>()
  onMount(() => {
    let tries = 0
    let cancel = () => {}
    const run = () => {
      load()
        .then((value) => setChunk(() => value))
        .catch(() => {
          tries += 1
          if (tries >= RETRIES) return
          const timer = setTimeout(run, RETRY_MS * tries)
          cancel = () => clearTimeout(timer)
        })
    }
    if (idleTimeoutMs === undefined) run()
    else cancel = whenIdle(run, idleTimeoutMs)
    // 화면을 떠난 뒤에는 다시 받지 않음
    onCleanup(() => cancel())
  })
  return chunk
}
