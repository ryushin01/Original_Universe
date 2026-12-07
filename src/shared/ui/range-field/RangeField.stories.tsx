/**
 * RangeField Storybook 스토리입니다.
 * 컴포넌트를 여러 상태로 따로 띄워 보고, addon-a11y가 스토리마다 접근성 오류를 검사합니다(오류가 하나라도 있으면 실패).
 * e2e/visual.spec.ts가 모든 스토리를 찍어 기준 그림과 비교합니다.
 */
import { createSignal } from 'solid-js'
import type { Meta, StoryObj } from 'storybook-solidjs-vite'
import { RangeField } from './RangeField'

const meta = {
  title: 'shared/RangeField',
  component: RangeField,
} satisfies Meta<typeof RangeField>

export default meta
type Story = StoryObj<typeof meta>

const SPEEDS = ['1시간', '1일', '1주', '1개월', '1년', '10년', '100년']

export const Default: Story = {
  args: {
    label: '시간 속도 (화면 1초마다)',
    min: 0,
    max: SPEEDS.length - 1,
    value: 1,
    valueText: '1일',
    onInput: () => {},
  },
  render: () => {
    const [value, setValue] = createSignal(1)
    return (
      <RangeField
        label="시간 속도 (화면 1초마다)"
        min={0}
        max={SPEEDS.length - 1}
        value={value()}
        valueText={SPEEDS[value()]}
        description="1년/초보다 빠르면 행성 위치를 고정합니다."
        onInput={setValue}
      />
    )
  },
}
