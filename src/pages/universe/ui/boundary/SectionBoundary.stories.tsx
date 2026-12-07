/**
 * SectionBoundary Storybook 스토리입니다.
 * 컴포넌트를 여러 상태로 따로 띄워 보고, addon-a11y가 스토리마다 접근성 오류를 검사합니다(오류가 하나라도 있으면 실패).
 * e2e/visual.spec.ts가 모든 스토리를 찍어 기준 그림과 비교합니다.
 */
import type { Meta, StoryObj } from 'storybook-solidjs-vite'
import { SectionBoundary } from './SectionBoundary'

function Broken(): never {
  throw new Error('스토리에서 일부러 낸 오류')
}

const meta = {
  title: 'universe/SectionBoundary',
  component: SectionBoundary,
  args: { name: '우주 관리', onCrash: () => {}, children: undefined },
} satisfies Meta<typeof SectionBoundary>

export default meta
type Story = StoryObj<typeof meta>

/** 안쪽 패널이 정상일 때는 그대로 보여 줌 */
export const Default: Story = {
  render: (args) => (
    <SectionBoundary name={args.name} onCrash={args.onCrash}>
      <p>패널 내용</p>
    </SectionBoundary>
  ),
}

/** 안쪽에서 예외가 나면 안내와 다시 시도 버튼 */
export const Crashed: Story = {
  render: (args) => (
    <SectionBoundary name={args.name} onCrash={args.onCrash}>
      <Broken />
    </SectionBoundary>
  ),
}
