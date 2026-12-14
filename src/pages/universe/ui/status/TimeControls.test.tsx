/**
 * 테스트: TimeControls
 * Testing Library 원칙대로 구현이 아니라 사용자가 보는 동작을 검사하고, 요소는 역할·이름(getByRole)으로 찾습니다.
 */
import { fireEvent, render, screen } from '@solidjs/testing-library'
import userEvent from '@testing-library/user-event'
import { initialWorld } from '../../model/world/engine'
import { __setWorldForTest, world } from '../../model/world/store'
import { TimeControls } from './TimeControls'

describe('TimeControls', () => {
  beforeEach(() => __setWorldForTest(initialWorld(2026.87)))

  it('재생 버튼의 이름이 상태에 따라 바뀐다', async () => {
    render(() => <TimeControls />)
    await userEvent.click(
      screen.getByRole('button', { name: '시간 흐름 재생' }),
    )
    expect(world().running).toBe(true)
    expect(
      screen.getByRole('button', { name: '시간 흐름 멈춤' }),
    ).toBeInTheDocument()
  })

  it('속도를 바꾸면 값 설명과 행성 고정 안내가 바뀐다', () => {
    render(() => <TimeControls />)
    const slider = screen.getByRole('slider', {
      name: '시간 속도 (화면 1초마다)',
    })
    expect(slider).toHaveAttribute('aria-valuetext', '1일')
    fireEvent.input(slider, { target: { value: '8' } })
    expect(slider).toHaveAttribute('aria-valuetext', '100만 년')
    expect(slider).toHaveAccessibleDescription(/행성 위치를 멈추고/)
  })

  it('날짜는 통째로 읽히고, 보이는 숫자는 한 글자씩 같은 폭 칸에 놓인다', () => {
    const { container } = render(() => <TimeControls />)
    // 읽어 주는 글자: 날짜가 한 덩어리
    const spoken = screen.getByText(/^\d{4}\.\d{2}\.\d{2}/)
    expect(spoken).toBeInTheDocument()
    // 보이는 글자: 읽기에서는 빼고(같은 내용 두 번 읽지 않게), 숫자마다 각자 칸에
    const shown = container.querySelector('[aria-hidden="true"]:not(svg)')
    expect(shown).toHaveTextContent(spoken.textContent ?? '')
    expect(
      [...(shown?.children ?? [])].filter((cell) => cell.className !== ''),
    ).toHaveLength((spoken.textContent ?? '').replace(/\D/g, '').length)
  })

  it('먼 미래의 날짜는 몇 년 후로 보여 준다', () => {
    __setWorldForTest(initialWorld(2026 + 1.2e9))
    render(() => <TimeControls />)
    expect(screen.getByText(/12억년 후/)).toBeInTheDocument()
  })
})
