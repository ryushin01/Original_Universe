/**
 * 테스트: PassportCard
 * Testing Library 원칙대로 구현이 아니라 사용자가 보는 동작을 검사하고, 요소는 역할·이름(getByRole)으로 찾습니다.
 */
import { createSignal } from 'solid-js'
import { render, screen } from '@solidjs/testing-library'
import { PassportCard } from './PassportCard'

describe('PassportCard', () => {
  it('항목을 설명 목록(dt·dd)으로 제공하고 장식 선은 숨긴다', () => {
    const { container } = render(() => (
      <PassportCard
        title="화성"
        subtitle="행성"
        image="#c8653d"
        ring={0.2}
        ringLabel="거주 가능도 20%"
        badge="LV 3"
        badgeLabel="탐사 단계: 착륙"
        fields={[
          { label: '질량', value: '0.107 M⊕' },
          { label: '반지름', value: '3,390 km' },
        ]}
      />
    ))
    expect(screen.getByText('질량').tagName).toBe('DT')
    expect(screen.getByText('0.107 M⊕').tagName).toBe('DD')
    expect(screen.getByText('탐사 단계: 착륙')).toBeInTheDocument()
    container
      .querySelectorAll('svg')
      .forEach((svg) => expect(svg).toHaveAttribute('aria-hidden', 'true'))
  })

  it('값이 바뀌어도 항목을 다시 만들지 않고 글자만 고친다', () => {
    const [mass, setMass] = createSignal('1 M☉')
    render(() => (
      <PassportCard
        title="태양"
        subtitle="항성"
        image="#fc0"
        ring={null}
        // 그릴 때마다 새 객체 배열 (정보 카드가 시뮬레이션 상태로 항목을 만드는 방식)
        fields={[{ label: '질량', value: mass() }]}
      />
    ))
    const before = screen.getByText('1 M☉')
    setMass('0.9 M☉')
    expect(screen.getByText('0.9 M☉')).toBe(before)
  })
})
