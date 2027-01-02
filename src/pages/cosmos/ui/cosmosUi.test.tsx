/**
 * 테스트: 우주 지도의 정보 창·찾기·거리 눈금·머리 단추·여행 영상
 * 3D 장면(WebGL)은 jsdom에 없으므로 E2E가 보고, 여기서는 그 위에 얹는 부품만 실제 자료 파일로 봅니다.
 */
import { createSignal } from 'solid-js'
import { fireEvent, render, screen } from '@solidjs/testing-library'
import userEvent from '@testing-library/user-event'
import { setLocale } from '@/shared/i18n'
import { CITIES, makeFilm } from '../model/film'
import { loadCatalog, loadMore } from '../model/data'
import type { Catalog } from '../model/data'
import { makeIndex, search } from '../model/search'
import type { Thing } from '../model/things'
import { SUN } from '../model/things'
import { Card, CraftList, SignCard } from './Card'
import { CityPicker } from './film/CityPicker'
import { Film } from './film/Film'
import { ScaleBar } from './ScaleBar'
import { SearchBox } from './SearchBox'
import { TopBar } from './TopBar'

// 2027-01-01의 율리우스일
const DAY = 2461406.5
let catalog: Catalog
beforeAll(async () => {
  const { readFile } = await import('node:fs/promises')
  vi.stubGlobal('fetch', async (url: string) => {
    const file = `public/cosmos/${url.replace(/^.*cosmos\//, '')}`
    return new Response(await readFile(file, 'utf8'))
  })
  // jsdom에 없는 캔버스·대화상자·크기 감시는 빈 것으로
  vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(null)
  HTMLDialogElement.prototype.showModal ??= () => {}
  HTMLDialogElement.prototype.close ??= () => {}
  vi.stubGlobal(
    'ResizeObserver',
    class {
      observe() {}
      disconnect() {}
    },
  )
  catalog = await loadCatalog(() => DAY)
})
afterAll(() => vi.unstubAllGlobals())
beforeEach(() => setLocale('ko'))

const card = (thing: Thing, inside: Thing[] = []) => {
  const calls = {
    onClose: vi.fn(),
    onPick: vi.fn(),
    onNext: vi.fn(),
    onAll: vi.fn(),
    onWeather: vi.fn(),
  }
  const view = render(() => (
    <Card
      thing={thing}
      earth={catalog.planets.find((p) => p.id === 'earth')}
      inside={inside}
      {...calls}
    />
  ))
  return { ...calls, ...view }
}

describe('정보 창', () => {
  it('모든 종류의 천체가 두 언어 이름과 내용을 보인다', () => {
    const shown = [
      SUN,
      ...catalog.planets,
      ...catalog.craft,
      ...catalog.nebulae,
      ...catalog.structures,
      ...catalog.far,
      catalog.made,
      catalog.milkyWay,
      ...catalog.galaxies.slice(0, 20),
    ]
    for (const thing of shown)
      for (const language of ['ko', 'en'] as const) {
        setLocale(language)
        const { unmount } = card(thing)
        expect(
          screen.getByRole('heading', { level: 2 }),
          thing.key,
        ).toHaveTextContent(thing.name[language])
        expect(document.body.textContent, thing.key).not.toMatch(
          /NaN|undefined|Infinity/,
        )
        unmount()
      }
  })

  it('빛이 떠난 때를 만 년이 안 되면 햇수 그대로 읽는다', () => {
    const ring = catalog.nebulae.find((n) => n.id === 'ring')
    if (!ring) throw new Error('고리성운')
    card(ring)
    expect(
      screen.getByText('지금 보는 빛은 2,580년 전에 떠났습니다.'),
    ).toBeVisible()
  })

  it('성운은 다음 성운으로, 우주선은 다음과 전체 목록으로 이어진다', async () => {
    const nebula = card(catalog.nebulae[0])
    await userEvent.click(screen.getByRole('button', { name: '다음 성운' }))
    expect(nebula.onNext).toHaveBeenCalledOnce()
    nebula.unmount()
    const craft = card(catalog.craft[0])
    await userEvent.click(screen.getByRole('button', { name: '모두 보기' }))
    expect(craft.onAll).toHaveBeenCalledOnce()
    await userEvent.click(screen.getByRole('button', { name: '닫기' }))
    expect(craft.onClose).toHaveBeenCalledOnce()
  })

  it('행성은 기온·중력을 보이고, 날씨를 펼치면 바람과 공기를 읽을 수 있다', async () => {
    const earth = catalog.planets.find((p) => p.id === 'earth')
    if (!earth) throw new Error('지구')
    const calls = card(earth)
    expect(screen.getByText('15 °C')).toBeVisible()
    expect(screen.getByText('9.81 m/s²')).toBeVisible()
    const wind = screen.getByText(/제트 기류는 시속 400km/)
    expect(wind).not.toBeVisible()
    await userEvent.click(screen.getByText('지구의 날씨'))
    expect(wind).toBeVisible()
    await userEvent.click(
      screen.getByRole('button', { name: '지금 세계의 날씨 보기' }),
    )
    expect(calls.onWeather).toHaveBeenCalledOnce()
  })

  it('우주선은 상태와 들른 곳의 날짜를, 아직 안 간 곳은 예정으로 보인다', async () => {
    const find = (id: string) => {
      const craft = catalog.craft.find((c) => c.id === id)
      if (!craft) throw new Error(id)
      return craft
    }
    const voyager = card(find('voyager-2'))
    expect(screen.getByText('일하는 중')).toBeVisible()
    expect(screen.getByText('1977년 8월 20일')).toBeVisible()
    const stops = screen.getAllByRole('listitem').map((li) => li.textContent)
    expect(stops).toContain('1989년 8월 25일해왕성지나감')
    expect(
      await screen.findByRole('heading', { name: '지나온 길' }),
    ).toBeVisible()
    voyager.unmount()

    card(find('juice'))
    expect(
      screen.getAllByRole('listitem').map((li) => li.textContent),
    ).toContain('2031년 7월목성예정')
  })

  it('길 자료를 받지 못하면 알리고, 다시 시도할 수 있다', async () => {
    const real = globalThis.fetch
    vi.stubGlobal('fetch', async () => new Response('', { status: 500 }))
    card(catalog.craft[0])
    expect(
      await screen.findByText('지나온 길을 받지 못했습니다.'),
    ).toBeVisible()
    vi.stubGlobal('fetch', real)
    await userEvent.click(screen.getByRole('button', { name: '다시 시도' }))
    expect(
      await screen.findByRole('heading', { name: '지나온 길' }),
    ).toBeVisible()
  })

  it('별은 거느린 행성을 가까운 것부터 보이고 생명 가능 지대를 알린다', async () => {
    const { hosts } = await loadMore()
    const star = hosts.find((h) => h.key === 'star:trappist-1')
    if (!star) throw new Error('트라피스트-1')
    card(star)
    expect(screen.getByRole('heading', { level: 2 })).toHaveTextContent(
      '트라피스트-1',
    )
    const planets = await screen.findAllByRole('heading', { level: 4 })
    expect(planets.map((h) => h.textContent)).toEqual(
      ['b', 'c', 'd', 'e', 'f', 'g', 'h'].map((n) => `TRAPPIST-1 ${n}`),
    )
    expect(screen.getByText('천문학자가 잰 값')).toBeVisible()
    expect(screen.getAllByText('생명 가능 지대 안').length).toBeGreaterThan(1)
  })

  it('지어낸 행성에서 시뮬레이터의 아홉 탭으로 내려간다', () => {
    card(catalog.made)
    expect(
      screen.getAllByRole('link').map((a) => a.getAttribute('href')),
    ).toEqual(
      [
        'impact',
        'storm',
        'blast',
        'hole',
        'meteor',
        'sun',
        'build',
        'mythic',
        'war',
      ].map((tab) => `/?open=${tab}`),
    )
  })

  it('우주선 목록에서 고르고, 별자리 창에서 보는 자리를 바꾼다', async () => {
    const onPick = vi.fn()
    const list = render(() => (
      <CraftList list={catalog.craft} onPick={onPick} onClose={vi.fn()} />
    ))
    await userEvent.click(screen.getByRole('button', { name: /보이저 1호/ }))
    expect(onPick.mock.calls[0]?.[0].id).toBe('voyager-1')
    list.unmount()

    const onEarth = vi.fn()
    const onAround = vi.fn()
    render(() => (
      <SignCard
        index={0}
        onClose={vi.fn()}
        onPick={vi.fn()}
        onEarth={onEarth}
        onAround={onAround}
      />
    ))
    await userEvent.click(screen.getByRole('button', { name: '지구에서 보기' }))
    await userEvent.click(
      screen.getByRole('button', { name: '옆에서 둘러보기' }),
    )
    expect(onEarth).toHaveBeenCalledOnce()
    expect(onAround).toHaveBeenCalledOnce()
  })
})

describe('찾기 칸', () => {
  it('키보드로 고르고, 없는 이름이면 없다고 알린다', async () => {
    const index = makeIndex([...catalog.planets, ...catalog.things])
    const onPick = vi.fn()
    render(() => (
      <SearchBox
        find={(query) => search(index, query)}
        onPick={onPick}
        disabled={false}
      />
    ))
    const input = screen.getByRole('combobox')
    await userEvent.type(input, '목성')
    expect(screen.getAllByRole('option').length).toBeGreaterThan(0)
    await userEvent.keyboard('{ArrowDown}{ArrowUp}{Enter}')
    expect(onPick.mock.calls[0]?.[0].id).toBe('jupiter')
    await userEvent.clear(input)
    await userEvent.type(input, '없는별이름')
    expect(screen.queryAllByRole('option')).toHaveLength(0)
    expect(screen.getByRole('status')).toHaveTextContent(/\S/)
  })
})

describe('거리 눈금', () => {
  it('눈금을 누르면 그곳으로, 키보드로는 사이 구간까지 움직인다', async () => {
    const onGo = vi.fn()
    const [position, setPosition] = createSignal(3)
    render(() => (
      <ScaleBar
        position={position()}
        distance={1}
        onGo={onGo}
        onSlide={setPosition}
      />
    ))
    await userEvent.click(screen.getByRole('button', { name: '우주의 끝' }))
    expect(onGo).toHaveBeenCalledWith(8)
    const slider = screen.getByRole('slider', { name: '거리' })
    slider.focus()
    await userEvent.keyboard('{ArrowRight}')
    expect(slider).toHaveAttribute('aria-valuenow', '3.25')
    await userEvent.keyboard('{PageUp}{ArrowLeft}')
    expect(slider).toHaveAttribute('aria-valuenow', '4')
    await userEvent.keyboard('{Home}')
    expect(slider).toHaveAttribute('aria-valuenow', '0')
    expect(screen.getByRole('button', { name: '더 가까이' })).toBeDisabled()
    await userEvent.keyboard('{End}{ArrowRight}')
    expect(slider).toHaveAttribute('aria-valuenow', '8')
  })
})

describe('머리 단추', () => {
  it('둘러보기에서 시뮬레이터로 가거나 영상을 켜고, Escape로 닫는다', async () => {
    const onFilm = vi.fn()
    const onBack = vi.fn()
    const go = vi.fn()
    render(() => (
      <TopBar
        onBack={onBack}
        onFilm={onFilm}
        onPhoto={vi.fn()}
        onMission={vi.fn()}
        onSay={vi.fn()}
        shareUrl={() => 'https://example.com/cosmos/?at=3'}
        places={[{ label: '토성', go }]}
      />
    ))
    const explore = screen.getByRole('button', { name: '둘러보기' })
    await userEvent.click(explore)
    expect(
      screen.getByRole('link', { name: /재해 시뮬레이터/ }),
    ).toHaveAttribute('href', '/')
    await userEvent.keyboard('{Escape}')
    expect(explore).toHaveAttribute('aria-expanded', 'false')
    expect(explore).toHaveFocus()
    await userEvent.click(explore)
    await userEvent.click(screen.getByRole('button', { name: '토성' }))
    expect(go).toHaveBeenCalledOnce()
  })
})

describe('여행 영상', () => {
  const show = () => {
    const calls = {
      onTime: vi.fn(),
      onStop: vi.fn(),
      onExplore: vi.fn(),
      onCities: vi.fn(),
    }
    const m31 = catalog.galaxies.find((g) => g.id === 'm31')
    const orion = catalog.nebulae.find((n) => n.id === 'orion')
    if (!m31 || !orion) throw new Error('자료가 없습니다')
    const film = makeFilm(CITIES[0], DAY, {
      m31: m31.at(),
      orion: orion.at(),
    })
    render(() => <Film city={CITIES[0]} film={film} {...calls} />)
    return calls
  }

  it('장을 넘기고 끝까지 가면 마무리 글과 다음 할 일을 보인다', async () => {
    const calls = show()
    await userEvent.click(screen.getByRole('button', { name: '다음 장' }))
    await userEvent.click(screen.getByRole('button', { name: '멈춤' }))
    expect(
      screen.getByRole('button', { name: '이어 보기' }),
    ).toBeInTheDocument()
    const line = screen.getByRole('slider', { name: '시간 막대' })
    fireEvent.input(line, { target: { value: line.getAttribute('max') } })
    expect(screen.getByText('우리는 이만큼 작습니다')).toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: '직접 둘러보기' }))
    expect(calls.onExplore).toHaveBeenCalledOnce()
  })

  it('Escape로 그만 보고, 출발 도시를 고른다', async () => {
    const calls = show()
    await userEvent.keyboard('{Escape}')
    expect(calls.onStop).toHaveBeenCalledOnce()
    const onPick = vi.fn()
    render(() => <CityPicker onPick={onPick} onClose={vi.fn()} />)
    await userEvent.click(
      screen.getByRole('button', { name: /부산/, hidden: true }),
    )
    expect(onPick.mock.calls[0]?.[0].id).toBe('busan')
  })
})
