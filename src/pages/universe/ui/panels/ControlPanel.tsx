/**
 * 우주 관리 패널: 재해를 일으키고 구조물로 대응하는 탭 9개를 묶습니다.
 */
import { createSignal, lazy, onMount } from 'solid-js'
import { Tabs } from '@/shared/ui'
import { t } from '../i18n'
import { ImpactPanel } from './ImpactPanel'
import { requestedTab } from './requestedTab'

// 처음 고르는 '충돌' 탭만 첫 화면 묶음에 넣고, 나머지 8개 패널은 따로 받는 조각으로 뗍니다.
// lazy는 컴포넌트를 처음 그릴 때 import()를 부르고, 받으면 그 자리를 채웁니다.
// Tabs가 한가할 때 패널을 하나씩 미리 그리므로 탭을 누르기 전에 대개 받아 둡니다.
// 사전 렌더링 HTML에는 '충돌' 탭만 들어가므로 hydrate와 부딪히지 않습니다.
const StormPanel = lazy(() =>
  import('./StormPanel').then((m) => ({ default: m.StormPanel })),
)
const BlastPanel = lazy(() =>
  import('./BlastPanel').then((m) => ({ default: m.BlastPanel })),
)
const BlackHolePanel = lazy(() =>
  import('./BlackHolePanel').then((m) => ({ default: m.BlackHolePanel })),
)
const MeteorPanel = lazy(() =>
  import('./MeteorPanel').then((m) => ({ default: m.MeteorPanel })),
)
const SunPanel = lazy(() =>
  import('./SunPanel').then((m) => ({ default: m.SunPanel })),
)
const BuildPanel = lazy(() =>
  import('./BuildPanel').then((m) => ({ default: m.BuildPanel })),
)
const MythicPanel = lazy(() =>
  import('./MythicPanel').then((m) => ({ default: m.MythicPanel })),
)
const WarPanel = lazy(() =>
  import('./WarPanel').then((m) => ({ default: m.WarPanel })),
)

/** 우주 관리: 재해를 일으키고 구조물로 대응 (3열 세 줄) */
export function ControlPanel() {
  // 고른 탭 (처음에는 충돌)
  const [tab, setTab] = createSignal('impact')
  // 주소로 부탁받은 탭은 hydrate가 끝난 뒤 엶 (미리 그린 HTML에는 '충돌'만 있음)
  onMount(() => setTab(requestedTab() ?? 'impact'))
  return (
    <Tabs
      label={t('tabs.label')}
      value={tab()}
      onChange={setTab}
      columns={3}
      // 탭 목록. content는 "패널을 만드는 함수"라, 탭을 처음 그릴 때 한 번만 실행됩니다.
      // label은 t()가 언어 신호를 읽으므로 언어가 바뀌면 이름만 바뀝니다
      items={[
        {
          id: 'impact',
          label: t('tabs.impact'),
          content: () => <ImpactPanel />,
        },
        { id: 'storm', label: t('tabs.storm'), content: () => <StormPanel /> },
        { id: 'blast', label: t('tabs.blast'), content: () => <BlastPanel /> },
        {
          id: 'hole',
          label: t('tabs.hole'),
          content: () => <BlackHolePanel />,
        },
        {
          id: 'meteor',
          label: t('tabs.meteor'),
          content: () => <MeteorPanel />,
        },
        { id: 'sun', label: t('tabs.sun'), content: () => <SunPanel /> },
        { id: 'build', label: t('tabs.build'), content: () => <BuildPanel /> },
        {
          id: 'mythic',
          label: t('tabs.mythic'),
          content: () => <MythicPanel />,
        },
        { id: 'war', label: t('tabs.war'), content: () => <WarPanel /> },
      ]}
    />
  )
}
