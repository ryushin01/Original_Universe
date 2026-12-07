/**
 * 테스트: StatusMessage
 * Testing Library 원칙대로 구현이 아니라 사용자가 보는 동작을 검사하고, 요소는 역할·이름(getByRole)으로 찾습니다.
 */
import { createSignal } from 'solid-js'
import { render, screen } from '@solidjs/testing-library'
import { StatusMessage } from './StatusMessage'

describe('StatusMessage', () => {
  it('빈 상태로 먼저 두고 내용만 바꾼다', () => {
    const [message, setMessage] = createSignal('')
    render(() => <StatusMessage message={message()} />)
    const status = screen.getByRole('status')
    expect(status).toBeEmptyDOMElement()
    setMessage('달 기지를 짓기 시작했습니다.')
    expect(screen.getByRole('status')).toBe(status)
    expect(status).toHaveTextContent('달 기지를 짓기 시작했습니다.')
  })
})
