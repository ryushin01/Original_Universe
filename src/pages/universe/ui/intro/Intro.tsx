/**
 * 소개 화면입니다. 3D를 불러오는 동안에는 불러오기 화면을, 다 받으면 스크롤 둘러보기를 보여 줍니다.
 */
import { Show, createSignal, onCleanup } from 'solid-js'
import { prefersReducedMotion } from '@/shared/lib'
import { IntroJourney } from './IntroJourney'
import { IntroLoader } from './IntroLoader'
import { stopElementId } from './journey'
import { journeyActions, phase } from './journeyState'

/** 불러오기 화면이 사라지는 시간 (IntroLoader.module.css의 전환과 같음, 밀리초) */
const LEAVE_MS = 700

/** 소개 화면: 3D를 불러오는 동안 불러오기 화면, 다 받으면 스크롤 둘러보기 */
export function Intro(props: { onStart: () => void }) {
  // 불러오기 화면을 감싼 요소 (초점이 그 안에 있었는지 볼 때 씀)
  let loader: HTMLDivElement | undefined
  // 사라지는 중인지 (CSS가 이 값으로 서서히 흐려지게 함)
  const [leaving, setLeaving] = createSignal(false)
  // 사라진 뒤 둘러보기로 넘기는 타이머. ReturnType<typeof setTimeout>은 "setTimeout이 돌려주는 값의 타입"입니다
  let timer: ReturnType<typeof setTimeout> | undefined
  // 사라지는 도중에 '건너뛰기'로 소개 화면을 닫았으면 둘러보기로 넘기지 않음
  onCleanup(() => clearTimeout(timer))

  // 다 불러왔을 때: 불러오기 화면을 서서히 지우고 둘러보기 단계로 넘어감
  const done = () => {
    // 여러 번 불려도 한 번만 처리
    if (leaving()) return
    setLeaving(true)
    timer = setTimeout(
      () => {
        // 건너뛰기 버튼에 있던 초점은 버튼과 함께 사라지므로, 초점이 그 안에 있었는지 먼저 봐 둡니다
        const hadFocus = loader?.contains(document.activeElement)
        // 둘러보기 단계로
        journeyActions.setPhase('journey')
        // 초점을 잃지 않게 첫 구간으로 옮김. preventScroll은 초점을 옮기면서 화면이 움직이지 않게 합니다
        if (hadFocus)
          document
            .getElementById(stopElementId('earth'))
            ?.focus({ preventScroll: true })
      },
      // '동작 줄이기'면 사라지는 효과 없이 바로
      prefersReducedMotion() ? 0 : LEAVE_MS,
    )
  }

  return (
    <>
      {/* 둘러보기는 처음부터 그려 두고(뒤에 깔림), 불러오기 화면이 그 위를 덮습니다 */}
      <IntroJourney onStart={props.onStart} />
      {/* 불러오는 동안만 불러오기 화면을 그림 */}
      <Show when={phase() === 'loading'}>
        <div ref={loader}>
          <IntroLoader
            leaving={leaving()}
            onDone={done}
            onSkip={props.onStart}
          />
        </div>
      </Show>
    </>
  )
}
