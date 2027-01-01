import { describe, expect, it } from 'vitest'
import { requestedTab } from './requestedTab'

describe('우주 지도에서 온 탭 요청', () => {
  it('아는 탭만 받는다', () => {
    expect(requestedTab('?open=blast')).toBe('blast')
    expect(requestedTab('?open=war&x=1')).toBe('war')
    expect(requestedTab('?open=nope')).toBeUndefined()
    expect(requestedTab('')).toBeUndefined()
  })
})
