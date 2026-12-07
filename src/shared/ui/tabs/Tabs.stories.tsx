/**
 * Tabs Storybook 스토리입니다.
 * 컴포넌트를 여러 상태로 따로 띄워 보고, addon-a11y가 스토리마다 접근성 오류를 검사합니다(오류가 하나라도 있으면 실패).
 * e2e/visual.spec.ts가 모든 스토리를 찍어 기준 그림과 비교합니다.
 */
import { createSignal } from 'solid-js'
import type { Meta, StoryObj } from 'storybook-solidjs-vite'
import { Tabs } from './Tabs'

const meta = {
  title: 'shared/Tabs',
  component: Tabs,
} satisfies Meta<typeof Tabs>

export default meta
type Story = StoryObj<typeof meta>

const ITEMS = [
  '충돌',
  '태양 폭풍',
  '별 폭발',
  '블랙홀',
  '유성우',
  '태양의 미래',
  '건설',
]

export const Default: Story = {
  args: {
    label: '우주 관리 항목',
    value: '충돌',
    items: [],
    onChange: () => {},
  },
  render: () => {
    const [value, setValue] = createSignal(ITEMS[0])
    return (
      <Tabs
        label="우주 관리 항목"
        value={value()}
        onChange={setValue}
        items={ITEMS.map((label) => ({
          id: label,
          label,
          content: () => <p>{label} 설정</p>,
        }))}
      />
    )
  },
}
