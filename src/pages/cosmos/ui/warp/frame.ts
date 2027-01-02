/**
 * 다른 사이트로 넘어갈 때 빛줄기가 끊기지 않게, 떠나는 순간의 그림을 넘깁니다.
 * 날씨 지구본(TerraNova)도 같은 이름표(warp-frame)를 씁니다. 두 사이트는 주소의 앞부분이 같아 sessionStorage를 함께 봅니다.
 * 받는 쪽 코드는 문서가 처음 그려지기 전에 돌아야 해서 scripts/prerender.mjs가 HTML에 넣습니다.
 */
const WIDEST = 960

/** 지금 화면을 덮은 빛줄기를 한 장으로 남김. 못 남기면 받는 쪽이 바탕색으로 덮음 */
export function handOver(field: HTMLCanvasElement | undefined) {
  const canvas = document.createElement('canvas')
  canvas.width = Math.min(WIDEST, window.innerWidth)
  canvas.height = Math.round(
    (canvas.width * window.innerHeight) / window.innerWidth,
  )
  const pen = canvas.getContext('2d')
  if (!field || !pen) return
  try {
    const { width, height } = canvas
    pen.save()
    // Warp.module.css의 바탕과 같은 타원
    pen.scale(width, height)
    const ground = pen.createRadialGradient(0.5, 0.5, 0, 0.5, 0.5, Math.SQRT1_2)
    for (const [at, colour] of [
      [0, '#1d4273'],
      [0.09, '#16294a'],
      [0.3, '#0f1626'],
      [0.73, '#07080d'],
    ] as const)
      ground.addColorStop(at, colour)
    pen.fillStyle = ground
    pen.fillRect(0, 0, 1, 1)
    pen.restore()
    pen.drawImage(field, 0, 0, width, height)
    sessionStorage.setItem('warp-frame', canvas.toDataURL('image/webp', 0.75))
  } catch {
    // 저장소가 막혀 있거나 가득 찼음
  }
}

/** 지도의 덮개가 자리를 잡은 뒤 첫 화면의 덮개를 치움 */
export function uncoverFirst() {
  document.documentElement.removeAttribute('data-arriving')
  document.documentElement.style.removeProperty('--warp-frame')
}
