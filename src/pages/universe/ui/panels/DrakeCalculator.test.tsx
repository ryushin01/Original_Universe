/**
 * 테스트: DrakeCalculator
 * Testing Library 원칙대로 구현이 아니라 사용자가 보는 동작을 검사하고, 요소는 역할·이름(getByRole)으로 찾습니다.
 */
import { fireEvent, render, screen } from '@solidjs/testing-library'
import userEvent from '@testing-library/user-event'
import { DrakeCalculator } from './DrakeCalculator'

describe('DrakeCalculator', () => {
  it('처음에는 1961년 드레이크의 값으로 문명 약 10곳과 이웃 거리를 보여 준다', () => {
    render(() => <DrakeCalculator />)
    expect(
      screen.getByRole('region', { name: '드레이크 방정식' }),
    ).toBeInTheDocument()
    expect(
      screen.getByText('지금 교신할 수 있는 문명').nextSibling,
    ).toHaveTextContent('10')
    expect(screen.getByText(/광년$/)).toBeInTheDocument()
  })

  it('보수적인 값을 고르면 우리뿐일 가능성이 크다고 알린다', async () => {
    render(() => <DrakeCalculator />)
    await userEvent.click(screen.getByRole('button', { name: '보수적인 값' }))
    expect(
      screen.getByText('우리 말고는 없을 가능성이 큽니다'),
    ).toBeInTheDocument()
  })

  it('수명 슬라이더를 늘리면 문명 수가 그만큼 늘어난다', () => {
    render(() => <DrakeCalculator />)
    const lifetime = screen.getByRole('slider', {
      name: '교신하는 문명의 수명 L',
    })
    // 지수 4(1만 년) → 6(100만 년): 문명 수 10 → 1,000
    fireEvent.input(lifetime, { target: { value: '6' } })
    expect(
      screen.getByText('지금 교신할 수 있는 문명').nextSibling,
    ).toHaveTextContent('1,000')
  })
})
