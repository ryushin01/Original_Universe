/**
 * IntroLoader Storybook 스토리입니다.
 * 컴포넌트를 여러 상태로 따로 띄워 보고, addon-a11y가 스토리마다 접근성 오류를 검사합니다(오류가 하나라도 있으면 실패).
 * e2e/visual.spec.ts가 모든 스토리를 찍어 기준 그림과 비교합니다.
 */
import type { Meta, StoryObj } from 'storybook-solidjs-vite'
import { IntroLoader } from './IntroLoader'

const meta = {
  title: 'universe/IntroLoader',
  component: IntroLoader,
  args: { leaving: false, onDone: () => {}, onSkip: () => {} },
} satisfies Meta<typeof IntroLoader>

export default meta
type Story = StoryObj<typeof meta>

/** 3D 없이 보는 불러오기 화면 (첫 화면·글꼴 단계에서 멈춤) */
export const Default: Story = {}
