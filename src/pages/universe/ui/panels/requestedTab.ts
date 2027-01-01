/** 우주 지도에서 '직접 일으켜 보기'로 올 때 열 탭 (?open=blast). 모르는 이름이면 무시합니다 */
const TABS = [
  'impact',
  'storm',
  'blast',
  'hole',
  'meteor',
  'sun',
  'build',
  'mythic',
  'war',
]

export function requestedTab(
  search = window.location.search,
): string | undefined {
  const wanted = new URLSearchParams(search).get('open')
  return TABS.find((tab) => tab === wanted)
}
