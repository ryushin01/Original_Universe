/**
 * 우주 모드의 3D 엔진입니다. 카메라를 늘 원점에 두고 우주를 반대로 옮겨,
 * 우주선(수 킬로미터)부터 우주 배경 복사(460억 광년)까지 한 장면으로 이어 그립니다.
 */
import {
  ACESFilmicToneMapping,
  Color,
  Group,
  NoToneMapping,
  PerspectiveCamera,
  Quaternion,
  Scene,
  Vector3,
  WebGLRenderer,
} from 'three'
import {
  add,
  clamp,
  cross,
  distance as gapOf,
  dot,
  length,
  normalize,
  scale,
  smoothstep,
  sub,
} from '@/shared/lib'
import type { Vec3 } from '@/shared/lib'
import { locale } from '@/shared/i18n'
import { loadCatalog, loadMore } from '../../model/data'
import type { Catalog } from '../../model/data'
import { cruise, flightPath, flightSeconds } from '../../model/flight'
import type { FlightPath } from '../../model/flight'
import { julianDay, planetById } from '../../model/planets'
import {
  START,
  STOPS,
  distanceAt,
  positionOf,
  targetAt,
} from '../../model/scale'
import { SUN, labelColor } from '../../model/things'
import type { Thing } from '../../model/things'
import {
  GALAXY_UP,
  GALAXY_X,
  KM,
  TILT,
  apparentMagnitude,
  headingToward,
  headingVector,
} from '../../model/units'
import { CraftModel } from './craftModel'
import { StormCloud } from './storm'
import { labelBox, lettersOf, placeLabels } from './labels'
import type { Box, Candidate, Disc } from './labels'
import { Pictures } from './pictures'
import type { Credit } from './pictures'
import { DeepField, StarField } from './points'
import type { Frame } from './points'
import {
  MadePlanet,
  SUN_RADIUS,
  SolarSystem,
  StarDisc,
  ZodiacLines,
} from './solar'

export const MAX_DISTANCE = 6e10
export const MIN_DISTANCE = 2e-6

/** 화면에 적을 지금 상태 */
export interface CosmosInfo {
  distance: number
  fromSun: number
  position: number
  stars: number
  tiles: number
  credits: Credit[]
}

/** 여행 영상이 정해 주는 카메라 */
export interface FilmPose {
  target: Vec3
  distance: number
  /** 대상에서 카메라로 가는 방향 */
  way: Vec3
  up?: Vec3
  /** 이름표를 바라보는 것 근처만 남김 */
  calm?: boolean
  /** 열린 창을 피해 비켜 보임(미션). 영상은 화면 가운데 그대로 */
  aside?: boolean
}

interface Callbacks {
  onInfo: (info: CosmosInfo) => void
  onPick: (thing: Thing) => void
  onSign: (index: number) => void
}

/** 따라붙는 대상: 움직여도 함께 가고, free 안쪽에서는 자리를 벗어나지 않음 */
interface Hold {
  at: () => Vec3
  offset: Vec3
  nearest: number
  free: number
}

interface Flight {
  from: () => Vec3
  to: () => Vec3
  path: FlightPath
  t: number
  seconds: number
  az: number
  el: number
  turn: number
  tip: number
}

/** 이름표 하나의 DOM과 지금 상태 */
interface Tag {
  element: HTMLButtonElement
  thing?: Thing
  dx: number
  dy: number
  centered: boolean
  size: number
  until: number
}

const ZERO: Vec3 = [0, 0, 0]
const ECLIPTIC_UP: Vec3 = [0, -Math.sin(TILT), Math.cos(TILT)]

export class CosmosEngine {
  catalog?: Catalog
  private readonly renderer: WebGLRenderer
  private readonly scene = new Scene()
  private readonly world = new Group()
  private readonly camera = new PerspectiveCamera(55, 1, 1e-12, 1e12)
  private readonly small: boolean
  private readonly stars: StarField
  private readonly deep: DeepField
  private readonly pictures: Pictures
  private readonly solar: SolarSystem
  private readonly sun: StarDisc
  private readonly visited: StarDisc
  private made?: MadePlanet
  private readonly zodiac: ZodiacLines
  private readonly craftModel = new CraftModel()
  private storm?: StormCloud

  private target: Vec3 = START.target
  private distance = START.distance
  private az = START.az
  private el = START.el
  private flight?: Flight
  private zoomTo?: number
  private zoomSpeed = 0
  private pivot?: Vec3
  private hold?: Hold
  private touched = 0
  private position: Vec3 = ZERO
  /** 땅 위의 우주선을 볼 때 그 땅이 아래로 오게 돌린 틀 */
  private readonly frame = new Quaternion()
  private readonly frameGoal = new Quaternion()
  private shift = [0, 0]

  private selected?: Thing
  private panelOpen = false
  private showCraft = false
  private limit = 11
  private film?: () => FilmPose
  private filmDay?: number
  private still: boolean
  private raf = 0
  private last = 0
  private ticks = 0
  private width = 1
  private height = 1
  private disposed = false
  private readonly tags = new Map<string, Tag>()
  private readonly shown = new Set<string>()
  private readonly rested = new Map<string, number>()
  private readonly signs: HTMLButtonElement[] = []
  private readonly resize: ResizeObserver
  private readonly off: (() => void)[] = []

  constructor(
    private readonly root: HTMLElement,
    canvas: HTMLCanvasElement,
    private readonly layer: HTMLElement,
    private readonly callbacks: Callbacks,
  ) {
    this.small = window.innerWidth < 768 || navigator.hardwareConcurrency <= 4
    this.still = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    this.renderer = new WebGLRenderer({
      canvas,
      powerPreference: 'high-performance',
    })
    this.renderer.toneMapping = NoToneMapping
    this.renderer.autoClear = false
    this.scene.background = new Color('#010205')
    this.scene.add(this.world)
    this.stars = new StarField(this.world)
    this.deep = new DeepField(this.world, this.small)
    this.pictures = new Pictures(this.world, this.small)
    this.sun = new StarDisc(this.world, 'sun')
    this.sun.show(SUN)
    this.visited = new StarDisc(this.world)
    this.solar = new SolarSystem(this.world)
    this.zodiac = new ZodiacLines(this.world)
    this.resize = new ResizeObserver(() => this.fit())
    this.resize.observe(root)
    this.fit()
    this.listen()
    this.raf = requestAnimationFrame(this.tick)
  }

  /** 이름표 목록과 별을 받음. 끝나면 찾기·단추를 쓸 수 있음 */
  async load(): Promise<Thing[]> {
    const [catalog] = await Promise.all([
      loadCatalog(() => this.now),
      this.stars.load(),
    ])
    if (this.disposed) return []
    this.catalog = catalog
    this.pictures.place(catalog)
    this.made = new MadePlanet(this.world, catalog.made.at())
    // 별자리 선의 꼭짓점을 그 방향의 밝은 별에 맞춤
    const bright = this.stars.named
      .filter((star) => (star.mag ?? 9) < 5.6)
      .map((star) => ({ way: normalize(star.at()), at: star.at() }))
    this.zodiac.build(
      catalog.zodiac,
      (way) => bright.find((star) => dot(star.way, way) > 0.99996)?.at,
    )
    return [
      SUN,
      ...catalog.planets,
      ...catalog.craft,
      ...catalog.things.slice(1),
      ...this.stars.named,
    ]
  }

  /** 지도를 연 뒤에 더 받는 것: 목록 밖의 별과 왜소은하. 찾기에 더할 목록을 돌려줌 */
  async loadMore(): Promise<Thing[]> {
    const { hosts, dwarfs } = await loadMore()
    if (this.disposed || !this.catalog) return []
    this.stars.add(hosts)
    this.deep.add(dwarfs)
    this.catalog.things.push(...dwarfs)
    return [...hosts, ...dwarfs]
  }

  // ── 밖에서 부르는 동작 ──

  /** 천체로 날아가고, 그것을 고른 것으로 둠 */
  visit(thing: Thing) {
    this.select(thing)
    const { nearest, distance, view } = this.viewOf(thing)
    const free =
      thing.kind === 'model'
        ? 25000
        : ['structure', 'galaxy', 'nebula', 'far'].includes(thing.kind)
          ? 0.4 * distance
          : 0
    this.fly({ at: thing.at, offset: ZERO, nearest, free }, distance, view)
  }

  /** 광속 이동이 화면을 덮은 사이, 그 천체를 조금 떨어져 바라보는 자리로 바로 옮김 */
  jumpNear(thing: Thing) {
    this.select(thing)
    const { distance, view } = this.viewOf(thing)
    this.flight = undefined
    this.hold = undefined
    this.target = thing.at()
    this.distance = Math.min(MAX_DISTANCE, distance * 8)
    if (view) {
      this.az = view.az - 0.5
      this.el = clamp(view.el, -1.4, 1.4)
    }
    this.frame.copy(this.frameGoal)
  }

  select(thing: Thing | undefined) {
    this.selected = thing
    if (thing?.kind === 'star') this.visited.show(thing)
    const on = thing?.craft?.on
    if (thing && on) {
      const planet = this.catalog?.planets.find((other) => other.id === on.body)
      const up = planet ? normalize(sub(thing.at(), planet.at())) : GALAXY_UP
      this.frameGoal.setFromUnitVectors(
        new Vector3(...GALAXY_UP),
        new Vector3(...up),
      )
    } else this.frameGoal.identity()
  }

  /** 정보 창이 열리면 천체가 창에 가리지 않게 화면 가운데를 옮김 */
  setPanel(open: boolean) {
    this.panelOpen = open
  }

  goStop(index: number) {
    const stop = STOPS[index]
    this.select(undefined)
    if (stop.id === 'galaxy' && this.catalog)
      this.fly(
        {
          at: this.catalog.milkyWay.at,
          offset: ZERO,
          nearest: MIN_DISTANCE,
          free: 25000,
        },
        stop.distance,
      )
    else if (stop.target) {
      const at = stop.target
      this.fly(
        { at: () => at, offset: ZERO, nearest: MIN_DISTANCE, free: 0 },
        stop.distance,
        undefined,
        true,
      )
    } else
      this.fly(
        this.holdSun(),
        stop.distance,
        index === 0 ? this.tilted() : undefined,
      )
  }

  /** 손잡이를 끄는 동안 바로 그 거리로 */
  slide(position: number) {
    this.stopFlight()
    this.hold = undefined
    this.pivot = undefined
    this.zoomTo = undefined
    this.touched = performance.now()
    // 태양에서 멀리 벗어나 있으면 눈금이 정한 자리로 부드럽게 돌아옴
    this.target = targetAt(position)
    this.distance = distanceAt(position)
  }

  /** 한 번에 얼마나 다가갈지(로그). 키보드와 휴대폰 단추가 씀 */
  zoom(amount: number) {
    this.stopFlight()
    this.touched = performance.now()
    const now = Math.log(this.distance)
    const goal = clamp((this.zoomTo ?? now) + amount, now - 4, now + 4)
    this.zoomTo = clamp(
      goal,
      Math.log(this.hold?.nearest ?? MIN_DISTANCE),
      Math.log(MAX_DISTANCE),
    )
  }

  turn(az: number, el: number) {
    this.touched = performance.now()
    if (this.flight) {
      this.flight.az += az
      this.flight.el += el
    }
    this.az += az
    this.el = clamp(this.el + el, -1.55, 1.55)
  }

  setLimit(limit: number) {
    this.limit = limit
  }

  setCraft(on: boolean) {
    this.showCraft = on
  }

  setZodiac(on: boolean, selected = -1) {
    this.zodiac.on = on
    this.zodiac.selected = selected
  }

  /** 지구에서 본 그 별자리 */
  faceSign(index: number) {
    const way = this.zodiac.anchors[index]
    if (!way) return
    this.select(undefined)
    this.fly(this.holdSun(), 4e-4, headingToward(way))
  }

  /** 별자리를 옆에서 둘러봄 */
  circleSign(index: number) {
    const anchor = this.zodiac.anchors[index]
    if (!anchor) return
    const at = scale(anchor, 3)
    this.select(undefined)
    this.fly(
      { at: () => at, offset: ZERO, nearest: MIN_DISTANCE, free: 60 },
      170,
      undefined,
      false,
      1.4,
    )
  }

  /** 천체를 놓는 시각. 영상은 출발한 도시가 낮인 때로 고정 */
  private get now() {
    return this.filmDay ?? julianDay(Date.now())
  }

  setFilm(film: (() => FilmPose) | undefined, day?: number) {
    if (this.film && !film) {
      // 영상이 멈춘 자리에서 그대로 둘러볼 수 있게 카메라를 넘겨받음
      const pose = this.film()
      const view = headingToward(scale(pose.way, -1))
      this.az = view.az
      this.el = clamp(view.el, -1.5, 1.5)
      this.target = pose.target
      this.distance = pose.distance
      this.hold =
        length(pose.target) < 0.01 * pose.distance ? this.holdSun() : undefined
      this.frame.identity()
      this.frameGoal.identity()
    }
    this.flight = undefined
    this.zoomTo = undefined
    this.film = film
    this.filmDay = day
  }

  /** 태양의 구름을 타고 지구까지. 닿으면 지구 곁에 머물고 onEnd를 부름 */
  rideStorm(onEnd: () => void) {
    const earth = this.catalog?.planets.find((one) => one.id === 'earth')
    if (!earth) return onEnd()
    this.select(undefined)
    this.storm ??= new StormCloud(this.world)
    const wide = this.width < 768 ? 1.7 : 1
    const pose = this.storm.launch(
      earth.at(),
      ECLIPTIC_UP,
      wide,
      this.still,
      () => {
        // 그만두어 이미 다른 곳을 보고 있으면 아무것도 하지 않음
        if (this.film !== pose) return
        this.setFilm(undefined)
        this.visit(earth)
        onEnd()
      },
    )
    this.setFilm(pose)
  }
  /** 고른 소행성에서 폭발이 퍼짐 */
  strike(thing: Thing) {
    this.storm ??= new StormCloud(this.world)
    const at = thing.at()
    this.storm.burst(at, sub(this.position, at), 2.6 * this.craftSize(thing))
  }
  /** 구름을 타던 것을 그만둠 */
  stopStorm() {
    if (!this.storm) return
    if (this.film) this.setFilm(undefined)
    this.storm.clear()
  }

  /** 지금 화면을 그림으로 */
  photo(): Promise<Blob | null> {
    this.render()
    return new Promise((resolve) =>
      this.renderer.domElement.toBlob(resolve, 'image/png'),
    )
  }

  /** 주소로 되살릴 수 있는 지금 자리 */
  get view() {
    return {
      distance: this.distance,
      az: this.az,
      el: this.el,
      target: this.target,
    }
  }

  restore(view: CosmosEngine['view']) {
    Object.assign(this, {
      distance: clamp(view.distance, 1e-13, MAX_DISTANCE),
      az: view.az,
      el: view.el,
      target: view.target,
    })
  }

  dispose() {
    this.disposed = true
    cancelAnimationFrame(this.raf)
    this.resize.disconnect()
    this.pictures.stop()
    for (const off of this.off) off()
    this.renderer.dispose()
    this.layer.replaceChildren()
  }

  // ── 카메라 ──

  private holdSun(): Hold {
    return { at: SUN.at, offset: ZERO, nearest: 1.5 * SUN_RADIUS, free: 0 }
  }

  /** 황도면을 58도 위에서 내려다보는 방향 (행성 궤도가 둥글게 펼쳐 보임) */
  private tilted(degrees = 58) {
    const now = headingVector({ az: this.az, el: this.el })
    const over = dot(now, ECLIPTIC_UP)
    const flat = normalize(sub(now, scale(ECLIPTIC_UP, over)))
    const angle = (degrees * Math.PI) / 180
    return headingToward(
      scale(
        add(
          scale(flat, Math.cos(angle)),
          scale(ECLIPTIC_UP, (over < 0 ? -1 : 1) * Math.sin(angle)),
        ),
        -1,
      ),
    )
  }

  /** 우주선을 그리는 크기(파섹). 실제로는 보이지 않으므로 크게 */
  private craftSize(thing: Thing): number {
    const on = thing.craft?.on
    const radius = on ? (planetById(on.body)?.radiusKm ?? 3000) : 0
    if (!on) return 10000 * KM
    return Math.min(2600, radius * (on.km > 0 ? 0.35 : 0.06)) * KM
  }

  private viewOf(thing: Thing): {
    nearest: number
    distance: number
    view?: { az: number; el: number }
  } {
    const narrow = this.width < 768
    const wide = narrow ? 1.6 : 1
    const at = thing.at()
    if (thing.kind === 'craft') {
      const size = this.craftSize(thing)
      const base = { nearest: 1.5 * size, distance: size * (narrow ? 5.6 : 4) }
      if (thing.craft?.on) {
        // 해가 비치는 쪽에서, 땅이 화면 아래에 오게. 방향각은 돌린 틀 안에서 잼
        const back = this.frameGoal.clone().invert()
        const sun = new Vector3(...normalize(scale(at, -1))).applyQuaternion(
          back,
        )
        const view = headingToward([-sun.x, -sun.y, -sun.z])
        return {
          ...base,
          view: { az: view.az + 0.7, el: thing.craft.on.km > 0 ? 0.5 : 0.3 },
        }
      }
      const view = headingToward(at)
      return { ...base, view: { az: view.az + 0.75, el: view.el + 0.3 } }
    }
    if (thing.kind === 'planet') {
      const host = planetById(thing.id)?.around?.host
      const from = host
        ? this.catalog?.planets.find((p) => p.id === host)?.at()
        : undefined
      // 낮 면을 비스듬히: 해 쪽에서 오른쪽 위로 비켜섬
      const way = normalize(from && length(at) === 0 ? sub(at, from) : at)
      const side = normalize(cross(ECLIPTIC_UP, way))
      const view = headingToward(
        add(
          add(way, scale(side, narrow ? 0.17 : -0.26)),
          scale(ECLIPTIC_UP, narrow ? -0.12 : -0.36),
        ),
      )
      return {
        nearest: 1.6 * thing.r,
        distance: thing.r * (thing.id === 'saturn' ? 9 : 5.5) * wide,
        view,
      }
    }
    if (thing.kind === 'sun' || thing.kind === 'star') {
      const radius = thing.kind === 'sun' ? SUN_RADIUS : this.visited.radius
      return {
        nearest: 1.5 * radius,
        distance: 5.5 * radius * wide,
        view: thing.kind === 'sun' ? this.tilted() : undefined,
      }
    }
    if (thing.kind === 'made') {
      const view = headingToward(sub(scale(at, 1.02), at))
      return {
        nearest: 1.6 * thing.r,
        distance: thing.r * (narrow ? 12 : 7),
        view: { az: view.az + 0.14, el: view.el - 0.05 },
      }
    }
    if (thing.kind === 'nebula') {
      const view = headingToward(at)
      const fit = Math.min(1, (this.width / this.height) * 1.15)
      return {
        nearest: MIN_DISTANCE,
        distance: ((thing.half ?? 5) * 2) / fit,
        view: { az: view.az + 0.2, el: view.el },
      }
    }
    const distance =
      thing.kind === 'model'
        ? 75000
        : thing.id === 'afterglow'
          ? 4.2e10
          : thing.id === 'cold-spot'
            ? 5e9
            : thing.kind === 'structure'
              ? 2.6 * thing.r
              : Math.max(thing.r * 6, 30)
    // 사진이 있는 은하는 사진을 찍은 쪽(태양 쪽)에서 조금 비켜서
    const seen =
      thing.kind === 'galaxy' && thing.file ? headingToward(at) : undefined
    return {
      nearest: MIN_DISTANCE,
      distance,
      view: seen && { az: seen.az + 0.25, el: seen.el + 0.1 },
    }
  }

  private fly(
    hold: Hold,
    distance: number,
    view?: { az: number; el: number },
    loose = false,
    turn = 0.5,
  ) {
    const from = this.target
    const held = this.hold
    const offset = held ? sub(from, held.at()) : ZERO
    const start = held ? () => add(held.at(), offset) : () => from
    const path = flightPath(this.distance, distance, gapOf(hold.at(), start()))
    const wrap = (a: number) => Math.atan2(Math.sin(a), Math.cos(a))
    const az = view ? wrap(view.az - this.az) : turn * (this.ticks % 2 ? -1 : 1)
    const el = view
      ? view.el - this.el
      : this.el > 0.9 || this.el < -0.5
        ? 0.3 - this.el
        : 0
    this.flight = {
      from: start,
      to: hold.at,
      path,
      t: 0,
      seconds: this.still ? 0.01 : flightSeconds(path, az),
      az: this.az,
      el: this.el,
      turn: az,
      tip: el,
    }
    this.hold = loose ? undefined : hold
    this.pivot = undefined
    this.zoomTo = undefined
    this.zoomSpeed = 0
  }

  private stopFlight() {
    if (!this.flight) return
    this.flight = undefined
    this.zoomSpeed = 0
    if (this.hold) this.hold.offset = sub(this.target, this.hold.at())
  }

  /** 다가간 비율만큼 바라보는 곳도 가리킨 자리로 당김 */
  private follow(before: number) {
    if (this.distance >= before) return
    const k = this.distance / before
    if (this.hold) {
      this.hold.offset = scale(
        this.hold.offset,
        length(this.hold.offset) > 0.3 * this.distance ? k * k : k ** 1.15,
      )
    } else if (this.pivot)
      this.target = add(this.pivot, scale(sub(this.target, this.pivot), k))
  }

  private advance(seconds: number) {
    const step = Math.min(seconds, 0.1)
    if (this.film) {
      const pose = this.film()
      this.target = pose.target
      this.distance = pose.distance
      const up = pose.up ?? GALAXY_UP
      this.look(pose.target, pose.way, up, pose.aside)
      return
    }
    const flight = this.flight
    if (flight) {
      flight.t = Math.min(1, flight.t + step / flight.seconds)
      const at = flight.path.at(flight.path.length * cruise(flight.t))
      const [near, other] = at.fromStart
        ? [flight.from(), flight.to()]
        : [flight.to(), flight.from()]
      this.target = add(near, scale(sub(other, near), at.share))
      this.distance = at.distance
      const ease = smoothstep(0, 1, flight.t)
      this.az = flight.az + flight.turn * ease
      this.el = clamp(flight.el + flight.tip * ease, -1.5, 1.5)
      if (flight.t >= 1) this.flight = undefined
    } else if (this.zoomTo !== undefined) {
      // 임계 감쇠: 지나치지 않고 부드럽게 멈춤
      const before = this.distance
      const gap = Math.log(before) - this.zoomTo
      const push = this.zoomSpeed + 8 * gap
      const decay = Math.exp(-8 * step)
      const left = (gap + push * step) * decay
      this.zoomSpeed = (push - 8 * (gap + push * step)) * decay
      this.distance = Math.exp(this.zoomTo + left)
      if (Math.abs(left) < 5e-4 && Math.abs(this.zoomSpeed) < 0.005)
        this.zoomTo = undefined
      this.follow(before)
    } else if (
      this.distance > 3000 &&
      performance.now() - this.touched > 5000 &&
      !this.still
    ) {
      // 가만히 두면 은하와 그 너머를 천천히 돎
      this.az += 0.022 * seconds
    }
    if (this.hold && !flight)
      this.target = add(this.hold.at(), this.hold.offset)
    this.frame.slerp(this.frameGoal, this.still ? 1 : 1 - Math.exp(-3 * step))
    const turnFrame = (v: Vec3): Vec3 => {
      const out = new Vector3(...v).applyQuaternion(this.frame)
      return [out.x, out.y, out.z]
    }
    this.look(
      this.target,
      turnFrame(headingVector({ az: this.az, el: this.el })),
      turnFrame(GALAXY_UP),
    )
    const ease = this.still ? 1 : 1 - Math.exp(-4 * step)
    const narrow = this.width < 768
    this.shift[0] +=
      ((this.panelOpen && !narrow ? 208 : 0) - this.shift[0]) * ease
    this.shift[1] +=
      ((this.panelOpen && narrow ? 0.1 * this.height : 0) - this.shift[1]) *
      ease
  }

  private look(target: Vec3, way: Vec3, up: Vec3, aside = !this.film) {
    this.position = add(target, scale(way, this.distance))
    this.camera.position.set(0, 0, 0)
    this.camera.up.set(...up)
    this.camera.lookAt(-way[0], -way[1], -way[2])
    this.camera.near = clamp(0.001 * this.distance, 1e-14, 1e-9)
    this.camera.setViewOffset(
      this.width,
      this.height,
      aside ? this.shift[0] : 0,
      aside ? this.shift[1] : 0,
      this.width,
      this.height,
    )
    this.camera.updateMatrixWorld()
  }

  // ── 매 프레임 ──

  private readonly tick = (now: number) => {
    if (this.disposed) return
    this.raf = requestAnimationFrame(this.tick)
    const seconds = this.last ? (now - this.last) / 1000 : 0
    this.last = now
    this.ticks++
    this.advance(seconds)
    this.update(now / 1000)
    this.render()
    this.moveTags()
    if (this.ticks % 8 === 0 && this.catalog) {
      this.chooseTags()
      this.callbacks.onInfo({
        distance: this.distance,
        fromSun: length(this.position),
        position: positionOf(length(this.position)),
        stars: this.stars.count,
        tiles: this.stars.tiles,
        credits: this.pictures.credits,
      })
    }
  }

  private get scaleNow() {
    return this.height / (2 * Math.tan((this.camera.fov * Math.PI) / 360))
  }

  private update(time: number) {
    const frame: Frame = {
      camera: this.position,
      fromSun: length(this.position),
      scale: this.scaleNow,
      pixel: this.renderer.getPixelRatio(),
      time: this.still ? 0 : time,
      limit: this.limit,
    }
    const jd = this.now
    // 찾아간 별에서 충분히 멀어지면 원반을 거둠
    if (
      this.visited.at &&
      this.selected?.kind !== 'star' &&
      gapOf(this.visited.at, this.position) > 0.5
    )
      this.visited.clear()
    this.stars.hide(this.visited.at, this.position)
    this.stars.update(frame)
    this.deep.update(frame)
    this.pictures.update(frame, this.camera)
    this.sun.update(frame, this.camera)
    this.visited.update(frame, this.camera)
    this.solar.update(frame, jd, this.camera)
    this.made?.update(frame)
    this.zodiac.update(frame)
    this.storm?.update(frame)
  }

  private render() {
    this.renderer.toneMapping = NoToneMapping
    this.renderer.clear()
    this.renderer.render(this.scene, this.camera)
    const thing = this.selected
    if (!thing?.craft || this.film) return
    const size = this.craftSize(thing)
    const at = thing.at()
    const gap = scale(sub(at, this.position), 1 / size)
    const range = length(gap)
    if (range > 400) return
    const on = thing.craft.on
    const planet =
      on && this.catalog?.planets.find((other) => other.id === on.body)
    const up =
      on && planet && on.km === 0 ? normalize(sub(at, planet.at())) : undefined
    this.craftModel.pose(
      thing.craft.shape,
      gap,
      normalize(scale(at, -1)),
      up,
      this.still ? 0 : this.last / 1000,
    )
    const { near, far } = this.camera
    this.camera.near = Math.max(0.05, range - 3)
    this.camera.far = range + 3
    this.camera.updateProjectionMatrix()
    this.renderer.toneMapping = ACESFilmicToneMapping
    this.renderer.clearDepth()
    this.renderer.render(this.craftModel.scene, this.camera)
    this.camera.near = near
    this.camera.far = far
    this.camera.updateProjectionMatrix()
  }

  private fit() {
    this.width = Math.max(1, this.root.clientWidth)
    this.height = Math.max(1, this.root.clientHeight)
    this.camera.aspect = this.width / this.height
    this.camera.updateProjectionMatrix()
    this.renderer.setPixelRatio(Math.min(2, window.devicePixelRatio || 1))
    this.renderer.setSize(this.width, this.height, false)
  }

  /** 카메라에서 본 자리 → 화면 픽셀. 뒤쪽이면 null */
  private readonly project = (
    x: number,
    y: number,
    z: number,
  ): [number, number] | null => {
    const v = this.scratch
      .set(x, y, z)
      .applyMatrix4(this.camera.matrixWorldInverse)
    if (v.z >= 0) return null
    v.applyMatrix4(this.camera.projectionMatrix)
    return [(v.x / 2 + 0.5) * this.width, (0.5 - v.y / 2) * this.height]
  }
  private readonly scratch = new Vector3()

  private onScreen(at: Vec3) {
    return this.project(
      at[0] - this.position[0],
      at[1] - this.position[1],
      at[2] - this.position[2],
    )
  }

  // ── 이름표 ──

  /** 이름표 후보 하나의 점수. 보이지 않을 것이면 undefined */
  private judge(
    thing: Thing,
    range: number,
    px: number,
  ): { score: number; spare: boolean } | undefined {
    const fromSun = length(this.position)
    const limit = Math.min(this.limit, 7.5)
    const galactic = fromSun > 6e5
    const beyond = fromSun > 1.36e10
    if (thing.kind === 'star' || thing.kind === 'sun') {
      const seen = apparentMagnitude(thing.M ?? 5, range)
      const dull =
        /^(HD|HIP|HR|GJ|Gl|Kepler|K2|KOI|KIC|TOI|TIC|WASP|HATS?-|OGLE|MOA|KMT|2MASS|\d)/.test(
          thing.name.en,
        )
      if (seen > limit + (dull ? 0.2 : 0.5)) return
      return {
        score:
          limit + 2 - seen + (thing.kind === 'sun' ? 6 : 0) - (dull ? 2 : 0),
        spare: dull && seen > limit - 3,
      }
    }
    if (thing.kind === 'far') {
      const edge = thing.type === 'afterglow'
      if (fromSun < 8e8) return
      if (
        thing.id === 'afterglow'
          ? !beyond
          : thing.id === 'cold-spot'
            ? fromSun < 4e9
            : beyond
      )
        return
      if (
        thing.id === 'cold-spot' &&
        beyond &&
        dot(sub(thing.at(), this.position), thing.at()) > 0
      )
        return
      return {
        score: 6 + 2 * Math.log10(px + 1) + (edge ? 4 : 0),
        spare: fromSun < 1.5e9 && px < 1,
      }
    }
    if (thing.kind === 'model')
      return range < 25000
        ? undefined
        : { score: 9 + Math.log10(px + 1), spare: false }
    if (beyond) return
    if (thing.kind === 'made')
      return range > 30 ? undefined : { score: 12, spare: false }
    if (thing.kind === 'nebula') {
      if (px < 0.25) return
      return { score: 2.5 + 3 * Math.log10(px + 1), spare: px < 0.8 }
    }
    if (thing.kind === 'structure') {
      if (
        (!galactic && thing.type !== 'group') ||
        px < 4 ||
        px > 0.7 * this.height
      )
        return
      const crowd = thing.type === 'cluster' || thing.type === 'group'
      return {
        score:
          8.5 +
          Math.log10(px) -
          (thing.type === 'void' ? 0.6 : 0) +
          (thing.type === 'cluster' ? 0.4 : 0),
        spare: px < (crowd ? 9 : 26),
      }
    }
    const seen = apparentMagnitude(
      thing.M ?? (thing.kind === 'cluster' ? -7 : -19),
      range,
    )
    if (galactic && !thing.famous) {
      if (thing.kind === 'cluster') return
      const reach = 8.4
      if (seen > reach + 5 && px < 6) return
      return {
        score: 2 + (reach - seen) * 0.4 + 2.2 * Math.log10(px + 1),
        spare: px < 6,
      }
    }
    // 은하수 안에서는 구상성단을 먼저, 이름뿐인 먼 은하는 보이지 않게
    if (thing.kind === 'galaxy' && !thing.famous && thing.type !== 'dwarf')
      return
    if (seen > limit + 14 && px < 2) return
    return {
      score:
        (thing.famous ? 4 : 0) +
        2 * Math.log10(px + 1) +
        (limit + 4 - seen) * 0.3,
      spare:
        !thing.famous &&
        px < 9 &&
        (thing.kind === 'galaxy' || seen > limit + 6),
    }
  }

  private chooseTags() {
    const catalog = this.catalog
    if (!catalog) return
    const now = performance.now()
    const { width, height } = this
    const narrow = width < 768
    const scaleNow = this.scaleNow
    const fromSun = length(this.position)
    const language = locale()
    const things = new Map<string, Thing>()
    const candidates: Candidate[] = []
    const discs: Disc[] = []
    const consider = (
      thing: Thing,
      given?: { score: number; spare: boolean; px: number },
    ) => {
      const chosenNow = thing.key === this.selected?.key
      // 고른 행성은 원반과 아래쪽 이름표가 함께 있어야 하므로 여기서 다룸
      if (chosenNow && thing.kind !== 'planet') return
      const at = thing.at()
      const gap = sub(at, this.position)
      const range = length(gap)
      const px = given?.px ?? (thing.r / range) * scaleNow
      const verdict = given ?? this.judge(thing, range, px)
      if (!verdict) return
      const screen = this.project(...gap)
      if (
        !screen ||
        screen[0] < -0.02 * width ||
        screen[0] > 1.02 * width ||
        screen[1] < 0 ||
        screen[1] > height
      )
        return
      if (
        this.film &&
        this.film().calm &&
        gapOf(at, this.target) > 0.05 * this.distance
      )
        return
      const disc =
        thing.kind === 'sun'
          ? this.sun.px
          : thing.kind === 'planet'
            ? px
            : thing.kind === 'made'
              ? (this.made?.px ?? 0)
              : 0
      if (disc > 0.6 * height) return
      if (disc > 8) discs.push({ x: screen[0], y: screen[1], r: disc })
      const edge = thing.id === 'afterglow'
      // 큰 행성은 이름표를 아래에, 작은 것은 오른쪽에
      const below = disc > 42
      things.set(thing.key, thing)
      candidates.push({
        key: thing.key,
        x: screen[0],
        y: screen[1],
        dx: below ? 0 : disc,
        dy: edge ? 0.55 * px : below ? disc + 20 : 0,
        letters: lettersOf(thing.name[language]),
        // 방금까지 보이던 이름표는 조금 더 오래 두어 깜빡이지 않게
        score:
          (verdict.spare ? Math.min(verdict.score, 12) - 30 : verdict.score) +
          (this.shown.has(thing.key) ? 2.5 : 0),
        centered: thing.kind === 'structure' || below,
        spare: verdict.spare,
        small:
          fromSun > 6e5 ||
          thing.kind === 'structure' ||
          thing.kind === 'planet',
      })
    }
    for (const thing of catalog.things) consider(thing)
    if (fromSun < 4e4) {
      for (const star of this.stars.named) consider(star)
      for (const star of this.stars.hosts) consider(star)
    }
    for (const view of this.solar.views) {
      const planet = catalog.planets.find((p) => p.id === view.id)
      // 위성은 모행성 곁에서만
      if (planet && view.shown > 0.5)
        consider(planet, {
          score:
            11 +
            Math.min(4, view.px / 10) -
            (planetById(view.id)?.around ? 3 : 0),
          spare: false,
          px: view.px,
        })
    }
    if (this.showCraft || this.selected?.kind === 'craft') {
      for (const craft of catalog.craft) {
        const range = gapOf(craft.at(), this.position)
        const near = craft.craft?.on
          ? range < 40 * this.craftSize(craft)
          : fromSun < 2e-3
        if (near) consider(craft, { score: 10, spare: false, px: 0 })
      }
    }
    const blocked: Box[] = narrow
      ? [
          [0, 0, width, 130],
          [0, height - 150, width, height],
        ]
      : [
          [0, 0, 440, 245],
          [width - 260, 0, width, 190],
          [width / 2 - 440, height - 120, width / 2 + 440, height],
        ]
    if (this.panelOpen)
      blocked.push(
        narrow
          ? [0, height - Math.max(210, 0.27 * height), width, height]
          : [width - 430, 140, width, height],
      )
    if (this.film)
      blocked.splice(
        0,
        blocked.length,
        narrow
          ? [0, 0.72 * height, width, height]
          : [0, height - 380, 560, height],
      )
    const chosen = this.selected
    const placedSelf =
      chosen && !['planet', 'craft'].includes(chosen.kind)
        ? this.selfTag(chosen, language, discs, scaleNow)
        : undefined
    if (placedSelf) blocked.push(labelBox(placedSelf, 13, width))
    if (chosen?.kind === 'craft') {
      const screen = this.onScreen(chosen.at())
      const px =
        (this.craftSize(chosen) / gapOf(chosen.at(), this.position)) * scaleNow
      if (screen && px > 8) discs.push({ x: screen[0], y: screen[1], r: px })
    }
    const close = this.distance < 0.01
    const most = this.film
      ? this.distance < 1e-7
        ? 0
        : this.film().calm
          ? 1
          : narrow
            ? 4
            : 8
      : Math.round((narrow ? 13 : 24) * (close ? 0.6 : 1))
    const mostSpare = this.film
      ? 0
      : Math.round((narrow ? 10 : 18) * (close ? 0.75 : 1))
    const placed = placeLabels(
      candidates.filter((c) => now - (this.rested.get(c.key) ?? -1e9) > 1600),
      { width, height, blocked, discs, most, mostSpare },
    )

    const keep = new Set(placed.map((p) => p.key))
    for (const key of this.shown)
      if (!keep.has(key)) {
        this.shown.delete(key)
        this.rested.set(key, now)
      }
    for (const label of placed) {
      const thing = things.get(label.key)
      if (!thing) continue
      const tag = this.tag(thing)
      Object.assign(tag, {
        dx: label.dx,
        dy: label.dy,
        centered: label.centered,
        size: label.size,
        until: Infinity,
      })
      tag.element.style.opacity = label.alpha.toFixed(2)
      tag.element.style.fontSize = `${label.size}px`
      this.shown.add(label.key)
    }
    for (const [key, tag] of this.tags) {
      if (this.shown.has(key) || key === 'self') continue
      if (tag.until === Infinity) {
        // 사라질 때는 0.3초 동안 옅어진 뒤 지움
        tag.until = now + 320
        tag.element.style.opacity = '0'
        tag.element.style.pointerEvents = 'none'
      } else if (tag.until < now) {
        tag.element.remove()
        this.tags.delete(key)
      }
    }
    this.drawSelf(placedSelf)
    this.drawSigns()
  }

  /** 고른 천체의 이름표: 늘 보이고 푸른 바탕 */
  private selfTag(
    thing: Thing,
    language: 'ko' | 'en',
    discs: Disc[],
    scaleNow: number,
  ): Candidate | undefined {
    const at = thing.at()
    const screen = this.onScreen(at)
    if (!screen) return
    const range = gapOf(at, this.position)
    const disc =
      thing.kind === 'sun'
        ? this.sun.px
        : thing.kind === 'star'
          ? this.visited.px
          : thing.kind === 'made'
            ? (this.made?.px ?? 0)
            : 0
    if (disc > 8) discs.push({ x: screen[0], y: screen[1], r: disc })
    let dy = 0
    if (thing.kind === 'nebula') {
      // 커다란 성운은 그림 위가 아니라 아래에
      const wide = ((thing.half ?? 1) / range) * scaleNow * 0.72
      if (wide > 60) {
        dy =
          Math.min(
            screen[1] + wide + 14,
            // 넓은 화면에서는 아래 도구 단추 바로 위까지
            this.width < 768 ? this.height * 0.66 : this.height - 134,
          ) - screen[1]
        discs.push({ x: screen[0], y: screen[1], r: wide })
      }
    }
    if (thing.id === 'afterglow') dy = 0.55 * (thing.r / range) * scaleNow
    return {
      key: 'self',
      x: screen[0],
      y: screen[1],
      dx: disc,
      dy,
      letters: lettersOf(thing.name[language]),
      score: 99,
      centered: thing.kind === 'nebula',
      spare: false,
      small: false,
    }
  }

  private drawSelf(self: Candidate | undefined) {
    const old = this.tags.get('self')
    if (!self || !this.selected) {
      old?.element.remove()
      this.tags.delete('self')
      return
    }
    const tag = old ?? this.makeTag('self')
    Object.assign(tag, {
      thing: this.selected,
      dx: self.dx,
      dy: self.dy,
      centered: self.centered,
    })
    tag.element.textContent = this.selected.name[locale()]
    tag.element.dataset.on = 'true'
    tag.element.tabIndex = -1
    // 거대 구조는 실제 크기의 고리를 함께
    const ring =
      this.selected.kind === 'structure'
        ? (this.selected.r / gapOf(this.selected.at(), this.position)) *
          this.scaleNow
        : 0
    tag.element.style.setProperty(
      '--ring',
      ring > 14 && ring < 4000 ? `${(ring * 2).toFixed(0)}px` : '0px',
    )
    tag.element.style.setProperty('--ring-color', labelColor(this.selected))
    tag.element.dataset.ring =
      this.selected.type === 'void' ? 'dashed' : 'solid'
  }

  private makeTag(key: string): Tag {
    const element = document.createElement('button')
    element.type = 'button'
    element.dataset.label = ''
    const tag: Tag = {
      element,
      dx: 0,
      dy: 0,
      centered: false,
      size: 11,
      until: Infinity,
    }
    element.addEventListener(
      'click',
      () => tag.thing && this.callbacks.onPick(tag.thing),
    )
    this.layer.append(element)
    this.tags.set(key, tag)
    return tag
  }

  private tag(thing: Thing): Tag {
    const tag = this.tags.get(thing.key) ?? this.makeTag(thing.key)
    tag.thing = thing
    const name = thing.name[locale()]
    if (tag.element.textContent !== name) tag.element.textContent = name
    tag.element.style.color = labelColor(thing)
    tag.element.style.pointerEvents = ''
    tag.element.style.fontStyle = thing.type === 'void' ? 'italic' : ''
    return tag
  }

  private drawSigns() {
    const catalog = this.catalog
    if (!catalog) return
    const show = this.zodiac.on && length(this.position) < 20000 && !this.film
    if (show && this.signs.length === 0) {
      catalog.zodiac.forEach((_, i) => {
        const button = document.createElement('button')
        button.type = 'button'
        button.dataset.sign = ''
        button.addEventListener('click', () => this.callbacks.onSign(i))
        this.layer.append(button)
        this.signs.push(button)
      })
    }
    this.signs.forEach((button, i) => {
      button.hidden = !show
      button.dataset.on = String(i === this.zodiac.selected)
    })
  }

  /** 별자리 단추의 글은 화면 쪽 문구라 밖에서 채움 */
  labelSigns(names: { symbol: string; name: string }[]) {
    this.signs.forEach((button, i) => {
      const { symbol, name } = names[i]
      if (button.textContent === symbol + name) return
      const mark = document.createElement('span')
      mark.textContent = symbol
      mark.ariaHidden = 'true'
      const text = document.createElement('b')
      text.textContent = name
      button.replaceChildren(mark, text)
    })
  }

  private moveTags() {
    for (const { element, thing, dx, dy, centered } of this.tags.values()) {
      const screen = thing && this.onScreen(thing.at())
      element.style.visibility = screen ? '' : 'hidden'
      if (!screen) continue
      const half = element.offsetWidth / 2 + 6
      const x = centered
        ? element.dataset.on
          ? screen[0]
          : clamp(screen[0], half, this.width - half)
        : screen[0] + dx + 7
      element.style.transform = `translate3d(${x.toFixed(1)}px, ${(screen[1] + dy).toFixed(1)}px, 0) translate(${centered ? '-50%' : '0'}, -50%)`
      element.style.setProperty(
        '--back',
        `${(centered ? 0 : -(dx + 7)).toFixed(1)}px`,
      )
    }
    this.signs.forEach((button, i) => {
      if (button.hidden) return
      const screen = this.onScreen(this.zodiac.anchors[i])
      button.style.visibility = screen ? '' : 'hidden'
      if (screen)
        button.style.transform = `translate3d(${screen[0].toFixed(1)}px, ${screen[1].toFixed(1)}px, 0) translate(-50%, -50%)`
    })
  }

  // ── 손·마우스·휠 ──

  private listen() {
    const pointers = new Map<number, { x: number; y: number }>()
    let press: { x: number; y: number; t: number } | undefined
    let aimed = 0
    const on = <K extends keyof HTMLElementEventMap>(
      name: K,
      run: (event: HTMLElementEventMap[K]) => void,
      options?: AddEventListenerOptions,
    ) => {
      this.root.addEventListener(name, run, options)
      this.off.push(() => this.root.removeEventListener(name, run, options))
    }
    /** 단추·창 위에서 시작한 동작은 장면이 받지 않음 */
    const onPanel = (event: Event) =>
      event.target instanceof Element &&
      event.target.closest('[data-ui], [data-label], [data-sign]') !== null
    const aim = (x: number, y: number, closer: boolean) => {
      if (!closer || (this.hold && this.distance > this.hold.free)) {
        this.pivot = undefined
        return
      }
      const now = performance.now()
      if (this.pivot && now - aimed < 250) return
      aimed = now
      this.pivot = this.aimAt(x, y)
    }
    on('pointerdown', (event) => {
      if (this.film || onPanel(event)) return
      this.root.setPointerCapture(event.pointerId)
      this.touched = performance.now()
      pointers.set(event.pointerId, { x: event.clientX, y: event.clientY })
      press =
        pointers.size === 1
          ? { x: event.clientX, y: event.clientY, t: performance.now() }
          : undefined
    })
    on('pointermove', (event) => {
      const before = pointers.get(event.pointerId)
      if (!before) return
      const spread = () => {
        const [a, b] = [...pointers.values()]
        return b
          ? {
              gap: Math.hypot(a.x - b.x, a.y - b.y),
              x: (a.x + b.x) / 2,
              y: (a.y + b.y) / 2,
            }
          : undefined
      }
      const was = spread()
      pointers.set(event.pointerId, { x: event.clientX, y: event.clientY })
      const is = spread()
      if (was && is) {
        if (!was.gap || !is.gap) return
        aim(is.x, is.y, is.gap > was.gap)
        this.stopFlight()
        this.zoomTo = undefined
        this.touched = performance.now()
        const old = this.distance
        this.distance = clamp(
          old * (was.gap / is.gap) ** 1.6,
          this.hold?.nearest ?? MIN_DISTANCE,
          MAX_DISTANCE,
        )
        this.follow(old)
      } else
        this.turn(
          -0.005 * (event.clientX - before.x),
          0.005 * (event.clientY - before.y),
        )
    })
    const end = (event: PointerEvent) => {
      const tapped =
        press &&
        pointers.has(event.pointerId) &&
        Math.hypot(event.clientX - press.x, event.clientY - press.y) < 5 &&
        performance.now() - press.t < 400
      pointers.delete(event.pointerId)
      press = undefined
      if (tapped && event.type === 'pointerup')
        this.pickAt(event.clientX, event.clientY)
    }
    on('pointerup', end)
    on('pointercancel', end)
    on(
      'wheel',
      (event) => {
        if (
          this.film ||
          (onPanel(event) &&
            !(
              event.target instanceof Element &&
              event.target.closest('[data-label], [data-sign]')
            ))
        )
          return
        event.preventDefault()
        const delta =
          event.deltaMode === 1
            ? 33 * event.deltaY
            : event.deltaMode === 2
              ? 400 * event.deltaY
              : event.deltaY
        if (!delta || (this.flight && delta < 0)) return
        aim(event.clientX, event.clientY, delta < 0)
        this.zoom(clamp(0.0032 * delta, -1.5, 1.5))
      },
      { passive: false },
    )
  }

  /** 가리킨 곳의 별·은하를, 없으면 지금 거리의 허공을 돌려줌 */
  private aimAt(clientX: number, clientY: number): Vec3 {
    const box = this.root.getBoundingClientRect()
    const x = clientX - box.left
    const y = clientY - box.top
    const near = this.nearestThing(x, y, 40)
    this.hold = undefined
    if (near && near.kind !== 'far') return near.at()
    const ray = new Vector3(
      (x / this.width) * 2 - 1,
      1 - (y / this.height) * 2,
      0.5,
    )
      .unproject(this.camera)
      .normalize()
    return add(this.position, scale([ray.x, ray.y, ray.z], this.distance))
  }

  /** 화면 점에서 가장 가까운 이름 있는 것 */
  private nearestThing(x: number, y: number, reach: number): Thing | undefined {
    const catalog = this.catalog
    if (!catalog) return
    const solar = length(this.position) < 0.02
    let best: Thing | undefined
    let least = Infinity
    for (const thing of [
      ...(solar
        ? [...catalog.planets, ...(this.showCraft ? catalog.craft : [])]
        : []),
      ...catalog.things,
    ]) {
      const at = thing.at()
      const range = gapOf(at, this.position)
      const px = (thing.r / range) * this.scaleNow
      if (thing.kind === 'structure') continue
      const view =
        solar && thing.kind === 'planet'
          ? this.solar.views.find((v) => v.id === thing.id)
          : undefined
      if (view && view.shown < 0.5) continue
      if (!view && thing.kind !== 'craft' && !this.judge(thing, range, px))
        continue
      const screen = this.onScreen(at)
      if (!screen) continue
      const gap = Math.hypot(screen[0] - x, screen[1] - y)
      const size = ['planet', 'sun', 'made', 'galaxy', 'nebula'].includes(
        thing.kind,
      )
        ? Math.min(px, 300)
        : 0
      if (gap > Math.max(reach, size) || gap - size >= least) continue
      least = gap - size
      best = thing
    }
    return best
  }

  private pickAt(clientX: number, clientY: number) {
    if (this.film || !this.catalog) return
    const box = this.root.getBoundingClientRect()
    const x = clientX - box.left
    const y = clientY - box.top
    const known = this.nearestThing(x, y, 13)
    if (known) return this.callbacks.onPick(known)
    if (length(this.position) < 3e5) {
      const star = this.stars.pick(
        this.project,
        [x, y],
        this.position,
        this.limit,
      )
      if (star) return this.callbacks.onPick(star)
    }
    const galaxy = this.deep.pick(this.project, [x, y], this.position)
    if (galaxy) return this.callbacks.onPick(galaxy)
    // 빈 곳을 누르면 그 자리를 품은 가장 작은 거대 구조
    const around = this.catalog.structures
      .map((thing) => ({
        thing,
        r: (thing.r / gapOf(thing.at(), this.position)) * this.scaleNow,
        at: this.onScreen(thing.at()),
      }))
      .filter(
        ({ r, at }) =>
          at &&
          r > 12 &&
          r < 0.8 * this.height &&
          Math.hypot(at[0] - x, at[1] - y) < r,
      )
      .sort((a, b) => a.r - b.r)[0]
    if (around) this.callbacks.onPick(around.thing)
  }

  /** 은하 가운데 쪽 방향 (여행 영상이 씀) */
  static readonly toCenter = GALAXY_X
}
