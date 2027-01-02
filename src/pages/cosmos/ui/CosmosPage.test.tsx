/**
 * 테스트: 우주 지도 전체 흐름
 * 그래픽 장치(WebGLRenderer)와 그림 받기만 가짜로 바꾸고, 카메라·이름표·고르기·자료는 진짜를 씁니다.
 * 시간은 가짜 시계로 흘려 비행이 끝난 뒤의 거리를 바로 확인합니다.
 */
import { readFileSync } from 'node:fs'
import { fireEvent, render, screen, within } from '@solidjs/testing-library'
import { setLocale } from '@/shared/i18n'
import { CosmosPage } from './CosmosPage'

vi.mock('three', async (original) => {
  const three = await original<typeof import('three')>()
  const picture = () => {
    const texture = new three.Texture()
    texture.image = { width: 8, height: 4 }
    return texture
  }
  return {
    ...three,
    WebGLRenderer: class {
      toneMapping = 0
      autoClear = true
      domElement: HTMLCanvasElement
      constructor(options: { canvas: HTMLCanvasElement }) {
        this.domElement = options.canvas
      }
      setPixelRatio() {}
      getPixelRatio() {
        return 1
      }
      setSize() {}
      clear() {}
      clearDepth() {}
      render() {}
      dispose() {}
    },
    TextureLoader: class {
      load(_: string, done?: (texture: unknown) => void) {
        const texture = picture()
        done?.(texture)
        return texture
      }
      loadAsync() {
        return Promise.resolve(picture())
      }
    },
  }
})

/** 아무 그리기나 받아 주는 2D 붓 */
const pixels = (width: number, height: number) => ({
  data: new Uint8ClampedArray(width * height * 4).fill(200),
  width,
  height,
})
const brush = new Proxy(
  {},
  {
    get: (_, name) =>
      name === 'createImageData'
        ? pixels
        : name === 'getImageData'
          ? (_x: number, _y: number, w: number, h: number) => pixels(w, h)
          : () => ({ addColorStop() {} }),
    set: () => true,
  },
)

const terranova = vi.fn(() => ({ ok: false }))
beforeEach(() => {
  setLocale('ko')
  vi.useFakeTimers({
    toFake: ['setTimeout', 'clearTimeout', 'performance', 'Date'],
    now: new Date('2027-01-01T00:00:00Z'),
  })
  // 한 프레임을 0.1초로 길게 잡아 긴 비행도 빨리 지나가게 함
  vi.stubGlobal('requestAnimationFrame', (run: FrameRequestCallback) =>
    setTimeout(() => run(performance.now()), 100),
  )
  vi.stubGlobal('cancelAnimationFrame', (id: number) => clearTimeout(id))
  vi.stubGlobal(
    'ResizeObserver',
    class {
      observe() {}
      disconnect() {}
    },
  )
  vi.stubGlobal('fetch', (url: string) => {
    if (url.startsWith('/TerraNova/')) return Promise.resolve(terranova())
    const body = readFileSync(`public/cosmos/${url.replace(/^.*cosmos\//, '')}`)
    return Promise.resolve({
      ok: true,
      json: () => Promise.resolve(JSON.parse(body.toString())),
      arrayBuffer: () => Promise.resolve(new Uint8Array(body).buffer),
    })
  })
  // jsdom은 배치를 하지 않으므로 화면 크기와 2D 붓을 정해 줌
  Object.defineProperties(HTMLElement.prototype, {
    clientWidth: { configurable: true, get: () => 1440 },
    clientHeight: { configurable: true, get: () => 900 },
    setPointerCapture: { configurable: true, value: () => {} },
  })
  Object.defineProperty(HTMLCanvasElement.prototype, 'getContext', {
    configurable: true,
    value: () => brush,
  })
  HTMLDialogElement.prototype.showModal ??= () => {}
  HTMLDialogElement.prototype.close ??= () => {}
})
afterEach(() => {
  vi.useRealTimers()
  vi.unstubAllGlobals()
  window.history.replaceState(null, '', '/')
})

const pass = (seconds: number) => vi.advanceTimersByTimeAsync(seconds * 1000)
const open = async (query = '') => {
  window.history.replaceState(null, '', `/cosmos/${query}`)
  const view = render(() => <CosmosPage />)
  await vi.waitFor(async () => {
    await pass(0.05)
    expect(screen.getByRole('button', { name: '성운' })).toBeEnabled()
  })
  await pass(12)
  return view
}
const click = (name: string | RegExp) =>
  fireEvent.click(screen.getByRole('button', { name }))
const slider = () => screen.getByRole('slider', { name: '거리' })
const at = () => Number(slider().getAttribute('aria-valuenow'))

describe('우주 지도', { timeout: 30_000 }, () => {
  it('눈금 아홉마다 잰 거리까지 날아가고, 손잡이는 사이 구간에도 머문다', async () => {
    await open()
    const stops = [
      ['태양', '124 AU'],
      ['가까운 별', '19.6 광년'],
      ['우리 이웃', '1,300광년'],
      ['우리 은하', '22.8만 광년'],
      ['국부 은하군', '848만 광년'],
      ['가까운 은하', '8,480만 광년'],
      ['초은하단', '10.4억 광년'],
      ['30억 광년', '30억 광년'],
      ['우주의 끝', '1,370억 광년'],
    ]
    for (const [i, [name, far]] of stops.entries()) {
      click(name)
      await pass(14)
      expect(at(), name).toBeCloseTo(i, 1)
      expect(slider()).toHaveAttribute('aria-valuetext', `${name}, ${far}`)
    }
    slider().focus()
    fireEvent.keyDown(slider(), { key: 'Home' })
    await pass(3)
    // 바라보는 곳이 태양에서 벗어난 만큼 눈금이 조금 밀릴 수 있어 걸음마다 견줌
    while (at() < 7.9) {
      const before = at()
      fireEvent.keyDown(slider(), { key: 'ArrowRight' })
      await pass(3)
      expect(at() - before).toBeGreaterThan(Math.min(0.1, 7.95 - before))
      expect(at() - before).toBeLessThan(0.4)
    }
  })

  it('굴리기·끌기·방향키·더하기 키로 둘러본다', async () => {
    await open('?at=3')
    expect(at()).toBeCloseTo(3, 0)
    const stage = screen.getByRole('group', { name: /우주|3D/ })
    const before = at()
    fireEvent.wheel(stage, { deltaY: 400, clientX: 700, clientY: 400 })
    await pass(2)
    expect(at()).toBeGreaterThan(before)
    fireEvent.wheel(stage, { deltaY: -400, clientX: 300, clientY: 300 })
    fireEvent.wheel(stage, { deltaY: -6, deltaMode: 1 })
    await pass(2)
    for (const key of ['ArrowLeft', 'ArrowUp', '+', '-', '-'])
      fireEvent.keyDown(stage, { key })
    await pass(2)
    // 두 손가락을 벌리면 가까워짐
    const near = at()
    const finger = (
      type: 'pointerDown' | 'pointerMove' | 'pointerUp',
      id: number,
      x: number,
    ) => {
      const event = new MouseEvent(type.toLowerCase(), {
        bubbles: true,
        clientX: x,
        clientY: 400,
      })
      Object.defineProperty(event, 'pointerId', { value: id })
      fireEvent(stage, event)
    }
    finger('pointerDown', 1, 600)
    finger('pointerMove', 1, 560)
    finger('pointerDown', 2, 800)
    finger('pointerMove', 2, 1000)
    finger('pointerUp', 1, 560)
    finger('pointerUp', 2, 1000)
    await pass(2)
    expect(at()).toBeLessThan(near)
    // 가만히 두면 천천히 돎(오류 없이)
    await pass(8)
  })

  it.each([
    ['planet:saturn', '토성'],
    ['planet:earth', '지구'],
    ['sun', '태양'],
    ['nebula:orion', /오리온/],
    ['galaxy:m31', /안드로메다/],
    ['structure:coma', /머리털/],
    ['far:afterglow', '빅뱅의 잔광'],
    ['craft:voyager-1', '보이저 1호'],
    ['craft:hubble', /허블/],
    ['made', '오리지널 행성'],
    ['star:0', /\S/],
  ])('주소로 부탁받은 %s에 다가가 정보 창을 연다', async (key, title) => {
    await open(`?go=${key}`)
    expect(screen.getByRole('heading', { level: 2 })).toHaveTextContent(title)
    fireEvent.keyDown(document, { key: 'Escape' })
    await pass(1)
    expect(screen.queryByRole('heading', { level: 2 })).toBeNull()
  })

  it('장면을 누르면 그 자리의 것이 골라진다', async () => {
    await open('?go=galaxy:m31')
    fireEvent.keyDown(document, { key: 'Escape' })
    await pass(3)
    const stage = screen.getByRole('group', { name: /우주|3D/ })
    for (const type of ['pointerdown', 'pointerup']) {
      const event = new MouseEvent(type, {
        bubbles: true,
        clientX: 720,
        clientY: 450,
      })
      Object.defineProperty(event, 'pointerId', { value: 1 })
      fireEvent(stage, event)
    }
    await pass(1)
    expect(screen.getByRole('heading', { level: 2 })).toHaveTextContent(
      /안드로메다/,
    )
  })

  it('찾아서 고르면 광속 이동을 지나 도착한다', async () => {
    await open()
    const box = screen.getByRole('combobox')
    fireEvent.focus(box)
    fireEvent.input(box, { target: { value: 'jup' } })
    fireEvent.click(screen.getAllByRole('option')[0])
    expect(screen.getByText('광속 이동 → 목성')).toBeInTheDocument()
    await pass(12)
    expect(screen.queryByText('광속 이동 → 목성')).toBeNull()
    expect(screen.getByRole('heading', { level: 2 })).toHaveTextContent('목성')
  })

  it('우주선 차례와 목록, 별자리, 희미한 별을 쓴다', async () => {
    await open()
    click('우주선')
    await pass(10)
    const first = screen.getByRole('heading', { level: 2 }).textContent
    click('다음 우주선')
    await pass(10)
    expect(screen.getByRole('heading', { level: 2 })).not.toHaveTextContent(
      first ?? '',
    )
    click('모두 보기')
    // 목록은 따로 받는 조각이라 한 박자 뒤에 나옴
    await pass(0.1)
    click(/허블/)
    await pass(10)
    click('닫기')
    click('황도 별자리')
    await pass(6)
    const sign = document.querySelector('[data-sign]')
    if (!sign) throw new Error('별자리 단추가 없습니다')
    fireEvent.click(sign)
    await pass(2)
    click('지구에서 보기')
    await pass(8)
    click('옆에서 둘러보기')
    await pass(8)
    click('닫기')
    fireEvent.input(screen.getByRole('slider', { name: '희미한 별' }), {
      target: { value: '4' },
    })
    await pass(1)
    expect(screen.getByRole('slider', { name: '희미한 별' })).toHaveAttribute(
      'aria-valuetext',
      '적게',
    )
  })

  it('여행 영상이 끝까지 흘러 마무리 화면이 나오고 지도로 돌아온다', async () => {
    await open()
    click('우주 한 바퀴')
    await pass(400)
    const film = screen.getByRole('dialog')
    expect(within(film).getByText('우리는 이만큼 작습니다')).toBeInTheDocument()
    fireEvent.click(within(film).getByRole('button', { name: '직접 둘러보기' }))
    expect(screen.queryByRole('dialog')).toBeNull()
    expect(screen.getByRole('button', { name: '성운' })).toBeEnabled()
  })

  it('테라노바가 열리지 않으면 떠나지 않고 알린다', async () => {
    await open()
    fireEvent.click(
      screen.getByRole('link', { name: /지구로/ }) ??
        screen.getByRole('button', { name: /지구로/ }),
    )
    await pass(1)
    expect(terranova).toHaveBeenCalled()
    expect(
      screen
        .getAllByRole('status')
        .map((e) => e.textContent)
        .join(' '),
    ).toMatch(/닿을 수 없어/)
  })

  it('테라노바에서 떠나오면 빛줄기가 걷히며 지구 곁에 도착하고, 주소를 정리한다', async () => {
    window.history.replaceState(null, '', '/cosmos/?from=earth')
    render(() => <CosmosPage />)
    const warping = () =>
      screen
        .getAllByRole('status')
        .some((e) => e.textContent.includes('우주 지도'))
    await vi.waitFor(async () => {
      await pass(0.05)
      expect(warping()).toBe(true)
    })
    await pass(3)
    expect(warping()).toBe(false)
    expect(window.location.search).toBe('')
    // 지구 곁(거리 자의 첫 눈금 가까이)이고 정보 창은 열지 않음
    expect(at()).toBeLessThan(1)
    expect(screen.queryByRole('heading', { name: '지구' })).toBeNull()
  })

  it('떠난 뒤 뒤로 가기로 되살아나면 광속 이동의 덮개를 걷는다', async () => {
    window.history.replaceState(null, '', '/cosmos/?from=earth')
    document.documentElement.setAttribute('data-arriving', '')
    render(() => <CosmosPage />)
    const cover = () =>
      screen
        .queryAllByRole('status')
        .some((e) => e.textContent.includes('광속 이동'))
    // 지도를 읽기 전부터 덮여 있음
    expect(cover()).toBe(true)
    const back = new Event('pageshow')
    Object.defineProperty(back, 'persisted', { value: true })
    window.dispatchEvent(back)
    expect(cover()).toBe(false)
    document.documentElement.removeAttribute('data-arriving')
  })

  it('날씨 지구본으로 가는 길이 둘러보기에도 있다', async () => {
    await open()
    click('둘러보기')
    expect(screen.getByRole('link', { name: /날씨 지구본/ })).toHaveAttribute(
      'href',
      '/TerraNova/weather/?from=cosmos',
    )
  })

  it('미션: 단서로 달을 찾고 돌아올 길을 골라 지구로 떠난다', async () => {
    // 달 판이 나오게
    vi.spyOn(Math, 'random').mockReturnValue(0)
    await open()
    click('미션')
    const [start] = await screen.findAllByRole('button', { name: '시작하기' })
    fireEvent.click(start)
    const mission = within(screen.getByRole('complementary'))
    expect(mission.getAllByRole('listitem')).toHaveLength(1)
    const find = async (name: string) => {
      const box = screen.getByRole('combobox')
      fireEvent.input(box, { target: { value: name } })
      fireEvent.keyDown(box, { key: 'Enter' })
      await pass(3)
    }
    // 틀리면 단서가 하나 더 나오고, 정보 창은 열리지 않음
    await find('화성')
    expect(mission.getByText(/화성에는 없습니다/)).toBeInTheDocument()
    expect(mission.getAllByRole('listitem')).toHaveLength(2)
    expect(screen.queryByRole('heading', { name: '화성' })).toBeNull()
    await find('달')
    expect(mission.getByText(/찾았습니다/)).toBeInTheDocument()
    expect(mission.getByText('찾은 점수 14/20')).toBeInTheDocument()
    await pass(3)
    fireEvent.click(mission.getByRole('button', { name: '다음' }))
    fireEvent.click(mission.getByRole('button', { name: /곧장 오기 · 2.5일/ }))
    fireEvent.click(
      mission.getByRole('button', { name: '빛줄기를 지나 지구로' }),
    )
    await pass(1)
    expect(terranova).toHaveBeenCalled()
    fireEvent.keyDown(document, { key: 'Escape' })
    expect(screen.queryByRole('complementary')).toBeNull()
    vi.mocked(Math.random).mockRestore()
  })

  it('미션: 태양의 구름을 가려내고 닿는 때를 셈해 지구까지 따라간다', async () => {
    vi.spyOn(Math, 'random').mockReturnValue(0)
    await open('?mission=storm')
    const mission = within(await screen.findByRole('complementary'))
    const button = (name: string | RegExp) =>
      mission.getByRole('button', { name })
    fireEvent.click(button(/왼쪽 가장자리/))
    // 틀려도 까닭을 듣고 넘어감
    expect(mission.getByText(/옆으로 지나갑니다/)).toBeInTheDocument()
    expect(mission.getByText('얻은 점수 4/12')).toBeInTheDocument()
    fireEvent.click(button('다음'))
    fireEvent.click(button('21시간 뒤'))
    fireEvent.click(button('다음'))
    expect(mission.getByText(/부풀며 지구로/)).toBeInTheDocument()
    expect(mission.queryByRole('button', { name: '다음' })).toBeNull()
    await pass(13)
    expect(mission.getByText(/지구를 덮쳤습니다/)).toBeInTheDocument()
    fireEvent.click(button('다음'))
    expect(button('빛줄기를 지나 지구로')).toBeInTheDocument()
    vi.mocked(Math.random).mockRestore()
  })

  it('구름을 따라가다 그만두면 지도를 바로 둘러볼 수 있다', async () => {
    vi.spyOn(Math, 'random').mockReturnValue(0)
    await open()
    click('미션')
    const start = await screen.findAllByRole('button', { name: '시작하기' })
    fireEvent.click(start[1])
    const mission = within(screen.getByRole('complementary'))
    for (const name of [/한가운데에서/, '다음', '21시간 뒤', '다음'])
      fireEvent.click(mission.getByRole('button', { name }))
    await pass(2)
    fireEvent.keyDown(document, { key: 'Escape' })
    await pass(13)
    expect(screen.queryByRole('complementary')).toBeNull()
    click('우리 은하')
    await pass(8)
    expect(at()).toBeCloseTo(3, 0)
    vi.mocked(Math.random).mockRestore()
  })

  it('미션: 쏘아 올리고 오면 보이저 2호의 네 행성을 지나 점수를 남긴다', async () => {
    localStorage.removeItem('terranova:missions')
    await open('?mission=voyager&run=launch.32')
    const mission = within(await screen.findByRole('complementary'))
    const press = (name: string | RegExp) =>
      fireEvent.click(mission.getByRole('button', { name }))
    for (const answer of [/더 빠른 속도/, /얼음 조각/, /옆으로/, /빠른 바람/]) {
      press(answer)
      press('다음')
      await pass(1)
    }
    const box = screen.getByRole('combobox')
    fireEvent.input(box, { target: { value: '보이저 2' } })
    fireEvent.keyDown(box, { key: 'Enter' })
    await pass(3)
    press('다음')
    expect(mission.getByText('100')).toBeInTheDocument()
    expect(mission.getByText('최고 100점')).toBeInTheDocument()
    press('다른 미션 보기')
    expect(mission.getAllByRole('button', { name: '시작하기' })).toHaveLength(4)
  })

  it('발사하지 않고 보이저의 길을 고르면 먼저 지구로 보낸다', async () => {
    await open('?mission=voyager')
    const mission = within(await screen.findByRole('complementary'))
    fireEvent.click(mission.getAllByRole('button', { name: '시작하기' })[2])
    await pass(1)
    // 테라노바에 닿지 않는 시험이라 그 자리에 머묾
    expect(terranova).toHaveBeenCalled()
    expect(mission.getAllByRole('button', { name: '시작하기' })).toHaveLength(4)
  })

  it('미션: 소행성에 맞는 방법과 때를 골라 밀어낸다', async () => {
    vi.spyOn(Math, 'random').mockReturnValue(0)
    await open('?mission=asteroid')
    const mission = within(await screen.findByRole('complementary'))
    const press = (name: string | RegExp) =>
      fireEvent.click(mission.getByRole('button', { name }))
    press(/우주선을 부딪히기/)
    expect(mission.getByText(/디모르포스/)).toBeInTheDocument()
    press('다음')
    press(/해에 가장 가까울 때/)
    press('다음')
    expect(mission.queryByRole('button', { name: '다음' })).toBeNull()
    await pass(6)
    expect(mission.getByText(/지구를 비켜 갑니다/)).toBeInTheDocument()
    press('다음')
    expect(mission.getByText(/퉁구스카 하늘에서 터집니다/)).toBeInTheDocument()
    vi.mocked(Math.random).mockRestore()
  })

  it('날씨 지구본에서 미션을 고르고 오면 바로 시작한다', async () => {
    window.history.replaceState(null, '', '/cosmos/?from=earth&mission=rescue')
    render(() => <CosmosPage />)
    await vi.waitFor(async () => {
      await pass(0.05)
      expect(
        screen.getByRole('heading', { name: '귀환선 구조' }),
      ).toBeInTheDocument()
    })
    expect(window.location.search).toBe('')
  })

  it('자료를 받지 못하면 까닭과 다시 시도를 보인다', async () => {
    const good = globalThis.fetch
    vi.stubGlobal('fetch', () => Promise.reject(new Error('끊김')))
    render(() => <CosmosPage />)
    await vi.waitFor(async () => {
      await pass(0.05)
      expect(screen.getByRole('alert')).toBeInTheDocument()
    })
    vi.stubGlobal('fetch', good)
    click('다시 시도')
    await vi.waitFor(async () => {
      await pass(0.05)
      expect(screen.getByRole('button', { name: '성운' })).toBeEnabled()
    })
  })
})
