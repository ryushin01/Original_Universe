/**
 * "따로 받는 묶음"을 다루는 도우미입니다.
 *
 * 긴 설명(전승 94종, 별·은하 설명)을 첫 화면 묶음에 넣으면 처음 받는 JS가 커집니다.
 * 그래서 `import('...')`(동적 import)로 떼어 두면 Vite가 별도 파일로 만들고, 부르는 순간에 받습니다.
 */
import { createSignal, onCleanup, onMount } from 'solid-js'
import type { Accessor } from 'solid-js'
import { whenIdle } from '@/shared/lib'

/** 받지 못했을 때 다시 시도하는 간격 (밀리초). 시도할 때마다 이 값의 1배, 2배로 늘립니다 */
const RETRY_MS = 5000
// 시도 횟수
const RETRIES = 3

/**
 * 따로 받는 묶음을 한 번만 받게 하는 함수를 만듭니다 (첫 화면 묶음에 넣지 않고 처음 부를 때 받음).
 * 받지 못하면 기억해 둔 실패를 지워 다음에 다시 받을 수 있게 합니다.
 */
export function lazyChunk<T>(load: () => Promise<T>): () => Promise<T> {
  // 받는 중이거나 받은 결과의 Promise를 기억해 둡니다. 여러 곳에서 불러도 요청은 한 번만 나갑니다
  let pending: Promise<T> | null = null
  // ??= 는 "왼쪽이 null·undefined일 때만 대입". 처음 부를 때만 load()를 실행합니다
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
  // 처음 값을 주지 않으면 undefined로 시작합니다
  const [chunk, setChunk] = createSignal<T>()
  onMount(() => {
    // 실패한 횟수
    let tries = 0
    // 지금 걸어 둔 예약(유휴 콜백이나 재시도 타이머)을 취소하는 함수
    let cancel = () => {}
    // 받아서 신호에 넣음. 값이 함수일 수도 있으므로 setChunk(() => value)처럼 감싸 "값 그대로" 넣습니다
    const run = () => {
      load()
        .then((value) => setChunk(() => value))
        .catch(() => {
          tries += 1
          // 정한 횟수만큼 실패했으면 그만둠
          if (tries >= RETRIES) return
          // 실패할수록 더 오래 기다렸다가 다시 시도
          const timer = setTimeout(run, RETRY_MS * tries)
          cancel = () => clearTimeout(timer)
        })
    }
    // 한도를 주지 않았으면 바로, 줬으면 한가할 때 받음
    if (idleTimeoutMs === undefined) run()
    else cancel = whenIdle(run, idleTimeoutMs)
    // 화면을 떠난 뒤에는 다시 받지 않음
    onCleanup(() => cancel())
  })
  return chunk
}
