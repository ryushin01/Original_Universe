/**
 * 테스트: 드레이크 방정식
 * 시뮬레이션 모델은 순수 함수라 같은 입력에 늘 같은 결과가 나오므로, 결과를 기대값(물리량은 문헌·관측값)과 바로 비교합니다.
 */
import { DRAKE_PRESETS, drakeCount, nearestNeighbourLy } from './drake'

describe('드레이크 방정식', () => {
  it('일곱 값을 모두 곱한다 (1961년 드레이크의 값이면 약 10개)', () => {
    expect(drakeCount(DRAKE_PRESETS.drake1961)).toBeCloseTo(10, 6)
  })

  it('한 값이라도 0이면 0이다', () => {
    expect(drakeCount({ ...DRAKE_PRESETS.drake1961, lifeFraction: 0 })).toBe(0)
  })

  it('보수적인 값은 1961년 값보다 훨씬 적다', () => {
    expect(drakeCount(DRAKE_PRESETS.cautious)).toBeLessThan(1)
  })

  it('은하 원반에 고르게 있으면 문명이 많을수록 이웃이 가깝다', () => {
    const ten = nearestNeighbourLy(10)
    const thousand = nearestNeighbourLy(1000)
    expect(ten).not.toBeNull()
    expect(thousand!).toBeLessThan(ten!)
    // 원반 넓이 π·5만² 광년²을 10곳이 나누면 한 곳당 √(넓이/10) ≈ 2.8만 광년
    expect(ten!).toBeCloseTo(Math.sqrt((Math.PI * 50_000 ** 2) / 10), 0)
  })

  it('문명이 하나(우리) 이하이면 이웃 거리가 없다', () => {
    expect(nearestNeighbourLy(1)).toBeNull()
    expect(nearestNeighbourLy(0.3)).toBeNull()
  })
})
