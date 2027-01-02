/**
 * 우주 지도(우주 모드): 화면 전체의 3D 우주 위에 머리 단추·찾기·거리 안내·아래 도구·정보 창을 얹습니다.
 * 시뮬레이터와 따로 받는 페이지라(/cosmos/), 첫 화면 용량에 들어가지 않습니다.
 */
import {
  For,
  Show,
  Suspense,
  createEffect,
  createSignal,
  lazy,
  on,
  onCleanup,
  onMount,
  untrack,
} from 'solid-js'
import { locale, syncLocale } from '@/shared/i18n'
import { clamp, distance as gapOf } from '@/shared/lib'
import { CITIES, daytimeFor, makeFilm } from '../model/film'
import type { City } from '../model/film'
import { today } from '../model/data'
import { julianDay } from '../model/planets'
import { makeIndex, search } from '../model/search'
import { launchedWith, missionById, shipOf } from '../model/mission'
import type { Case } from '../model/mission'
import { SIGNS } from '../model/signs'
import { STOPS } from '../model/scale'
import { SUN } from '../model/things'
import type { Thing } from '../model/things'
import { formatDistance } from '../model/units'
import { Comet } from './Comet'
import { CosmosEngine } from './scene/CosmosEngine'
import type { CosmosInfo } from './scene/CosmosEngine'
import { CityPicker } from './film/CityPicker'
import { Film } from './film/Film'
import { ScaleBar } from './ScaleBar'
import { SearchBox } from './SearchBox'
import { TopBar, WEATHER } from './TopBar'
import { createWarp } from './warp/Warp'
import { pick, t } from './i18n'
import { StarIcon } from './icons'
import styles from './CosmosPage.module.css'

type Index = ReturnType<typeof makeIndex>
/** '성운' 단추가 차례로 데려가는 곳 */
const TOUR_NEBULAE = [
  'orion',
  'helix',
  'carina',
  'rosette',
  'crab',
  'eagle',
  'lagoon',
  'trifid',
  'butterfly',
  'horsehead',
]
/** '우주선' 단추와 '다음 우주선'의 차례: 이름난 것부터 */
const TOUR_CRAFT = [
  'voyager-1',
  'perseverance',
  'jwst',
  'apollo-11',
  'cassini',
  'parker',
  'danuri',
  'juno',
  'venera-13',
  'new-horizons',
  'change-4',
  'rosetta',
  'hubble',
  'curiosity',
]

/** 정보 창은 지도가 뜬 뒤에 따로 받음 (첫 화면의 용량을 줄이려고) */
const loadCards = () => import('./Card')
const Card = lazy(async () => ({ default: (await loadCards()).Card }))
const SignCard = lazy(async () => ({ default: (await loadCards()).SignCard }))
const CraftList = lazy(async () => ({
  default: (await loadCards()).CraftList,
}))

const Mission = lazy(async () => ({
  default: (await import('./mission/Mission')).Mission,
}))

export function CosmosPage() {
  let root: HTMLElement | undefined
  let canvas: HTMLCanvasElement | undefined
  let stage: HTMLDivElement | undefined
  let layer: HTMLDivElement | undefined
  let engine: CosmosEngine | undefined
  const [state, setState] = createSignal<
    'loading' | 'ready' | 'failed' | 'noWebgl'
  >('loading')
  const [info, setInfo] = createSignal<CosmosInfo>()
  const [index, setIndex] = createSignal<Index>([])
  const [thing, setThing] = createSignal<Thing>()
  const [sign, setSign] = createSignal(-1)
  const [zodiac, setZodiac] = createSignal(false)
  const [craft, setCraft] = createSignal(false)
  const [list, setList] = createSignal(false)
  const [limit, setLimit] = createSignal(11)
  const [say, setSay] = createSignal('')
  const [flash, setFlash] = createSignal(false)
  const [trip, setTrip] = createSignal<{
    city: City
    film: ReturnType<typeof makeFilm>
  }>()
  const [cities, setCities] = createSignal(false)
  const [mission, setMission] = createSignal(false)
  /** 미션 중에 지도에서 고른 것. 정보 창 대신 미션 창이 받음 */
  const [picked, setPicked] = createSignal<Thing>()
  const warp = createWarp()
  const fromEarth =
    new URLSearchParams(window.location.search).get('from') === 'earth'
  // list면 고르는 창부터, 미션의 이름이면 바로 시작
  const wanted = new URLSearchParams(window.location.search).get('mission')
  const asked = missionById(wanted)
  const launched = launchedWith(
    new URLSearchParams(window.location.search).get('run'),
  )
  const wantsMission = asked !== undefined || wanted === 'list'
  let filmTime = 0
  let nebula = 0

  const catalog = () => (state() === 'ready' ? engine?.catalog : undefined)
  const close = () => {
    setThing(undefined)
    setSign(-1)
    setList(false)
    engine?.select(undefined)
  }
  const visit = (next: Thing | undefined) => {
    if (!next) return
    setSign(-1)
    setList(false)
    engine?.visit(next)
    if (!untrack(mission)) return setThing(next)
    // 같은 것을 다시 눌러도 알리도록 비웠다 넣음
    setPicked(undefined)
    setPicked(next)
  }
  const openMission = () => {
    close()
    setZodiac(false)
    setPicked(undefined)
    setMission(true)
  }
  const closeMission = () => {
    setMission(false)
    engine?.stopStorm()
    engine?.select(undefined)
    stage?.focus()
  }
  /** 이 판에서 그릴 배나 소행성 */
  const shipIn = (run: Case) => {
    const all = catalog()
    return run.ship && all && shipOf(run.ship, all, today)
  }
  /** 찾은 곳 곁의 우주선을 잠깐 뒤에 보임(찾은 것부터 눈에 들어오게) */
  const showShip = (run: Case) => {
    const ship = shipIn(run)
    if (!ship) return
    setTimeout(() => {
      if (untrack(mission)) engine?.visit(ship)
    }, 2600)
  }
  const nextCraft = () => {
    const all = catalog()?.craft ?? []
    const now = TOUR_CRAFT.indexOf(thing()?.id ?? '')
    visit(all.find((c) => c.id === TOUR_CRAFT[(now + 1) % TOUR_CRAFT.length]))
  }
  const nextNebula = () => {
    const all = catalog()?.nebulae ?? []
    visit(all[(all.findIndex((n) => n.id === thing()?.id) + 1) % all.length])
  }
  /** 찾아서 고른 곳은 광속으로: 빛줄기가 화면을 덮은 사이 가까이 옮겨 놓고, 걷히며 마저 다가감 */
  const warpTo = (next: Thing) => {
    close()
    warp.go(pick(next.name), () => {
      engine?.jumpNear(next)
      visit(next)
    })
  }
  const openSign = (i: number) => {
    setMission(false)
    setThing(undefined)
    setList(false)
    engine?.select(undefined)
    setSign(i)
    setZodiac(true)
  }

  /** 여행 영상을 처음부터. 영상이 도는 동안 3D 카메라는 시간표를 따름 */
  const play = (city: City) => {
    setMission(false)
    const all = catalog()
    const m31 = all?.galaxies.find((g) => g.id === 'm31')
    const orion = all?.nebulae.find((n) => n.id === 'orion')
    if (!m31 || !orion) return
    close()
    setCities(false)
    setZodiac(false)
    filmTime = 0
    const day = daytimeFor(city, julianDay(Date.now()))
    const film = makeFilm(city, day, {
      m31: m31.at(),
      orion: orion.at(),
    })
    setTrip({ city, film })
    engine?.setFilm(() => film.poseAt(filmTime), day)
  }
  const stopFilm = () => {
    setTrip(undefined)
    engine?.setFilm(undefined)
    stage?.focus()
  }

  /** 테라노바의 날씨 지구본이 열리는지 먼저 보고, 열리면 광속으로 떠남. 안 열리면 이 자리에 머묾 */
  const backToEarth = async (query = 'from=cosmos') => {
    const reachable = await fetch(WEATHER, {
      method: 'HEAD',
      signal: AbortSignal.timeout(4000),
    })
      .then((response) => response.ok)
      .catch(() => false)
    if (!reachable) return setSay(t('nav.unreachable'))
    warp.go(
      t('explore.weather'),
      () => window.location.assign(`${WEATHER}?${query}`),
      true,
    )
  }

  const photo = async () => {
    const blob = await engine?.photo()
    if (!blob) return setSay(t('photo.failed'))
    setFlash(true)
    setTimeout(() => setFlash(false), 450)
    const link = document.createElement('a')
    link.href = URL.createObjectURL(blob)
    link.download = `universe-${new Date().toISOString().slice(0, 10)}.png`
    link.click()
    setTimeout(() => URL.revokeObjectURL(link.href), 10000)
    setSay(t('photo.saved'))
  }

  const shareUrl = () => {
    const url = new URL(
      `${import.meta.env.BASE_URL}cosmos/`,
      window.location.origin,
    )
    const now = thing()
    const at = info()
    if (now) url.searchParams.set('go', now.key)
    else if (at) url.searchParams.set('at', at.position.toFixed(2))
    return url.href
  }

  const start = async () => {
    setState('loading')
    if (!root || !canvas || !layer) return
    try {
      engine ??= new CosmosEngine(root, canvas, layer, {
        onInfo: setInfo,
        onPick: visit,
        onSign: openSign,
      })
    } catch {
      setState('noWebgl')
      warp.land()
      return
    }
    try {
      const known = await engine.load()
      setIndex(makeIndex(known))
      setState('ready')
      // 누르자마자 창이 열리게 미리 받아 둠. 못 받으면 창을 열 때 다시 받음
      loadCards().catch(() => undefined)
      // 행성을 거느린 먼 별과 왜소은하는 지도를 연 뒤에 더 받음. 못 받아도 지도는 그대로 쓸 수 있음
      const more = engine
        .loadMore()
        .then((extra) => setIndex(makeIndex([...known, ...extra])))
        .catch(() => undefined)
      const wanted = new URLSearchParams(window.location.search)
      const go = wanted.get('go')
      const at = Number(wanted.get('at'))
      // 테라노바에서 떠나왔으면 지구 곁에 내려, 빛줄기가 걷히며 시작
      if (fromEarth) {
        const earth = index().find((e) => e.thing.key === 'planet:earth')
        if (earth) engine.jumpNear(earth.thing)
        // 정보 창을 열지 않으므로 고른 표시도 지움
        engine.select(undefined)
        if (wantsMission) setMission(true)
        warp.land()
      } else if (wantsMission) setMission(true)
      else if (go) {
        const find = () => index().find((entry) => entry.thing.key === go)
        if (!find()) await more
        visit(find()?.thing)
      } else if (wanted.has('at') && Number.isFinite(at))
        engine.slide(clamp(at, 0, 8))
    } catch {
      setState('failed')
      warp.land()
    }
  }

  onMount(() => {
    syncLocale()
    // 날씨 지구본에서 떠나왔으면 지도를 읽는 동안에도 빛줄기로 덮어 둠. 새로 고쳐도 되풀이되지 않게 주소를 정리
    if (fromEarth) {
      warp.wait(t('explore.cosmos'))
      window.history.replaceState(null, '', window.location.pathname)
    }
    void start()
    const escape = (event: KeyboardEvent) => {
      if (event.key !== 'Escape' || cities()) return
      if (mission()) return closeMission()
      if (!open()) return
      close()
      stage?.focus()
    }
    document.addEventListener('keydown', escape)
    // 장면의 키보드 조작은 초점이 장면에 있을 때만
    stage?.addEventListener('keydown', onKeyDown)
    onCleanup(() => document.removeEventListener('keydown', escape))
    // 화면 키보드가 올라오면 보이는 높이가 줄어듦: 찾기 결과가 그 안에서 스크롤되게
    const viewport = window.visualViewport
    const measure = () =>
      root?.style.setProperty(
        '--visible',
        `${viewport?.height ?? window.innerHeight}px`,
      )
    viewport?.addEventListener('resize', measure)
    measure()
    onCleanup(() => viewport?.removeEventListener('resize', measure))
  })
  onCleanup(() => engine?.dispose())
  createEffect(() => {
    document.title = t('page.document')
  })
  createEffect(() => engine?.setLimit(limit()))
  createEffect(() => engine?.setCraft(craft()))
  createEffect(() => engine?.setZodiac(zodiac(), sign()))
  createEffect(() =>
    engine?.setPanel(Boolean(thing()) || sign() >= 0 || list() || mission()),
  )
  // 별자리 단추의 이름은 언어를 따라 바뀜
  createEffect(
    on([info, locale], () =>
      engine?.labelSigns(
        SIGNS.map((s) => ({ symbol: s.symbol, name: pick(s.name) })),
      ),
    ),
  )
  // 안내는 잠시 뒤 지움
  createEffect(() => {
    if (!say()) return
    const timer = setTimeout(() => setSay(''), 4000)
    onCleanup(() => clearTimeout(timer))
  })

  const onKeyDown = (event: KeyboardEvent) => {
    const turn = {
      ArrowLeft: [0.12, 0],
      ArrowRight: [-0.12, 0],
      ArrowUp: [0, 0.1],
      ArrowDown: [0, -0.1],
    }[event.key]
    if (turn) engine?.turn(turn[0], turn[1])
    else if (event.key === '+' || event.key === '=') engine?.zoom(-0.6)
    else if (event.key === '-' || event.key === '_') engine?.zoom(0.6)
    else return
    event.preventDefault()
  }

  /** 거대 구조 안의 이름난 은하 여섯 */
  const inside = () => {
    const now = thing()
    if (now?.kind !== 'structure') return []
    return index()
      .map((entry) => entry.thing)
      .filter(
        (other) =>
          other.kind === 'galaxy' && gapOf(other.at(), now.at()) < now.r,
      )
      .sort(
        (a, b) =>
          Number(b.famous ?? false) - Number(a.famous ?? false) ||
          (a.M ?? 0) - (b.M ?? 0),
      )
      .slice(0, 6)
  }
  const ready = () => state() === 'ready'
  const open = () => Boolean(thing()) || sign() >= 0 || list() || mission()
  const faint = () =>
    t(limit() <= 5 ? 'tool.few' : limit() <= 8 ? 'tool.some' : 'tool.many')
  const places = () =>
    [
      'planet:saturn',
      'nebula:orion',
      'galaxy:m31',
      'structure:great-attractor',
      'far:3c273',
      'far:afterglow',
    ]
      .map((key) => index().find((entry) => entry.thing.key === key)?.thing)
      .filter((found) => found !== undefined)
      .map((found) => ({ label: pick(found.name), go: () => warpTo(found) }))

  return (
    <main ref={root} class={styles.page}>
      {/* 3D 장면: 초점을 받아 화살표 키로 둘러보고 +·-로 오감 */}
      <div
        ref={stage}
        class={styles.stage}
        role="group"
        aria-roledescription={t('page.sceneRole')}
        tabIndex={0}
        aria-label={t('page.scene')}
      >
        <canvas ref={canvas} aria-hidden="true" />
      </div>
      <Show when={ready() && !trip()}>
        <Comet />
      </Show>
      <div ref={layer} class={styles.labels} />
      <Show when={!trip()}>
        <div class={styles.top}>
          <div class={styles.intro} data-ui>
            <TopBar
              onBack={() => void backToEarth()}
              onFilm={() => play(CITIES[0])}
              onPhoto={() => void photo()}
              shareUrl={shareUrl}
              onSay={setSay}
              places={places()}
              onMission={openMission}
            />
            <h1>{t('page.title')}</h1>
            <p>{t('page.lead')}</p>
            <SearchBox
              find={(query) => search(index(), query)}
              onPick={warpTo}
              disabled={!ready()}
            />
          </div>
          <Show when={info()}>
            {(now) => (
              <div class={styles.info} data-ui>
                <span>{t('info.distance')}</span>
                <b>{formatDistance(now().distance, locale())}</b>
                <small>
                  {t('info.fromSun', {
                    d: formatDistance(now().fromSun, locale()),
                  })}
                </small>
                <small class={styles.count}>
                  {t('info.loaded', {
                    n: now().stars.toLocaleString('en-US'),
                    t: now().tiles,
                  })}
                </small>
                <For each={now().credits}>
                  {(credit) => (
                    <a
                      href={credit.src}
                      target="_blank"
                      rel="noopener noreferrer"
                    >
                      {pick(credit.what)}: {credit.credit}
                    </a>
                  )}
                </For>
              </div>
            )}
          </Show>
        </div>

        <div class={styles.bottom} data-ui data-hidden={open()}>
          <div class={styles.tools}>
            <button
              type="button"
              class={styles.film}
              disabled={!ready()}
              onClick={() => play(CITIES[0])}
            >
              <StarIcon /> {t('tool.film')}
            </button>
            <button
              type="button"
              disabled={!ready()}
              onClick={() => setCities(true)}
            >
              {t('tool.street')}
            </button>
            <button
              type="button"
              disabled={!ready()}
              aria-pressed={mission()}
              onClick={() => (mission() ? closeMission() : openMission())}
            >
              {t('tool.mission')}
            </button>
            <button
              type="button"
              disabled={!ready()}
              onClick={() =>
                visit(
                  catalog()?.nebulae.find(
                    (n) =>
                      n.id === TOUR_NEBULAE[nebula++ % TOUR_NEBULAE.length],
                  ),
                )
              }
            >
              {t('tool.nebulae')}
            </button>
            <button
              type="button"
              disabled={!ready()}
              onClick={() => visit(catalog()?.made)}
            >
              {t('tool.made')}
            </button>
            <button
              type="button"
              disabled={!ready()}
              aria-pressed={craft()}
              onClick={() => {
                if (craft()) return setCraft(false)
                setCraft(true)
                nextCraft()
              }}
            >
              {t('tool.craft')}
            </button>
            <button
              type="button"
              disabled={!ready()}
              aria-pressed={zodiac()}
              onClick={() => {
                setZodiac(!zodiac())
                if (!zodiac()) setSign(-1)
              }}
            >
              <span aria-hidden="true">♈︎ </span>
              {t('tool.zodiac')}
            </button>
            <label
              class={styles.faint}
              style={{ '--share': (limit() - 4) / 7 }}
            >
              <span>{t('tool.faint')}</span>
              <input
                type="range"
                min={4}
                max={11}
                step={0.5}
                value={limit()}
                aria-valuetext={faint()}
                onInput={(event) => setLimit(Number(event.currentTarget.value))}
              />
            </label>
          </div>
          <ScaleBar
            position={info()?.position ?? 7}
            distance={info()?.distance ?? STOPS[7].distance}
            onGo={(i) => {
              close()
              engine?.goStop(i)
            }}
            onSlide={(position) => {
              if (open()) close()
              engine?.slide(position)
            }}
          />
        </div>
      </Show>

      {/* 창 조각을 받는 동안 지도까지 사라지지 않게 창만 따로 감쌈 */}
      <Suspense>
        <Show when={list() && catalog()}>
          {(all) => (
            <CraftList
              list={all().craft}
              now={thing()}
              onPick={(next) => {
                setCraft(true)
                visit(next)
              }}
              onClose={close}
            />
          )}
        </Show>
        <Show when={!list() && thing()} keyed>
          {(now) => (
            <Card
              thing={now}
              earth={catalog()?.planets.find((p) => p.id === 'earth')}
              inside={inside()}
              onClose={close}
              onPick={visit}
              onNext={() =>
                now.kind === 'nebula' ? nextNebula() : nextCraft()
              }
              onAll={() => setList(true)}
              onWeather={() => void backToEarth()}
            />
          )}
        </Show>
        <Show when={mission() && ready()}>
          <Mission
            start={asked}
            launched={launched}
            picked={picked()}
            onCraft={() => setCraft(true)}
            onFound={showShip}
            onGo={(key, run) => {
              const to =
                key === 'ship'
                  ? shipIn(run)
                  : index().find((entry) => entry.thing.key === key)?.thing
              // 은하 밖에서 시작해도 오래 날지 않게 가까이 옮겨 놓고 다가감
              if ((info()?.fromSun ?? 1) > 0.001) engine?.jumpNear(to ?? SUN)
              engine?.visit(to ?? SUN)
            }}
            onRide={(kind, run, done) => {
              const rock = kind === 'strike' ? shipIn(run) : undefined
              if (!rock) return engine?.rideStorm(done)
              engine?.visit(rock)
              setTimeout(() => {
                if (!untrack(mission)) return
                engine?.strike(rock)
                setTimeout(done, 3200)
              }, 900)
            }}
            onLeave={(query) => void backToEarth(query)}
            onClose={closeMission}
          />
        </Show>
        <Show when={sign() >= 0}>
          <SignCard
            index={sign()}
            onClose={() => setSign(-1)}
            onPick={setSign}
            onEarth={() => engine?.faceSign(sign())}
            onAround={() => engine?.circleSign(sign())}
          />
        </Show>
      </Suspense>

      <Show when={trip()} keyed>
        {(now) => (
          <Film
            city={now.city}
            film={now.film}
            onTime={(seconds) => (filmTime = seconds)}
            onStop={stopFilm}
            onExplore={stopFilm}
            onCities={() => {
              stopFilm()
              setCities(true)
            }}
          />
        )}
      </Show>
      <Show when={cities()}>
        <CityPicker onPick={play} onClose={() => setCities(false)} />
      </Show>

      <Show when={state() !== 'ready'}>
        <div
          class={styles.notice}
          role={state() === 'loading' ? 'status' : 'alert'}
          data-ui
        >
          <p>
            {t(
              state() === 'failed'
                ? 'page.failed'
                : state() === 'noWebgl'
                  ? 'page.noWebgl'
                  : 'page.loading',
            )}
          </p>
          <Show when={state() === 'failed'}>
            <button type="button" onClick={() => void start()}>
              {t('page.retry')}
            </button>
          </Show>
        </div>
      </Show>
      <p role="status" class={say() ? styles.toast : 'sr-only'}>
        {say()}
      </p>
      <Show when={flash()}>
        <div class={styles.flash} aria-hidden="true" />
      </Show>
      {warp.view()}
    </main>
  )
}
