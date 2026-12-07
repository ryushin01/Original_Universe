/**
 * 테스트: 조사
 * 시뮬레이션 모델은 순수 함수라 같은 입력에 늘 같은 결과가 나오므로, 결과를 기대값(물리량은 문헌·관측값)과 바로 비교합니다.
 */
import { josa } from './text'

describe('조사', () => {
  it('받침이 있으면 앞의 것, 없으면 뒤의 것을 붙인다', () => {
    expect(josa('청룡', '과와')).toBe('청룡과')
    expect(josa('주작', '과와')).toBe('주작과')
    expect(josa('기린', '을를')).toBe('기린을')
    expect(josa('해태', '을를')).toBe('해태를')
    expect(josa('아펩', '이가')).toBe('아펩이')
    expect(josa('불사조', '이가')).toBe('불사조가')
    expect(josa('노란 옷의 왕', '은는')).toBe('노란 옷의 왕은')
  })
})
