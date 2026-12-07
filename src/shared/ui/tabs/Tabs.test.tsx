/**
 * 테스트: Tabs
 * Testing Library 원칙대로 구현이 아니라 사용자가 보는 동작을 검사하고, 요소는 역할·이름(getByRole)으로 찾습니다.
 */
import { createSignal } from 'solid-js'
import { render, screen } from '@solidjs/testing-library'
import userEvent from '@testing-library/user-event'
import { Tabs } from './Tabs'

function Demo() {
  const [value, setValue] = createSignal('a')
  return (
    <Tabs
      label="테스트"
      value={value()}
      onChange={setValue}
      items={[
        { id: 'a', label: '가', content: () => <p>가 내용</p> },
        { id: 'b', label: '나', content: () => <p>나 내용</p> },
        { id: 'c', label: '다', content: () => <p>다 내용</p> },
      ]}
    />
  )
}

describe('Tabs', () => {
  it('선택 상태(true/false)와 패널 연결을 표시한다', () => {
    render(() => <Demo />)
    expect(screen.getByRole('tab', { name: '가' })).toHaveAttribute(
      'aria-selected',
      'true',
    )
    expect(screen.getByRole('tab', { name: '나' })).toHaveAttribute(
      'aria-selected',
      'false',
    )
    expect(screen.getByRole('tabpanel', { name: '가' })).toHaveTextContent(
      '가 내용',
    )
    // 보이지 않는 패널은 hidden이고, 아직 내용을 그리지 않음
    const hidden = document.getElementById(
      screen.getByRole('tab', { name: '나' }).getAttribute('aria-controls') ??
        '',
    )
    expect(hidden).toHaveAttribute('hidden')
    expect(screen.queryByText('나 내용')).not.toBeInTheDocument()
  })

  it('가려진 탭은 한가할 때 하나씩 미리 그려 두고 hidden으로 둔다', () => {
    vi.useFakeTimers()
    try {
      render(() => <Demo />)
      expect(screen.queryByText('나 내용')).not.toBeInTheDocument()
      vi.runAllTimers()
      expect(
        screen.getByText('나 내용').closest('[role=tabpanel]'),
      ).toHaveAttribute('hidden')
      expect(
        screen.getByText('다 내용').closest('[role=tabpanel]'),
      ).toHaveAttribute('hidden')
    } finally {
      vi.useRealTimers()
    }
  })

  it('탭 이름이 바뀌거나(언어 전환) 다른 탭에 다녀와도 패널을 다시 만들지 않아 입력값이 남는다', async () => {
    const user = userEvent.setup()
    const made = vi.fn()
    function Editable() {
      const [value, setValue] = createSignal('a')
      const [english, setEnglish] = createSignal(false)
      return (
        <>
          <button type="button" onClick={() => setEnglish(true)}>
            언어 바꾸기
          </button>
          <Tabs
            label="테스트"
            value={value()}
            onChange={setValue}
            items={[
              {
                id: 'a',
                label: english() ? 'A' : '가',
                content: () => {
                  made()
                  return <input aria-label="이름" />
                },
              },
              {
                id: 'b',
                label: english() ? 'B' : '나',
                content: () => <p>나 내용</p>,
              },
            ]}
          />
        </>
      )
    }
    render(() => <Editable />)
    await user.type(screen.getByRole('textbox', { name: '이름' }), '지구')
    await user.click(screen.getByRole('button', { name: '언어 바꾸기' }))
    expect(screen.getByRole('tab', { name: 'A' })).toBeInTheDocument()
    expect(screen.getByRole('textbox', { name: '이름' })).toHaveValue('지구')
    await user.click(screen.getByRole('tab', { name: 'B' }))
    await user.keyboard('{ArrowLeft}')
    expect(screen.getByRole('textbox', { name: '이름' })).toHaveValue('지구')
    expect(made).toHaveBeenCalledTimes(1)
  })

  it('화살표·Home·End로 이동하고 roving tabindex를 유지한다', async () => {
    const user = userEvent.setup()
    render(() => <Demo />)
    await user.tab()
    expect(screen.getByRole('tab', { name: '가' })).toHaveFocus()
    await user.keyboard('{ArrowRight}')
    expect(screen.getByRole('tab', { name: '나' })).toHaveFocus()
    expect(screen.getByRole('tab', { name: '나' })).toHaveAttribute(
      'tabindex',
      '0',
    )
    expect(screen.getByRole('tab', { name: '가' })).toHaveAttribute(
      'tabindex',
      '-1',
    )
    await user.keyboard('{End}')
    expect(screen.getByRole('tab', { name: '다' })).toHaveFocus()
    await user.keyboard('{ArrowRight}')
    expect(screen.getByRole('tab', { name: '가' })).toHaveFocus()
    await user.keyboard('{ArrowLeft}')
    expect(screen.getByRole('tab', { name: '다' })).toHaveAttribute(
      'aria-selected',
      'true',
    )
    expect(
      screen.getByText('다 내용').closest('[role=tabpanel]'),
    ).not.toHaveAttribute('hidden')
  })
})
