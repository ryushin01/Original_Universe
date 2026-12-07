/**
 * SelectField Storybook 스토리입니다.
 * 컴포넌트를 여러 상태로 따로 띄워 보고, addon-a11y가 스토리마다 접근성 오류를 검사합니다(오류가 하나라도 있으면 실패).
 * e2e/visual.spec.ts가 모든 스토리를 찍어 기준 그림과 비교합니다.
 */
import type { Meta, StoryObj } from 'storybook-solidjs-vite'
import { SelectField } from './SelectField'

const meta = {
  title: 'shared/SelectField',
  component: SelectField,
  args: {
    label: '충돌할 천체',
    value: 'earth',
    onChange: () => {},
    description: '가스 행성에는 크레이터 대신 대기 흔적이 남습니다.',
    options: [
      { value: 'earth', label: '지구', group: '행성' },
      { value: 'mars', label: '화성', group: '행성' },
      { value: 'jupiter', label: '목성', group: '행성' },
      { value: 'moon', label: '달', group: '위성' },
    ],
  },
} satisfies Meta<typeof SelectField>

export default meta
type Story = StoryObj<typeof meta>

export const Default: Story = {}
