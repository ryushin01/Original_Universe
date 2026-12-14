/**
 * 뷰포트: 끌어서 돌리고 확대하는 3D 우주 장면과 그 위의 이름표·조작 버튼입니다.
 *
 * 이 컴포넌트는 3D를 직접 그리지 않습니다. 캔버스를 만들어 렌더링 워커(별도 스레드)에 넘기고,
 * ① 화면 상태를 워커로 보내고 ② 포인터·휠 입력을 넘기고 ③ 워커가 계산한 이름표 위치로 DOM 글자를 옮깁니다.
 * 3D가 무거워도 메인 스레드(버튼·글자)가 멈추지 않게 하려는 구조입니다.
 */
import {
  For,
  Show,
  createEffect,
  createSignal,
  createUniqueId,
  onCleanup,
  onMount,
} from 'solid-js'
import { Button, ToggleButton } from '@/shared/ui'
import {
  REDUCED_MOTION_QUERY,
  cn,
  createMediaQuery,
  whenIdle,
} from '@/shared/lib'
import { prefersSmallTextures } from '@/shared/config'
import {
  cosmicAge,
  focus,
  intro,
  options,
  scale,
  selection,
  viewActions,
} from '../../model/view'
import { beingObject, objectsOf, warObject } from '../../model/objects'
import { currentWorld, world } from '../../model/world/store'
import { visibleBeings } from '../../model/world/mythic'
import { setCollisionInfo } from '../../model/local/collisionInfo'
import { forwardable } from '../scene/protocol'
import type { Viewport as ViewportSize } from '../scene/protocol'
import { otherLocale, pick, pickOther, t } from '../i18n'
import type { MessageKey } from '../i18n'
import {
  canUseWorker,
  createMainClient,
  createWorkerClient,
} from './renderClient'
import type { RenderCallbacks, RenderClient } from './renderClient'
import { placeLabels } from './labels'
import { sceneLoadActions } from './sceneLoad'
import styles from './Viewport.module.css'

// 키보드·버튼으로 한 번에 돌리는 각 (15도)
const STEP = Math.PI / 12
/** 소개 화면의 글이 왼쪽을 차지하는 넓은 화면 */
const WIDE_QUERY = '(min-width: 960px)'
/** 넓은 화면의 소개 화면에서 대상을 오른쪽으로 옮겨 보이는 비율 (화면 너비 기준) */
const INTRO_SHIFT = 0.18
/** 이만큼 덜 움직이고 손을 떼면 끌기가 아니라 고르기 (CSS 픽셀) */
const CLICK_SLOP = 6
/** 워커가 이 시간 안에 WebGL도 열지 못하면 메인 스레드로 바꿈 (OffscreenCanvas가 불안정한 브라우저) */
const WORKER_READY_TIMEOUT_MS = 20_000
/**
 * 워커가 WebGL을 열었다고 알린 뒤 첫 장면까지 기다리는 시간. 느린 기기·바쁜 기계에서는
 * 셰이더 컴파일이 오래 걸리는데, 그 사이 메인 스레드로 바꾸면 엔진을 다시 받아 처음부터 만들어 더 느려짐
 */
const WORKER_PROGRESS_TIMEOUT_MS = 60_000

// 카메라 조작의 종류
type CameraAction = 'left' | 'right' | 'up' | 'down' | 'in' | 'out'

// 조작마다 엔진에 시킬 일. 0.8배는 가까이, 1.25배는 멀리
const ACTIONS: Record<CameraAction, (client: RenderClient) => void> = {
  left: (c) => c.rotate(-STEP, 0),
  right: (c) => c.rotate(STEP, 0),
  up: (c) => c.rotate(0, -STEP),
  down: (c) => c.rotate(0, STEP),
  in: (c) => c.zoom(0.8),
  out: (c) => c.zoom(1.25),
}

// 키 → 조작. '='은 Shift 없이 누른 + 키입니다
const KEYS: Record<string, CameraAction> = {
  ArrowLeft: 'left',
  ArrowRight: 'right',
  ArrowUp: 'up',
  ArrowDown: 'down',
  '+': 'in',
  '=': 'in',
  '-': 'out',
}

// 화면의 조작 버튼 (이름은 문구 키, 보이는 글자는 기호)
const BUTTONS: Array<{
  action: CameraAction
  label: MessageKey
  symbol: string
}> = [
  { action: 'left', label: 'viewport.left', symbol: '←' },
  { action: 'right', label: 'viewport.right', symbol: '→' },
  { action: 'up', label: 'viewport.up', symbol: '↑' },
  { action: 'down', label: 'viewport.down', symbol: '↓' },
  { action: 'in', label: 'viewport.in', symbol: '+' },
  { action: 'out', label: 'viewport.out', symbol: '−' },
]

/**
 * 첫 화면을 그리고 글꼴을 받은 뒤의 유휴 시간을 기다립니다 (메인 스레드에서 그릴 때).
 * requestAnimationFrame을 두 번 거치면 "화면이 실제로 한 번 그려진 뒤"가 됩니다
 */
const afterPaint = () =>
  new Promise<void>((resolve) => {
    const idle = () => whenIdle(resolve, 1500, 200)
    void document.fonts.ready.then(() =>
      requestAnimationFrame(() => requestAnimationFrame(idle)),
    )
  })

/** 끌어서 돌리고 확대하는 3D 우주 장면 */
export function Viewport(props: { hintId: string; controls: boolean }) {
  // 캔버스를 넣을 요소 (ref가 채움)
  let container!: HTMLDivElement
  // 3D 엔진과의 창구 (아직 없으면 null)
  let client: RenderClient | null = null
  // 3D를 불러온 상태
  const [status, setStatus] = createSignal<'loading' | 'ready' | 'error'>(
    'loading',
  )
  // '동작 줄이기' 설정과 넓은 화면 여부 (바뀌면 따라 바뀌는 신호)
  const reduced = createMediaQuery(REDUCED_MOTION_QUERY)
  const wide = createMediaQuery(WIDE_QUERY)
  // 좁은 화면에서 '보기' 설정을 펼쳤는지
  const [moreOpen, setMoreOpen] = createSignal(false)
  // 소개 화면이고 넓은 화면이면 대상을 오른쪽으로 옮겨 보임 (글이 왼쪽을 차지하므로)
  const frameShift = () => (intro() && wide() ? INTRO_SHIFT : 0)
  // 상태가 바뀔 때마다 소개 화면의 불러오기 표시가 읽도록 알림
  createEffect(() => sceneLoadActions.update({ status: status() }))
  // '보기' 버튼과 설정 영역을 잇는 id (aria-controls)
  const optionsId = createUniqueId()
  // 이름표 요소 (대상 id → 요소)
  const labels = new Map<string, HTMLElement>()
  /** 이름표 목록이 바뀔 때마다 새로 만드는 id 배열 (매 프레임 다시 만들지 않으려고 기억해 둠) */
  let labelIds: string[] = []
  // 이름표가 생기면 등록하고 사라지면 뺀 뒤 id 배열을 새로 만듭니다
  const trackLabel = (id: string, el: HTMLElement | null) => {
    if (el) labels.set(id, el)
    else labels.delete(id)
    labelIds = [...labels.keys()]
  }

  onMount(() => {
    // 이 컴포넌트가 문서·창에 붙인 리스너는 화면을 떠날 때 신호 하나로 모두 뗍니다
    const controller = new AbortController()
    const { signal } = controller
    onCleanup(() => controller.abort())

    // 화면을 떠났는지 (비동기 작업이 끝났을 때 확인)
    let disposed = false
    let frame = 0
    /** 마지막으로 엔진에 넘긴 화면 상태 (바뀌었는지 비교) */
    let lastSent: unknown[] = []
    // 작은 텍스처를 쓸지는 처음 한 번만 정함
    const smallTextures = prefersSmallTextures()
    // 캔버스 크기와 화면에서의 위치를 잼
    const measure = (): ViewportSize => {
      const rect = container.getBoundingClientRect()
      return {
        width: container.clientWidth,
        height: container.clientHeight,
        // 고해상도 화면의 배율. 너무 높으면 그릴 픽셀이 몇 배로 늘어 느려지므로 1.75까지만
        pixelRatio: Math.min(window.devicePixelRatio, 1.75),
        rect: {
          left: rect.left,
          top: rect.top,
          width: rect.width,
          height: rect.height,
        },
      }
    }

    // 누르고 있는 포인터(손가락·마우스)와 누른 자리
    const pointers = new Map<number, [number, number]>()
    /** 두 손가락 이상으로 확대·회전한 제스처 (손을 모두 뗄 때까지 고르지 않음) */
    let multiPointer = false
    // 캔버스 만들기: 워커로 넘기면 메인 스레드에서는 다시 쓸 수 없으므로 바꿀 때 새로 만듭니다
    const createCanvas = () => {
      const canvas = document.createElement('canvas')
      // 캔버스 그림은 화면 낭독기에 보이지 않게 (대신 버튼·목록·정보 카드로 같은 일을 할 수 있음)
      canvas.setAttribute('aria-hidden', 'true')
      canvas.className = styles.surface
      // 워커에서 돌 때만 입력을 넘김 (메인 스레드면 OrbitControls가 직접 들음)
      const forward = (event: PointerEvent | WheelEvent) => {
        if (client?.mode === 'worker') client.forward(forwardable(event))
      }
      canvas.addEventListener('pointerdown', (event) => {
        pointers.set(event.pointerId, [event.clientX, event.clientY])
        if (pointers.size > 1) multiPointer = true
        if (client?.mode === 'worker') {
          // 캔버스 밖으로 끌어도 계속 받도록 (워커의 대리 요소는 캡처를 못 함)
          canvas.setPointerCapture(event.pointerId)
          canvas.style.cursor = 'grabbing'
        }
        forward(event)
      })
      // 누르고 있는 포인터의 움직임만 넘김
      canvas.addEventListener('pointermove', (event) => {
        if (pointers.has(event.pointerId)) forward(event)
      })
      // 손을 뗐을 때 (끝남·취소 모두)
      const release = (event: PointerEvent) => {
        const start = pointers.get(event.pointerId)
        if (!start) return
        pointers.delete(event.pointerId)
        forward(event)
        // 지우기 전에 두 손가락 제스처였는지 기억
        const gesture = multiPointer
        // 모든 손가락을 뗐으면 제스처 끝
        if (pointers.size === 0) {
          multiPointer = false
          // 한 손가락(마우스)으로 거의 움직이지 않고 떼면 그 자리의 천체를 고릅니다.
          // 제스처였거나, 취소됐거나, 많이 움직였으면 여기서 끝
          if (client?.mode === 'worker') canvas.style.cursor = ''
        }
        if (
          gesture ||
          event.type !== 'pointerup' ||
          Math.hypot(event.clientX - start[0], event.clientY - start[1]) >
            CLICK_SLOP
        )
          return
        // 화면 좌표를 3D가 쓰는 −1~1 좌표로 바꿈 (가운데가 0, 위가 +1)
        const rect = canvas.getBoundingClientRect()
        const x = ((event.clientX - rect.left) / rect.width) * 2 - 1
        const y = -((event.clientY - rect.top) / rect.height) * 2 + 1
        // 워커의 답이 오기 전에 규모를 바꿨으면 이전 규모의 천체이므로 버림
        const requested = scale()
        void client?.pick(x, y).then((id) => {
          if (id && scale() === requested) viewActions.select(id)
        })
      }
      canvas.addEventListener('pointerup', release)
      canvas.addEventListener('pointercancel', release)
      canvas.addEventListener(
        'wheel',
        (event) => {
          if (client?.mode !== 'worker') return
          // 워커에서는 기본 동작(페이지 스크롤)을 막을 수 없으므로 여기서
          event.preventDefault()
          forward(event)
        },
        // passive: false여야 preventDefault가 듣습니다 (휠 리스너는 기본이 passive)
        { passive: false },
      )
      // 오른쪽 버튼 끌기를 쓸 수 있게 기본 메뉴를 막음
      canvas.addEventListener('contextmenu', (event) => event.preventDefault())
      container.append(canvas)
      return canvas
    }
    let canvas = createCanvas()

    // 워커가 정해진 시간 안에 첫 장면을 못 그리면 메인 스레드로 (WebGL을 열었으면 더 기다림).
    // 숨은 탭에서는 그리기를 멈추므로 감시도 멈추고, 다시 보이면 그 단계의 시간을 처음부터 줍니다
    let watchdog: ReturnType<typeof setTimeout> | undefined
    // 지금 단계에서 기다려 줄 시간
    let allowance = WORKER_READY_TIMEOUT_MS
    const watch = (ms = allowance) => {
      allowance = ms
      clearTimeout(watchdog)
      if (document.hidden) return
      watchdog = setTimeout(() => {
        if (client?.mode === 'worker' && status() === 'loading')
          void startMain()
      }, ms)
    }
    onCleanup(() => clearTimeout(watchdog))

    // 엔진이 알려 주는 일들을 받는 곳
    const callbacks: RenderCallbacks = {
      onContext: () => {
        // WebGL을 열었으면 더 오래 기다려 줌
        watch(WORKER_PROGRESS_TIMEOUT_MS)
        sceneLoadActions.update({ context: true })
      },
      onProgress: (loaded, total) => sceneLoadActions.update({ loaded, total }),
      // 이름표가 겹치면 고른 천체의 이름표를 먼저 보여 줌
      onLabels: (positions) =>
        placeLabels(labels, positions, selection()[scale()]),
      onCollision: setCollisionInfo,
      onReady: () => setStatus('ready'),
      // 워커에서 WebGL을 못 열면(오래된 브라우저 등) 메인 스레드로 다시 시도하고, 그래도 안 되면 오류로
      onError: () => {
        if (client?.mode === 'worker' && status() !== 'ready') void startMain()
        else setStatus('error')
      },
    }

    // 메인 스레드에서 엔진을 돌리는 대체 경로
    const startMain = async () => {
      // 워커와 캔버스를 버리고 새 캔버스를 만듦
      client?.dispose()
      client = null
      lastSent = []
      canvas.remove()
      canvas = createCanvas()
      // 메인 스레드에서 그릴 때는 첫 화면을 그린 뒤 유휴 시간에 무거운 장면을 만듭니다
      await afterPaint()
      if (disposed) return
      try {
        const created = await createMainClient(
          canvas,
          measure(),
          smallTextures,
          { ...callbacks, onError: () => setStatus('error') },
        )
        // 엔진 묶음을 받는 사이에 화면을 떠났으면 바로 정리
        if (disposed) created.dispose()
        else {
          client = created
          if (document.hidden) created.setVisible(false)
        }
      } catch {
        setStatus('error')
      }
    }

    // 워커를 쓸 수 있으면 워커로, 아니면 메인 스레드로 시작
    if (canUseWorker(canvas)) {
      try {
        client = createWorkerClient(canvas, measure(), smallTextures, callbacks)
        if (document.hidden) client.setVisible(false)
        watch(WORKER_READY_TIMEOUT_MS)
      } catch {
        void startMain()
      }
    } else void startMain()

    // 탭이 숨으면 3D 그리기를 멈춤 (메인 스레드의 화면 갱신은 브라우저가 알아서 멈춤)
    const onVisibility = () => {
      client?.setVisible(!document.hidden)
      if (document.hidden) clearTimeout(watchdog)
      else if (client?.mode === 'worker' && status() === 'loading') watch()
    }
    document.addEventListener('visibilitychange', onVisibility, { signal })

    // 요소 크기가 바뀔 때마다 알려 주는 API. 창 크기뿐 아니라 레이아웃이 바뀌어도 잡습니다
    const observer = new ResizeObserver(() => client?.resize(measure()))
    observer.observe(container)

    // 워커의 OrbitControls는 Ctrl 키를 눌렀는지로 휠과 트랙패드 핀치를 구분하므로 알려 줍니다
    const forwardControl = (event: KeyboardEvent) => {
      if (event.key === 'Control' && client?.mode === 'worker')
        client.forward({ type: event.type, key: event.key })
    }
    // capture: true는 다른 요소가 이벤트를 먹기 전에 먼저 받게 합니다
    for (const type of ['keydown', 'keyup'] as const)
      window.addEventListener(type, forwardControl, { capture: true, signal })

    // 매 프레임: 화면 상태가 바뀌었을 때만 엔진에 넘김 (시뮬레이션 상태는 사건 기록을 빼고)
    const push = () => {
      frame = requestAnimationFrame(push)
      if (!client) return
      const world = currentWorld()
      // 엔진에 넘길 값들. 모두 "바뀌면 새 객체"라 같은 것인지(===)만 비교하면 됩니다
      const parts = [
        world,
        scale(),
        selection(),
        focus(),
        options(),
        intro(),
        frameShift(),
        cosmicAge(),
        reduced(),
        labelIds,
      ]
      // 지난번과 모두 같으면 보내지 않음 (워커로 보내는 것은 복사 비용이 듦)
      if (parts.every((part, i) => part === lastSent[i])) return
      lastSent = parts
      client.setState({
        // 사건 기록은 3D에 필요 없고 계속 길어지므로 빼고 보냄
        world: { ...world, events: [] },
        scale: scale(),
        selection: selection(),
        focus: focus(),
        options: options(),
        intro: intro(),
        frameShift: frameShift(),
        cosmicAge: cosmicAge(),
        reducedMotion: reduced(),
        labelIds,
      })
    }
    frame = requestAnimationFrame(push)

    // 화면을 떠날 때 프레임 예약·크기 관찰·엔진을 정리
    onCleanup(() => {
      disposed = true
      cancelAnimationFrame(frame)
      observer.disconnect()
      client?.dispose()
      client = null
    })
  })

  // 키보드·버튼 조작: 사용자가 직접 움직였으니 자동 회전을 끄고 실행
  const perform = (action: CameraAction) => {
    viewActions.setOption('autoRotate', false)
    if (client) ACTIONS[action](client)
  }

  // 장면 영역에 초점이 있을 때의 키 입력
  const onKeyDown = (event: KeyboardEvent) => {
    const action = KEYS[event.key]
    // 아는 키가 아니거나, 안쪽의 다른 요소에서 올라온 키면 넘김
    if (!action || event.target !== event.currentTarget) return
    event.preventDefault()
    perform(action)
  }

  // 자동 회전: 사용자가 정했으면 그 값, 아니면 '동작 줄이기'가 꺼져 있을 때만 켬
  const autoRotate = () => options().autoRotate ?? !reduced()
  /** 이름표를 붙일 대상: 규모의 천체 + 태양계에 나타난 우주적 존재와 우주 대전 */
  const labelObjects = () =>
    scale() === 'solar'
      ? [
          ...objectsOf('solar'),
          ...visibleBeings(world()).map(beingObject),
          ...world().wars.map(warObject),
        ]
      : objectsOf(scale())

  return (
    <div class={styles.viewport}>
      <div
        ref={container}
        // 3D 조작 영역. 이름·역할 설명·사용법(aria-describedby)을 주고 키보드 초점을 받게 합니다
        role="group"
        aria-roledescription={t('viewport.role')}
        aria-label={t('viewport.area')}
        aria-describedby={props.hintId}
        tabIndex={0}
        onKeyDown={onKeyDown}
        class={styles.canvas}
      />
      {/* 이름표는 시각 보조용이라 화면 낭독기에는 숨깁니다 (같은 이름이 목적지 목록에 있음) */}
      <div class={styles.labels} aria-hidden="true">
        <Show when={options().labels}>
          <For each={labelObjects()}>
            {(item) => {
              // 이름표가 사라질 때 목록에서 뺌 (For의 항목마다 정리 함수를 둘 수 있음)
              onCleanup(() => trackLabel(item.id, null))
              return (
                <span
                  ref={(el) => trackLabel(item.id, el)}
                  class={cn(
                    styles.label,
                    selection()[scale()] === item.id && styles.selected,
                  )}
                >
                  {pick(item.name)}
                  {/* 다른 언어 이름이 따로 있으면 작게 함께 적음 */}
                  <Show when={pickOther(item.name)}>
                    <span class={styles.labelAlt} lang={otherLocale()}>
                      {pickOther(item.name)}
                    </span>
                  </Show>
                </span>
              )
            }}
          </For>
        </Show>
      </div>
      <p
        // 불러오는 중·오류 안내. 처음부터 DOM에 두고 글자만 바꿉니다
        role="status"
        class={cn(styles.status, status() === 'ready' && styles.hidden)}
      >
        {status() === 'error'
          ? t('viewport.noWebgl')
          : status() === 'loading'
            ? t('viewport.loading')
            : ''}
      </p>
      {/* 조작 버튼 (소개 화면에서는 숨김) */}
      <div class={cn(styles.controls, !props.controls && styles.hidden)}>
        <div class={styles.bar}>
          <For each={BUTTONS}>
            {(button) => (
              <Button
                size="sm"
                class={styles.icon}
                // 보이는 글자가 기호(←)라 이름을 따로 줍니다
                aria-label={t(button.label)}
                onClick={() => perform(button.action)}
              >
                {button.symbol}
              </Button>
            )}
          </For>
          <Button
            size="sm"
            onClick={() => viewActions.overview()}
            // 이미 전체 보기면 끔
            disabled={focus() === null}
          >
            {t('viewport.overview')}
          </Button>
          <button
            type="button"
            // 펼쳤는지와 어느 영역을 여닫는지 알림
            aria-expanded={moreOpen() ? 'true' : 'false'}
            aria-controls={optionsId}
            onClick={() => setMoreOpen((v) => !v)}
            class={styles.more}
          >
            {t('viewport.view')}
          </button>
          <div
            id={optionsId}
            class={cn(styles.options, moreOpen() && styles.open)}
          >
            <ToggleButton
              pressed={autoRotate()}
              onToggle={(v) => viewActions.setOption('autoRotate', v)}
            >
              {t('viewport.autoRotate')}
            </ToggleButton>
            <ToggleButton
              pressed={options().labels}
              onToggle={(v) => viewActions.setOption('labels', v)}
            >
              {t('viewport.labels')}
            </ToggleButton>
            {/* 궤도·거주 가능 영역·실제 거리·유성우 띠는 태양계에서만 뜻이 있음 */}
            <Show when={scale() === 'solar'}>
              <ToggleButton
                pressed={options().orbits}
                onToggle={(v) => viewActions.setOption('orbits', v)}
              >
                {t('viewport.orbits')}
              </ToggleButton>
              <ToggleButton
                pressed={options().habitableZone}
                onToggle={(v) => viewActions.setOption('habitableZone', v)}
              >
                {t('viewport.hz')}
              </ToggleButton>
              <ToggleButton
                pressed={options().distanceMode === 'linear'}
                onToggle={(v) =>
                  viewActions.setOption(
                    'distanceMode',
                    v ? 'linear' : 'compressed',
                  )
                }
              >
                {t('viewport.linear')}
              </ToggleButton>
              <ToggleButton
                pressed={options().meteorStreams}
                onToggle={(v) => viewActions.setOption('meteorStreams', v)}
              >
                {t('viewport.streams')}
              </ToggleButton>
            </Show>
          </div>
        </div>
      </div>
    </div>
  )
}
