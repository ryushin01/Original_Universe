/**
 * 테스트: ChoiceGroup
 * Testing Library 원칙대로 구현이 아니라 사용자가 보는 동작을 검사하고, 요소는 역할·이름(getByRole)으로 찾습니다.
 */
import { createSignal } from 'solid-js'
import { render, screen } from '@solidjs/testing-library'
import userEvent from '@testing-library/user-event'
import { ChoiceGroup } from './ChoiceGroup'

function Demo() {
  const [value, setValue] = createSignal<'stony' | 'iron' | 'comet'>('stony')
  return (
    <ChoiceGroup
      legend="충돌체 종류"
      value={value()}
      onChange={setValue}
      choices={[
        { value: 'stony', label: '암석질' },
        { value: 'iron', label: '철질' },
        { value: 'comet', label: '혜성', hint: '초속 50km' },
      ]}
    />
  )
}

describe('ChoiceGroup', () => {
  it('fieldset 이름과 라디오 선택을 제공한다', async () => {
    render(() => <Demo />)
    expect(
      screen.getByRole('group', { name: '충돌체 종류' }),
    ).toBeInTheDocument()
    expect(screen.getByRole('radio', { name: '암석질' })).toBeChecked()
    await userEvent.click(screen.getByRole('radio', { name: /혜성/ }))
    expect(screen.getByRole('radio', { name: /혜성/ })).toBeChecked()
    expect(screen.getByRole('radio', { name: '암석질' })).not.toBeChecked()
  })

  it('선택지 이름이 바뀌어도(언어 전환) 라디오를 다시 만들지 않아 초점이 남는다', async () => {
    const [english, setEnglish] = createSignal(false)
    render(() => (
      <ChoiceGroup
        legend="충돌체 종류"
        value="stony"
        onChange={() => {}}
        choices={[
          { value: 'stony', label: english() ? 'Stony' : '암석질' },
          { value: 'iron', label: english() ? 'Iron' : '철질' },
        ]}
      />
    ))
    await userEvent.tab()
    const before = screen.getByRole('radio', { name: '암석질' })
    expect(before).toHaveFocus()
    setEnglish(true)
    expect(screen.getByRole('radio', { name: 'Stony' })).toBe(before)
    expect(before).toHaveFocus()
  })
})
