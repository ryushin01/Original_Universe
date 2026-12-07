/**
 * ToggleButton Storybook 스토리입니다.
 * 컴포넌트를 여러 상태로 따로 띄워 보고, addon-a11y가 스토리마다 접근성 오류를 검사합니다(오류가 하나라도 있으면 실패).
 * e2e/visual.spec.ts가 모든 스토리를 찍어 기준 그림과 비교합니다.
 */
import { createSignal } from 'solid-js'
import type { Meta, StoryObj } from 'storybook-solidjs-vite'
import { ToggleButton } from './ToggleButton'

const meta = {
  title: 'shared/ToggleButton',
  component: ToggleButton,
} satisfies Meta<typeof ToggleButton>

export default meta
type Story = StoryObj<typeof meta>

export const Default: Story = {
  args: { pressed: true, onToggle: () => {}, children: '궤도' },
  render: () => {
    const [orbits, setOrbits] = createSignal(true)
    const [labels, setLabels] = createSignal(false)
    return (
      <div style={{ display: 'flex', gap: '0.5rem' }}>
        <ToggleButton pressed={orbits()} onToggle={setOrbits}>
          궤도
        </ToggleButton>
        <ToggleButton pressed={labels()} onToggle={setLabels}>
          이름
        </ToggleButton>
      </div>
    )
  },
}
