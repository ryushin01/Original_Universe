/**
 * 테스트: placeLabels
 */
import { placeLabels } from './labels'

describe('placeLabels', () => {
  it('받은 위치로 이름표를 옮기고 나머지는 감춘다', () => {
    const earth = document.createElement('span')
    const mars = document.createElement('span')
    const elements = new Map([
      ['earth', earth],
      ['mars', mars],
    ])
    placeLabels(elements, [{ id: 'earth', x: 120.04, y: 80, centered: true }])
    expect(earth.style.visibility).toBe('visible')
    // 소수 첫째 자리까지 (브라우저가 120.0px을 120px로 정규화)
    expect(earth.style.transform).toBe(
      'translate(120px, 80px) translate(-50%, -50%)',
    )
    expect(earth.dataset.mode).toBe('center')
    expect(mars.style.visibility).toBe('hidden')
  })

  it('없는 이름표의 위치는 건너뛰고, 빈 목록이면 모두 감춘다', () => {
    const earth = document.createElement('span')
    const elements = new Map([['earth', earth]])
    placeLabels(elements, [{ id: 'pluto', x: 1, y: 1, centered: false }])
    expect(earth.style.visibility).toBe('hidden')
    placeLabels(elements, [{ id: 'earth', x: 1, y: 1, centered: false }])
    expect(earth.dataset.mode).toBe('below')
    placeLabels(elements, [])
    expect(earth.style.visibility).toBe('hidden')
  })

  // jsdom은 글자 크기를 계산하지 않으므로 이름표 크기를 정해 둡니다
  const sized = (width: number, height = 14) => {
    const el = document.createElement('span')
    Object.defineProperty(el, 'offsetWidth', { value: width })
    Object.defineProperty(el, 'offsetHeight', { value: height })
    return el
  }

  it('겹치는 이름표는 먼저 자리 잡은 것만 보이고 나머지는 감춘다', () => {
    const jupiter = sized(60)
    const ceres = sized(50)
    const mars = sized(40)
    const elements = new Map([
      ['jupiter', jupiter],
      ['ceres', ceres],
      ['mars', mars],
    ])
    placeLabels(elements, [
      { id: 'jupiter', x: 100, y: 100, centered: false },
      // 목성 이름표와 가로·세로로 겹침
      { id: 'ceres', x: 130, y: 106, centered: false },
      // 멀리 떨어져 겹치지 않음
      { id: 'mars', x: 100, y: 200, centered: false },
    ])
    expect(jupiter.style.visibility).toBe('visible')
    expect(ceres.style.visibility).toBe('hidden')
    expect(mars.style.visibility).toBe('visible')
  })

  it('고른 천체의 이름표는 겹쳐도 먼저 보인다', () => {
    const earth = sized(50)
    const mars = sized(40)
    const elements = new Map([
      ['earth', earth],
      ['mars', mars],
    ])
    placeLabels(
      elements,
      [
        { id: 'earth', x: 100, y: 100, centered: false },
        { id: 'mars', x: 110, y: 100, centered: false },
      ],
      'mars',
    )
    expect(mars.style.visibility).toBe('visible')
    expect(earth.style.visibility).toBe('hidden')
  })

  it('같은 위치가 다시 오면 스타일을 다시 쓰지 않는다', () => {
    const earth = document.createElement('span')
    const elements = new Map([['earth', earth]])
    const position = { id: 'earth', x: 10, y: 20, centered: false }
    placeLabels(elements, [position])
    const write = vi.spyOn(earth.style, 'transform', 'set')
    placeLabels(elements, [{ ...position }])
    expect(write).not.toHaveBeenCalled()
    placeLabels(elements, [{ ...position, x: 11 }])
    expect(write).toHaveBeenCalledTimes(1)
  })
})
