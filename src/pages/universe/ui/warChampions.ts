/**
 * 우주 대전에 가세한 신적 존재와 대형 병기를 한 줄 글로 만듭니다 (패널의 카드와 정보 카드가 함께 씀).
 */
import { BEING_BY_ID } from '../model/mythic/catalog'
import { MEGAWEAPONS } from '../model/war/catalog'
import { fallenBeings } from '../model/world/war'
import type { War } from '../model/world/types'
import { pick, t } from './i18n'

/** 한쪽 편의 신적 존재들(결투에 졌으면 표시)과 대형 병기: '수르트 · 오딘 (쓰러짐) · 전쟁 거신병' */
function sideText(war: War, side: 'a' | 'b', fallen: Set<string>): string {
  // 어느 편인지에 따라 그 편의 존재와 병기를 고름
  const beings = side === 'a' ? war.aBeings : war.bBeings
  const weaponId = side === 'a' ? war.aWeapon : war.bWeapon
  // 존재 이름 목록. 결투에 진 존재는 뒤에 '(쓰러짐)'을 붙입니다
  const parts = beings.map((id) => {
    const name = pick(BEING_BY_ID[id].name)
    return fallen.has(id) ? `${name} (${t('war.fallen')})` : name
  })
  // 대형 병기가 있으면 맨 뒤에
  if (weaponId) parts.push(pick(MEGAWEAPONS[weaponId].name))
  // 아무것도 없으면 줄표. 빈 문자열은 거짓으로 보므로 || 오른쪽이 쓰입니다
  return parts.join(' · ') || '—'
}

/** 두 편의 신적 존재·대형 병기 한 줄 (아무것도 없으면 null) */
export function championsLine(war: War, year: number): string | null {
  if (
    !war.aBeings.length &&
    !war.bBeings.length &&
    !war.aWeapon &&
    !war.bWeapon
  )
    return null
  // 지금 시각까지 결투에 져 쓰러진 존재들
  const fallen = fallenBeings(war, year)
  return t('war.vs', {
    a: sideText(war, 'a', fallen),
    b: sideText(war, 'b', fallen),
  })
}
