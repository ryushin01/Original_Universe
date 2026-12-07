/**
 * 테스트: 브라우저 도우미
 */
import { createRoot } from 'solid-js'
import {
  createMediaQuery,
  prefersReducedMotion,
  whenIdle,
  withViewTransition,
} from './browser'
import { keysOf, sameList } from './object'

/** jsdom에는 matchMedia가 없어 흉내 냄: 맞는지와 'change' 알림을 테스트가 정함 */
function stubMatchMedia(matches: boolean) {
  const listeners = new Set<(event: { matches: boolean }) => void>()
  const list = {
    matches,
    addEventListener: (
      _type: string,
      listener: (event: { matches: boolean }) => void,
      options?: { signal?: AbortSignal },
    ) => {
      listeners.add(listener)
      options?.signal?.addEventListener('abort', () =>
        listeners.delete(listener),
      )
    },
  }
  vi.stubGlobal(
    'matchMedia',
    vi.fn(() => list),
  )
  return {
    change: (next: boolean) => listeners.forEach((l) => l({ matches: next })),
    count: () => listeners.size,
  }
}

describe('브라우저 도우미', () => {
  afterEach(() => {
    vi.unstubAllGlobals()
    vi.useRealTimers()
  })

  it('matchMedia가 없으면 동작 줄이기를 꺼진 것으로 본다', () => {
    expect(prefersReducedMotion()).toBe(false)
  })

  it('미디어 쿼리 신호는 마운트 뒤 실제 값이 되고 바뀌면 따라 바뀌며, 정리하면 그만 듣는다', () => {
    const media = stubMatchMedia(true)
    const { matches, dispose } = createRoot((dispose) => ({
      matches: createMediaQuery('(min-width: 960px)'),
      dispose,
    }))
    expect(matches()).toBe(true)
    expect(prefersReducedMotion()).toBe(true)
    media.change(false)
    expect(matches()).toBe(false)
    dispose()
    expect(media.count()).toBe(0)
  })

  it('한가할 때 실행하고(없으면 타이머), 취소하면 실행하지 않는다', () => {
    vi.useFakeTimers()
    const run = vi.fn()
    whenIdle(run, 1000, 200)
    vi.advanceTimersByTime(199)
    expect(run).not.toHaveBeenCalled()
    vi.advanceTimersByTime(1)
    expect(run).toHaveBeenCalledTimes(1)
    whenIdle(run, 1000)()
    vi.runAllTimers()
    expect(run).toHaveBeenCalledTimes(1)

    const cancelIdle = vi.fn()
    vi.stubGlobal(
      'requestIdleCallback',
      vi.fn((callback: () => void) => {
        callback()
        return 7
      }),
    )
    vi.stubGlobal('cancelIdleCallback', cancelIdle)
    whenIdle(run, 1000)()
    expect(run).toHaveBeenCalledTimes(2)
    expect(cancelIdle).toHaveBeenCalledWith(7)
  })

  it('화면 전환을 지원하면 감싸서, 아니거나 동작 줄이기면 바로 바꾼다', () => {
    const update = vi.fn()
    withViewTransition(update)
    expect(update).toHaveBeenCalledTimes(1)

    const start = vi.fn()
    Object.defineProperty(document, 'startViewTransition', {
      value: start,
      configurable: true,
    })
    try {
      withViewTransition(update)
      expect(start).toHaveBeenCalledWith(update)
      stubMatchMedia(true)
      withViewTransition(update)
      expect(start).toHaveBeenCalledTimes(1)
      expect(update).toHaveBeenCalledTimes(2)
    } finally {
      Reflect.deleteProperty(document, 'startViewTransition')
    }
  })

  it('객체의 키와 목록 비교', () => {
    expect(keysOf({ a: 1, b: 2 })).toEqual(['a', 'b'])
    expect(sameList([1, 2], [1, 2])).toBe(true)
    expect(sameList([1, 2], [1, 3])).toBe(false)
    expect(sameList([1], [1, 2])).toBe(false)
  })
})
