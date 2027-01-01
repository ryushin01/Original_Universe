/** 우주 모드의 선 아이콘 */
import type { JSX } from 'solid-js'

const line = (children: JSX.Element, size = 18) => (
  <svg
    width={size}
    height={size}
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    stroke-width="1.7"
    stroke-linecap="round"
    stroke-linejoin="round"
    aria-hidden="true"
  >
    {children}
  </svg>
)
export const CompassIcon = () =>
  line(
    <>
      <circle cx="12" cy="12" r="9" />
      <path d="m15.5 8.5-2 5-5 2 2-5z" />
    </>,
    17,
  )
export const CameraIcon = () =>
  line(
    <>
      <path d="M4 8h3l1.6-2.5h6.8L17 8h3v11H4z" />
      <circle cx="12" cy="13" r="3.4" />
    </>,
    19,
  )
export const ShareIcon = () =>
  line(<path d="M12 15V4m-4 3.5L12 4l4 3.500M6 11H5v9h14v-9h-1" />)
export const ArrowIcon = (props: { back?: boolean }) =>
  line(<path d={props.back ? 'm14 6-6 6 6 6' : 'm10 6 6 6-6 6'} />, 20)
export const SoundIcon = (props: { off?: boolean }) =>
  line(
    <>
      <path d="M4 9.500v5h3.500L12 18.500v-13L7.500 9.500z" />
      <path
        d={
          props.off
            ? 'm16 10 4 4m0-4-4 4'
            : 'M15.500 9a4 4 0 0 1 0 6m2.500-8.500a7.500 7.500 0 0 1 0 11'
        }
      />
    </>,
  )
export const CloseIcon = () => line(<path d="m6 6 12 12M18 6 6 18" />)
export const PauseIcon = () =>
  line(<path d="M9 6v12M15 6v12" stroke-width="3" />)
export const PlayIcon = () =>
  line(<path d="M8 5.500v13l10-6.500z" fill="currentColor" />)
export const StarIcon = () => (
  <svg
    width="13"
    height="13"
    viewBox="0 0 24 24"
    fill="currentColor"
    aria-hidden="true"
  >
    <path d="M12 1.5l2.4 7.1 7.1 2.4-7.1 2.4L12 20.500l-2.400-7.100L2.500 11l7.100-2.400z" />
  </svg>
)
