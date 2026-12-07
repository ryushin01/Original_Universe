/**
 * Button Storybook 스토리입니다.
 * 컴포넌트를 여러 상태로 따로 띄워 보고, addon-a11y가 스토리마다 접근성 오류를 검사합니다(오류가 하나라도 있으면 실패).
 * e2e/visual.spec.ts가 모든 스토리를 찍어 기준 그림과 비교합니다.
 */
import type { Meta, StoryObj } from 'storybook-solidjs-vite'
import { Button } from './Button'

const meta = {
  title: 'shared/Button',
  component: Button,
  args: { children: '건설하기' },
} satisfies Meta<typeof Button>

export default meta
type Story = StoryObj<typeof meta>

export const Primary: Story = {
  args: { variant: 'primary', chevron: true, children: '탐사 시작' },
}
export const Ghost: Story = { args: { variant: 'ghost', children: '처음으로' } }
export const Danger: Story = {
  args: { variant: 'danger', children: '충돌 경로에 올리기' },
}
export const Small: Story = { args: { size: 'sm', children: '이동' } }
export const Disabled: Story = {
  args: { variant: 'primary', disabled: true, children: '예산 부족' },
}
