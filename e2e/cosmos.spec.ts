/**
 * 우주 지도(/cosmos/) E2E: 거리 눈금 아홉과 사이 구간, 키보드·끌기·굴리기, 찾기와 광속 이동,
 * 여행 영상, 휴대폰 폭과 화면 키보드, 시뮬레이터로 오가기, axe를 확인합니다.
 */
import type { Page } from '@playwright/test'
import { axe, expect, start, test } from './helpers'

// 눈금마다의 '보는 거리'. 참고한 화면의 표기와 같은 값
const STOPS = [
  ['태양', /124 AU/],
  ['가까운 별', /19\.6\s*광년/],
  ['우리 이웃', /1,?30\d\s*광년/],
  ['우리 은하', /22\.8만\s*광년/],
  ['국부 은하군', /848만\s*광년/],
  ['가까운 은하', /8,?480만\s*광년/],
  ['초은하단', /10\.4억\s*광년/],
  ['30억 광년', /30(\.0)?억\s*광년/],
  ['우주의 끝', /1,?370억\s*광년/],
] as const

async function openMap(page: Page, path = '/cosmos/') {
  await page.goto(path)
  // 별 목록을 다 받아 단추가 켜질 때까지 (소프트웨어 WebGL이라 넉넉히)
  await expect(page.getByRole('button', { name: '성운' })).toBeEnabled({
    timeout: 60_000,
  })
}
const distance = (page: Page) => page.getByText('보는 거리').locator('..')
const slider = (page: Page) =>
  page.getByRole('slider', { name: '거리', exact: true })
const position = async (page: Page) =>
  Number(await slider(page).getAttribute('aria-valuenow'))

test('미션: 단서로 달을 찾아 돌아올 길을 고르고 지구로 떠난다', async ({
  page,
}) => {
  test.setTimeout(180_000)
  // 달 판이 나오게 시작하는 순간만 난수를 고정
  await openMap(page)
  await page.getByRole('button', { name: '미션', exact: true }).click()
  await page.evaluate(() => {
    Math.random = () => 0
  })
  await page.getByRole('button', { name: '시작하기' }).first().click()
  const mission = page.getByRole('complementary', { name: '귀환선 구조' })
  await settled(page, '미션')
  const box = page.getByRole('combobox')
  await box.fill('달')
  await box.press('Enter')
  await expect(mission.getByText(/찾았습니다/)).toBeVisible({ timeout: 30_000 })
  await mission.getByRole('button', { name: '다음' }).click()
  await settled(page, '미션 길 고르기')
  await mission.getByRole('button', { name: /크게 돌아 오기/ }).click()
  await page.route('**/TerraNova/weather/**', (route) =>
    route.fulfill({ contentType: 'text/html', body: '<title>지구</title>' }),
  )
  await mission.getByRole('button', { name: '빛줄기를 지나 지구로' }).click()
  await page.waitForURL(/mission=rescue&run=moon\.steady\.90\.26$/)
})

/**
 * 움직이는 지도에서의 axe. 별 이름표는 겹치면 옅어지며 사라지는데(0.3초, 누를 수 없음) 그 사이를 재면
 * 작은 단추로 지적되므로 다시 재 봄. 늘 남아 있는 문제는 그대로 실패함
 */
const settled = (page: Page, label: string) =>
  expect(() => axe(page, label)).toPass({ timeout: 20_000 })

test('미션: 태양의 구름을 타고 지구까지 간다', async ({ page }) => {
  test.setTimeout(180_000)
  await openMap(page, '/cosmos/?mission=storm')
  const mission = page.getByRole('complementary', { name: '태양 폭풍 추적' })
  await expect(mission.getByText('지구로 오는 구름 고르기')).toBeVisible({
    timeout: 30_000,
  })
  await settled(page, '폭풍 미션')
  const next = mission.getByRole('button', { name: '다음' })
  await mission.getByRole('button', { name: /한가운데에서/ }).click()
  await settled(page, '폭풍 미션의 까닭')
  await next.click()
  await mission.getByRole('button', { name: /^(21|32|52)시간 뒤/ }).click()
  await next.click()
  await expect(mission.getByText(/지구를 덮쳤습니다/)).toBeVisible({
    timeout: 60_000,
  })
  await next.click()
  await expect(
    mission.getByRole('button', { name: '빛줄기를 지나 지구로' }),
  ).toBeVisible()
})

test('미션: 쏘아 올린 보이저가 목성부터 지금 있는 곳까지 간다', async ({
  page,
}) => {
  test.setTimeout(180_000)
  await openMap(page, '/cosmos/?mission=voyager&run=launch.30')
  const mission = page.getByRole('complementary', { name: '보이저의 길' })
  await expect(mission.getByText('1979년 7월 9일, 목성')).toBeVisible({
    timeout: 30_000,
  })
  for (const answer of [
    /더 빠른 속도/,
    /얼음 조각/,
    /옆으로 누워/,
    /빠른 바람/,
  ]) {
    await mission.getByRole('button', { name: answer }).click()
    await mission.getByRole('button', { name: '다음' }).click()
  }
  const box = page.getByRole('combobox')
  await box.fill('보이저 2')
  await box.press('Enter')
  await mission.getByRole('button', { name: '다음' }).click({ timeout: 30_000 })
  await expect(mission.getByText('98', { exact: true })).toBeVisible()
  await settled(page, '보이저의 끝')
})

test('거리 눈금 아홉을 모두 오가고 사이 구간도 손잡이·키보드로 움직인다', async ({
  page,
}) => {
  test.setTimeout(240_000)
  await openMap(page)
  for (const [i, [name, far]] of STOPS.entries()) {
    await page.getByRole('button', { name, exact: true }).click()
    await expect
      .poll(() => position(page), { timeout: 30_000 })
      .toBeCloseTo(i, 1)
    await expect(distance(page)).toContainText(far)
  }

  // 키보드: 맨 앞으로, 반의 반 눈금씩 사이 구간으로
  await slider(page).focus()
  await page.keyboard.press('Home')
  await expect.poll(() => position(page), { timeout: 20_000 }).toBeLessThan(0.1)
  for (let i = 1; i <= 4; i++) {
    const before = await position(page)
    await page.keyboard.press('ArrowRight')
    await expect
      .poll(() => position(page), { timeout: 20_000 })
      .toBeGreaterThan(before + 0.1)
  }

  // 손잡이 끌기: 은하 눈금과 국부 은하군 사이에 놓으면 그 사이에 머묾
  const from = await slider(page).boundingBox()
  const a = await page
    .getByRole('button', { name: '우리 은하', exact: true })
    .boundingBox()
  const b = await page
    .getByRole('button', { name: '국부 은하군', exact: true })
    .boundingBox()
  if (!from || !a || !b) throw new Error('눈금을 찾지 못했습니다')
  const middle = (a.x + a.width / 2 + b.x + b.width / 2) / 2
  const y = from.y + from.height / 2
  await page.mouse.move(from.x + from.width / 2, y)
  await page.mouse.down()
  await page.mouse.move(middle, y, { steps: 6 })
  await page.mouse.up()
  await expect
    .poll(() => position(page), { timeout: 20_000 })
    .toBeCloseTo(3.5, 0)

  // 굴리면 손잡이가 따라 움직임
  const before = await position(page)
  await page.mouse.move(640, 360)
  await page.mouse.wheel(0, 600)
  await expect
    .poll(() => position(page), { timeout: 20_000 })
    .toBeGreaterThan(before)
})

test('행성을 앞 글자로 찾아 광속으로 가고, 정보 창이 열린다', async ({
  page,
}) => {
  test.setTimeout(180_000)
  await openMap(page)
  const search = page.getByRole('combobox')
  for (const query of ['토', 'sat']) {
    await search.fill(query)
    await expect(
      page.getByRole('option', { name: /토성/ }).first(),
    ).toBeVisible()
  }
  await page.getByRole('option', { name: /토성/ }).first().click()
  await expect(page.getByText('광속 이동 → 토성')).toBeVisible()
  await expect(page.getByRole('heading', { name: '토성' })).toBeVisible({
    timeout: 30_000,
  })
  await axe(page, '행성 정보')
  await page.keyboard.press('Escape')
  await expect(page.getByRole('heading', { name: '토성' })).toHaveCount(0)
})

test('정보 창에서 날씨·외계 행성·우주선이 들른 곳을 읽는다', async ({
  page,
}) => {
  test.setTimeout(240_000)
  await openMap(page, '/cosmos/?go=planet:earth')
  await page.getByText('지구의 날씨').click()
  await expect(page.getByText(/질소 78%/)).toBeVisible()
  await axe(page, '행성의 날씨')
  await page.keyboard.press('Escape')

  // 별 목록에 없던 별도 찾아가 행성 일곱을 봄
  await page.getByRole('combobox').fill('trappist-1')
  await page.getByRole('option', { name: /트라피스트-1/ }).click()
  await expect(
    page.getByRole('heading', { name: 'TRAPPIST-1 h', exact: true }),
  ).toBeAttached({ timeout: 30_000 })
  await axe(page, '외계 행성')
  await page.keyboard.press('Escape')

  await page.getByRole('combobox').fill('보이저 2호')
  await page.getByRole('option', { name: /보이저 2호/ }).click()
  await expect(page.getByRole('heading', { name: '지나온 길' })).toBeVisible({
    timeout: 30_000,
  })
  await expect(
    page.getByRole('listitem').filter({ hasText: '1989년 8월 25일' }),
  ).toContainText('해왕성')
  await axe(page, '우주선 정보')
})

/** 카메라가 도착해 '보는 거리'가 1초 동안 그대로일 때까지 기다림 */
async function landed(page: Page) {
  const range = page.locator('[class*="info"] b').first()
  let before = ''
  await expect
    .poll(
      async () => {
        const now = (await range.textContent()) ?? ''
        const same = now !== '' && now === before
        before = now
        return same
      },
      { timeout: 60_000, intervals: [1000] },
    )
    .toBe(true)
}

test('성운·우주선·별자리·지어낸 행성과 여행 영상을 열 수 있다', async ({
  page,
}) => {
  test.setTimeout(240_000)
  await openMap(page)
  await axe(page, '우주 지도')
  await page.getByRole('button', { name: '성운' }).click()
  await expect(page.getByRole('heading', { name: /오리온/ })).toBeVisible({
    timeout: 20_000,
  })
  // 날아가는 동안에는 이름표끼리 스쳐 지나가므로, 보는 거리가 멈춘 뒤에 잼
  await landed(page)
  await axe(page, '성운 정보')
  await page.keyboard.press('Escape')

  await page.getByRole('button', { name: '황도 별자리' }).click()
  await expect(
    page.getByRole('button', { name: '황도 별자리' }),
  ).toHaveAttribute('aria-pressed', 'true')

  await page.getByRole('button', { name: '우주 한 바퀴' }).click()
  const film = page.getByRole('dialog')
  await expect(film).toBeVisible()
  await film.getByRole('button', { name: '다음 장' }).click()
  await axe(page, '여행 영상')
  await film.getByRole('button', { name: '그만 보기' }).click()
  await expect(film).toHaveCount(0)
})

test('휴대폰 폭에서 넘치지 않고, 화면 키보드가 올라와도 찾기 칸과 결과가 보인다', async ({
  page,
}) => {
  test.setTimeout(120_000)
  await page.setViewportSize({ width: 390, height: 844 })
  await openMap(page)
  expect(
    await page.evaluate(() => document.documentElement.scrollWidth),
  ).toBeLessThanOrEqual(390)
  await axe(page, '휴대폰')
  const search = page.getByRole('combobox')
  await search.click()
  // 화면 키보드가 차지하는 만큼 보이는 높이를 줄임
  await page.setViewportSize({ width: 390, height: 440 })
  await search.fill('화성')
  const option = page.getByRole('option').first()
  await expect(option).toBeVisible()
  for (const target of [search, option]) {
    const box = await target.boundingBox()
    if (!box) throw new Error('보이지 않습니다')
    expect(box.y).toBeGreaterThanOrEqual(0)
    expect(box.y + box.height).toBeLessThanOrEqual(440)
  }
})

test('시뮬레이터와 오가고, 지어낸 행성에서 고른 재해 탭이 열린다', async ({
  page,
}) => {
  test.setTimeout(180_000)
  await page.goto('/')
  await page.getByRole('link', { name: '우주 지도' }).click()
  await expect(page).toHaveURL(/\/cosmos\/$/)
  await expect(page).toHaveTitle(/우주 지도/)
  await openMap(page, '/cosmos/?go=made')
  const link = page.locator('a[href*="?open=blast"]')
  await expect(link).toBeVisible({ timeout: 30_000 })
  await link.click()
  await expect(page.getByRole('heading', { name: '우주 관리' })).toBeVisible()
  await expect(
    page.getByRole('tab', { selected: true }).first(),
  ).not.toHaveText(/충돌/)
})

test('시뮬레이터 머리글은 휴대폰 폭의 두 언어에서 화면 밖으로 넘치지 않는다', async ({
  page,
}) => {
  test.setTimeout(120_000)
  await page.setViewportSize({ width: 360, height: 740 })
  await start(page)
  for (const language of ['English', '한국어']) {
    const button = page.getByRole('button', { name: language })
    await button.click()
    for (const target of [
      button,
      page.getByRole('link', { name: /우주 지도|Cosmos map/ }),
    ]) {
      const box = await target.boundingBox()
      if (!box) throw new Error('보이지 않습니다')
      expect(box.x).toBeGreaterThanOrEqual(0)
      expect(box.x + box.width).toBeLessThanOrEqual(360)
    }
  }
})
