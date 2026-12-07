/**
 * 3D 천체의 이름표를 화면에 놓는 함수입니다.
 * 이름표는 캔버스에 그리지 않고 평범한 DOM 글자로 둡니다. 글꼴·언어 전환·선명도를 그대로 쓸 수 있기 때문입니다.
 * 3D 엔진(워커)은 DOM을 만질 수 없으므로 위치만 계산해 보내고, 여기서 옮깁니다.
 */
import type { LabelPosition } from '../scene/types'

/**
 * 이름표마다 마지막으로 적용한 위치 (같은 위치면 스타일을 다시 쓰지 않음).
 * WeakMap은 키(요소)가 사라지면 항목도 함께 사라져 메모리가 새지 않습니다
 */
const applied = new WeakMap<HTMLElement, string>()

/** 엔진이 계산한 위치로 이름표를 옮기고, 목록에 없는(화면 밖·숨김) 이름표는 감춥니다. */
export function placeLabels(
  elements: Map<string, HTMLElement>,
  positions: LabelPosition[],
) {
  // 이번에 보이는 이름표의 id
  const shown = new Set<string>()
  for (const p of positions) {
    const el = elements.get(p.id)
    // 이름표가 아직 없으면(방금 사라졌거나 아직 안 그려짐) 건너뜀
    if (!el) continue
    shown.add(p.id)
    // 천체가 크게 보이면 이름을 한가운데에, 아니면 아래에
    const mode = p.centered ? 'center' : 'below'
    // 좌표를 소수 첫째 자리까지만 써서 아주 작은 떨림으로는 다시 그리지 않게 합니다.
    // 뒤의 translate(-50%, -50%)는 이름표의 가운데가 그 좌표에 오게 합니다
    const transform = `translate(${p.x.toFixed(1)}px, ${p.y.toFixed(1)}px) translate(-50%, -50%)`
    // 카메라와 천체가 멈춰 있으면 매 프레임 같은 위치가 오므로, 바뀐 이름표만 고칩니다
    const key = `${mode}|${transform}`
    if (applied.get(el) === key) continue
    applied.set(el, key)
    // display가 아니라 visibility를 써서 자리(크기 계산)는 그대로 두고 보이기만 바꿉니다
    el.style.visibility = 'visible'
    el.style.transform = transform
    el.dataset.mode = mode
  }
  // 이번 목록에 없는 이름표는 감춤 (이미 감춘 것은 건너뜀)
  for (const [id, el] of elements) {
    if (shown.has(id) || applied.get(el) === 'hidden') continue
    applied.set(el, 'hidden')
    el.style.visibility = 'hidden'
  }
}
