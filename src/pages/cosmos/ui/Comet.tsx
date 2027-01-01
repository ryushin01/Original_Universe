/** 가끔 화면을 가로지르는 혜성 하나. 장식이라 조작과 화면 낭독기에서 뺍니다 */
import { createSignal, onCleanup, onMount } from 'solid-js'
import styles from './Comet.module.css'

const between = (from: number, to: number) => from + Math.random() * (to - from)
/** 다음 혜성의 출발 자리(화면 %)와 방향. 글이 모인 아래쪽은 피함 */
const makePath = () => {
  const angle = between(-35, 35)
  return {
    left: `${between(5, 90)}%`,
    top: `${between(8, 62)}%`,
    rotate: `${Math.random() < 0.5 ? angle : 180 + angle}deg`,
    '--far': `${between(18, 34)}vmax`,
    'animation-duration': `${between(2.6, 4.2)}s`,
    'animation-delay': `${between(4, 11)}s`,
  }
}

export function Comet() {
  const [path, setPath] = createSignal<ReturnType<typeof makePath>>()
  let element: HTMLSpanElement | undefined
  onMount(() => {
    setPath(makePath())
    // 한 번 지나가면 자리를 바꿔 처음부터 (애니메이션을 다시 시작하려면 잠깐 떼어야 함)
    const again = () => {
      if (!element) return
      element.style.animationName = 'none'
      setPath(makePath())
      void element.offsetWidth
      element.style.animationName = ''
    }
    element?.addEventListener('animationend', again)
    onCleanup(() => element?.removeEventListener('animationend', again))
  })
  return (
    <span
      ref={element}
      class={styles.comet}
      style={path()}
      aria-hidden="true"
    />
  )
}
