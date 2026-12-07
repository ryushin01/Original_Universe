/**
 * 테스트: ScenarioShare
 * Testing Library 원칙대로 구현이 아니라 사용자가 보는 동작을 검사하고, 요소는 역할·이름(getByRole)으로 찾습니다.
 */
import { render, screen, within } from '@solidjs/testing-library'
import userEvent from '@testing-library/user-event'
import { initialWorld } from '../../model/world/engine'
import { build, jumpTo, launchImpact } from '../../model/world/actions'
import { __setWorldForTest } from '../../model/world/store'
import { ScenarioShare } from './ScenarioShare'

describe('ScenarioShare', () => {
  beforeEach(() => {
    window.localStorage.clear()
    __setWorldForTest(build(initialWorld(2026.87), 'sentinel', true).state)
  })

  it('이름 붙여 저장하고 불러오고 지운다', async () => {
    const user = userEvent.setup()
    render(() => <ScenarioShare />)
    await user.click(screen.getByText('공유·저장'))
    await user.type(
      screen.getByRole('textbox', { name: '저장 이름' }),
      '경보 위성',
    )
    await user.click(screen.getByRole('button', { name: '저장' }))
    expect(screen.getByRole('status')).toHaveTextContent(
      '‘경보 위성’(으)로 저장했습니다.',
    )
    await user.click(screen.getByRole('button', { name: '경보 위성 불러오기' }))
    expect(screen.getByRole('status')).toHaveTextContent('불러왔습니다')
    await user.click(screen.getByRole('button', { name: '경보 위성 지우기' }))
    expect(
      screen.queryByRole('button', { name: '경보 위성 불러오기' }),
    ).not.toBeInTheDocument()
  })

  it('다가오는 소행성처럼 진행 중인 사건이 있으면 이유를 알리고 저장·공유를 막는다', async () => {
    const user = userEvent.setup()
    __setWorldForTest(
      launchImpact(initialWorld(2026.87), {
        target: 'earth',
        kind: 'stony',
        diameterM: 300,
        warningYears: 5,
      }).state,
    )
    render(() => <ScenarioShare />)
    await user.click(screen.getByText('공유·저장'))
    const save = screen.getByRole('button', { name: '저장' })
    const copy = screen.getByRole('button', { name: '공유 링크 복사' })
    expect(save).toBeDisabled()
    expect(copy).toBeDisabled()
    expect(save).toHaveAccessibleDescription(
      /진행 중인 사건은 저장할 수 없습니다/,
    )
  })

  it('저장본이 둘 이상이면 두 개를 골라 날짜·기온·인구·예산을 나란히 비교한다', async () => {
    const user = userEvent.setup()
    render(() => <ScenarioShare />)
    await user.click(screen.getByText('공유·저장'))
    const name = screen.getByRole('textbox', { name: '저장 이름' })
    // 저장본이 하나면 비교 표가 없음
    await user.type(name, '지금')
    await user.click(screen.getByRole('button', { name: '저장' }))
    expect(screen.queryByRole('table')).not.toBeInTheDocument()
    // 10억 년 뒤로 가서 하나 더 저장 (새 저장본이 목록 맨 앞)
    __setWorldForTest(jumpTo(initialWorld(2026.87), 2026.87 + 1e9).state)
    await user.type(name, '10억 년 뒤')
    await user.click(screen.getByRole('button', { name: '저장' }))
    const table = screen.getByRole('table')
    const headers = within(table).getAllByRole('columnheader')
    expect(headers.map((h) => h.textContent)).toEqual([
      '지표',
      '10억 년 뒤',
      '지금',
    ])
    expect(
      within(table).getByRole('rowheader', { name: '평균 기온' }),
    ).toBeInTheDocument()
    // 오른쪽을 왼쪽과 같은 저장본으로 바꾸면 머리글도 따라 바뀜
    await user.selectOptions(
      screen.getByRole('combobox', { name: '오른쪽 저장본' }),
      '10억 년 뒤',
    )
    expect(within(table).getAllByRole('columnheader')[2]).toHaveTextContent(
      '10억 년 뒤',
    )
  })
})
