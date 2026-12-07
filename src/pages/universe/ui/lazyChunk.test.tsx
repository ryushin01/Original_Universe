/**
 * 테스트: 따로 받는 묶음
 * Testing Library 원칙대로 구현이 아니라 사용자가 보는 동작을 검사하고, 요소는 역할·이름(getByRole)으로 찾습니다.
 */
import { render, screen } from '@solidjs/testing-library'
import { createChunk, lazyChunk } from './lazyChunk'

describe('따로 받는 묶음', () => {
  afterEach(() => {
    vi.useRealTimers()
  })

  it('한 번만 받고, 받지 못했으면 다음에 다시 받는다', async () => {
    const load = vi
      .fn<() => Promise<string>>()
      .mockRejectedValueOnce(new Error('끊김'))
      .mockResolvedValue('설명')
    const get = lazyChunk(load)
    await expect(get()).rejects.toThrow('끊김')
    expect(await get()).toBe('설명')
    expect(await get()).toBe('설명')
    expect(load).toHaveBeenCalledTimes(2)
  })

  it('마운트한 뒤에 받아 보여 주고, 받지 못하면 조금 뒤 다시 받는다', async () => {
    vi.useFakeTimers()
    const load = vi
      .fn<() => Promise<string>>()
      .mockRejectedValueOnce(new Error('끊김'))
      .mockResolvedValue('설명')
    function Demo() {
      const chunk = createChunk(load)
      return <p>{chunk() ?? '받는 중'}</p>
    }
    render(() => <Demo />)
    expect(screen.getByText('받는 중')).toBeInTheDocument()
    await vi.advanceTimersByTimeAsync(5000)
    expect(screen.getByText('설명')).toBeInTheDocument()
    expect(load).toHaveBeenCalledTimes(2)
  })

  it('한가할 때 받도록 하면 그때까지 받지 않고, 화면을 떠나면 받지 않는다', async () => {
    vi.useFakeTimers()
    const load = vi.fn<() => Promise<string>>().mockResolvedValue('설명')
    function Demo() {
      const chunk = createChunk(load, 2000)
      return <p>{chunk() ?? '받는 중'}</p>
    }
    const first = render(() => <Demo />)
    expect(load).not.toHaveBeenCalled()
    first.unmount()
    await vi.runAllTimersAsync()
    expect(load).not.toHaveBeenCalled()

    render(() => <Demo />)
    await vi.runAllTimersAsync()
    expect(screen.getByText('설명')).toBeInTheDocument()
  })
})
