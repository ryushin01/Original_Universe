/**
 * Logotype Storybook 스토리입니다.
 * 컴포넌트를 여러 상태로 따로 띄워 보고, addon-a11y가 스토리마다 접근성 오류를 검사합니다(오류가 하나라도 있으면 실패).
 * e2e/visual.spec.ts가 모든 스토리를 찍어 기준 그림과 비교합니다.
 */
import type { Meta, StoryObj } from 'storybook-solidjs-vite'
import { Logotype } from './Logotype'

const meta = {
  title: 'shared/Logotype',
  component: Logotype,
  decorators: [
    (Story) => (
      <div style={{ width: '360px', color: 'var(--ice)' }}>
        <Story />
      </div>
    ),
  ],
} satisfies Meta<typeof Logotype>

export default meta
type Story = StoryObj<typeof meta>

export const Default: Story = {}

/** 처음 나타날 때 써 내려가는 모습 */
export const Write: Story = { args: { write: true } }
