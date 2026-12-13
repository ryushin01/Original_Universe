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

/** 이름표끼리 이만큼(px) 떨어져 있어야 겹치지 않은 것으로 봅니다 */
const LABEL_GAP = 2

/**
 * 엔진이 계산한 위치로 이름표를 옮기고, 목록에 없는(화면 밖·숨김) 이름표는 감춥니다.
 * 먼저 자리 잡은 이름표와 겹치는 이름표도 감춥니다(고른 천체가 먼저, 나머지는 받은 순서).
 */
export function placeLabels(
  elements: Map<string, HTMLElement>,
  positions: LabelPosition[],
  selectedId?: string | null,
) {
  // 고른 천체의 이름표가 가려지지 않도록 맨 앞으로 (sort는 같은 값끼리 순서를 지킴)
  const ordered = selectedId
    ? [...positions].sort(
        (a, b) => Number(b.id === selectedId) - Number(a.id === selectedId),
      )
    : positions
  // 크기는 위치를 쓰기 전에 한꺼번에 읽어 읽기·쓰기가 번갈아 레이아웃을 여러 번 다시 계산하지 않게 합니다.
  // offsetWidth는 transform의 영향을 받지 않아 지금 위치와 관계없이 이름표 크기를 줍니다
  const sizes = ordered.map((p) => {
    const el = elements.get(p.id)
    return el ? { w: el.offsetWidth, h: el.offsetHeight } : null
  })
  // 이미 자리 잡은 이름표의 상자(가운데 기준이므로 반 크기씩 펼침)
  const taken: { left: number; right: number; top: number; bottom: number }[] =
    []
  // 이번에 보이는 이름표의 id
  const shown = new Set<string>()
  for (const [index, p] of ordered.entries()) {
    const el = elements.get(p.id)
    const size = sizes[index]
    // 이름표가 아직 없으면(방금 사라졌거나 아직 안 그려짐) 건너뜀
    if (!el || !size) continue
    const box = {
      left: p.x - size.w / 2 - LABEL_GAP,
      right: p.x + size.w / 2 + LABEL_GAP,
      top: p.y - size.h / 2 - LABEL_GAP,
      bottom: p.y + size.h / 2 + LABEL_GAP,
    }
    // 앞서 자리 잡은 이름표와 겹치면 이번에는 보이지 않음(아래에서 감춤)
    const overlaps = taken.some(
      (b) =>
        box.left < b.right &&
        b.left < box.right &&
        box.top < b.bottom &&
        b.top < box.bottom,
    )
    if (overlaps) continue
    taken.push(box)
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
