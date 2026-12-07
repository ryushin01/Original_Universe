/**
 * 테스트: EventLog
 * Testing Library 원칙대로 구현이 아니라 사용자가 보는 동작을 검사하고, 요소는 역할·이름(getByRole)으로 찾습니다.
 */
import { fireEvent, render, screen } from '@solidjs/testing-library'
import { both } from '@/shared/i18n'
import { scale, selected, viewActions } from '../../model/view'
import { initialWorld, log } from '../../model/world/engine'
import { __setWorldForTest } from '../../model/world/store'
import { EventLog } from './EventLog'

describe('EventLog', () => {
  it('비어 있으면 안내를, 사건은 최근 것부터 상태 글자와 함께 보여 준다', () => {
    __setWorldForTest(initialWorld(2026.87))
    render(() => <EventLog />)
    expect(screen.getByText(/아직 사건이 없습니다/)).toBeInTheDocument()
    let state = initialWorld(2026.87)
    state = log(state, both('첫 사건', 'first'), 'info')
    state = log(state, both('지구 충돌', 'impact'), 'danger')
    __setWorldForTest(state)
    const items = screen.getAllByRole('listitem')
    expect(items[0]).toHaveTextContent('경보')
    expect(items[0]).toHaveTextContent('지구 충돌')
    expect(items[1]).toHaveTextContent('알림')
  })

  it('대상이 있는 사건만 보기 단추가 있고, 누르면 그 규모로 가서 대상을 고른다', () => {
    viewActions.setScale('solar')
    let state = initialWorld(2026.87)
    state = log(state, both('대상 없는 사건', 'no target'))
    state = log(state, both('베텔게우스 폭발', 'Betelgeuse'), 'danger', {
      scale: 'stars',
      id: 'betelgeuse',
    })
    __setWorldForTest(state)
    render(() => <EventLog />)
    // 단추는 하나뿐이고, 사건 문장이 설명으로 이어져 있음
    const view = screen.getByRole('button', { name: '보기' })
    expect(view).toHaveAccessibleDescription('베텔게우스 폭발')
    fireEvent.click(view)
    expect(scale()).toBe('stars')
    expect(selected()).toBe('betelgeuse')
  })
})
