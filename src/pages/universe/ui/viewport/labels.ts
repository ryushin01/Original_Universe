import type { LabelPosition } from '../scene/types'

/** 이름표마다 마지막으로 적용한 위치 (같은 위치면 스타일을 다시 쓰지 않음) */
const applied = new WeakMap<HTMLElement, string>()

/**
 * 엔진이 계산한 위치로 이름표를 옮기고, 목록에 없는(화면 밖·숨김) 이름표는 감춤.
 * (워커는 DOM을 만질 수 없으므로 위치만 계산하고 여기서 그림)
 */
export function placeLabels(
  elements: Map<string, HTMLElement>,
  positions: LabelPosition[],
) {
  const shown = new Set<string>()
  for (const p of positions) {
    const el = elements.get(p.id)
    if (!el) continue
    shown.add(p.id)
    const mode = p.centered ? 'center' : 'below'
    const transform = `translate(${p.x.toFixed(1)}px, ${p.y.toFixed(1)}px) translate(-50%, -50%)`
    // 카메라와 천체가 멈춰 있으면 매 프레임 같은 위치가 오므로 바뀐 이름표만 고침
    const key = `${mode}|${transform}`
    if (applied.get(el) === key) continue
    applied.set(el, key)
    el.style.visibility = 'visible'
    el.style.transform = transform
    el.dataset.mode = mode
  }
  for (const [id, el] of elements) {
    if (shown.has(id) || applied.get(el) === 'hidden') continue
    applied.set(el, 'hidden')
    el.style.visibility = 'hidden'
  }
}
