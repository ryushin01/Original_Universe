/**
 * 테스트: SelectField
 * Testing Library 원칙대로 구현이 아니라 사용자가 보는 동작을 검사하고, 요소는 역할·이름(getByRole)으로 찾습니다.
 */
import { createSignal } from 'solid-js'
import { render, screen, within } from '@solidjs/testing-library'
import userEvent from '@testing-library/user-event'
import { SelectField } from './SelectField'

describe('SelectField', () => {
  it('그룹을 optgroup으로 묶고 고른 값을 전달한다', async () => {
    const onChange = vi.fn()
    render(() => (
      <SelectField
        label="충돌할 천체"
        value="earth"
        onChange={onChange}
        options={[
          { value: 'earth', label: '지구', group: '행성' },
          { value: 'mars', label: '화성', group: '행성' },
          { value: 'moon', label: '달', group: '위성' },
        ]}
      />
    ))
    const select = screen.getByRole('combobox', { name: '충돌할 천체' })
    expect(select).toHaveValue('earth')
    expect(
      within(select).getByRole('group', { name: '위성' }),
    ).toBeInTheDocument()
    await userEvent.selectOptions(select, 'mars')
    expect(onChange).toHaveBeenCalledWith('mars')
  })

  it('같은 값의 목록을 새로 넘겨도 option을 다시 만들지 않고 바뀐 속성만 고친다', () => {
    const [gone, setGone] = createSignal(false)
    render(() => (
      <SelectField
        label="충돌할 천체"
        value="earth"
        onChange={() => {}}
        // 부를 때마다 새 객체 배열 (패널이 시뮬레이션 상태로 목록을 만드는 방식)
        options={[
          { value: 'earth', label: '지구' },
          {
            value: 'mars',
            label: gone() ? '화성 (사라짐)' : '화성',
            disabled: gone(),
          },
        ]}
      />
    ))
    const before = screen.getByRole('option', { name: '화성' })
    setGone(true)
    const after = screen.getByRole('option', { name: '화성 (사라짐)' })
    expect(after).toBe(before)
    expect(after).toBeDisabled()
    expect(screen.getByRole('combobox')).toHaveValue('earth')
  })
})
