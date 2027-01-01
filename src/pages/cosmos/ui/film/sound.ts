/**
 * 여행 영상의 소리입니다. 음악 파일 없이 브라우저가 바로 만드는 낮은 화음으로,
 * 멀리 갈수록 넓어지고 높은 소리가 사라집니다.
 */

/** 구간마다의 화음(헤르츠): 집 → 지구 → 태양계 → 은하 → 우주의 끝 → 돌아옴 */
const CHORDS = [
  [110, 164.8, 220, 277.2],
  [98, 146.8, 220, 293.7],
  [82.4, 123.5, 185, 246.9],
  [73.4, 110, 164.8, 220],
  [65.4, 98, 146.8, 196],
  [110, 164.8, 246.9, 329.6],
]

export class FilmSound {
  private context?: AudioContext
  private out?: GainNode
  private filter?: BiquadFilterNode
  private voices: { oscillators: OscillatorNode[]; gain: GainNode }[] = []
  private chord = -1
  private muted = false

  /** 누른 뒤에만 소리를 낼 수 있으므로 단추에서 부름 */
  start() {
    if (this.context || typeof AudioContext === 'undefined') return
    const context = new AudioContext()
    this.context = context
    this.out = context.createGain()
    this.out.gain.value = 0
    this.out.gain.linearRampToValueAtTime(
      this.muted ? 0 : 0.16,
      context.currentTime + 4,
    )
    this.filter = context.createBiquadFilter()
    this.filter.type = 'lowpass'
    this.filter.frequency.value = 900
    // 넓은 공간의 울림: 잦아드는 잡음으로 만든 잔향
    const echo = context.createConvolver()
    const length = context.sampleRate * 5
    const buffer = context.createBuffer(2, length, context.sampleRate)
    for (const side of [0, 1]) {
      const data = buffer.getChannelData(side)
      for (let i = 0; i < length; i++)
        data[i] = (Math.random() * 2 - 1) * (1 - i / length) ** 3
    }
    echo.buffer = buffer
    const wet = context.createGain()
    wet.gain.value = 0.55
    this.filter.connect(this.out)
    this.filter.connect(echo).connect(wet).connect(this.out)
    this.out.connect(context.destination)
  }

  /** 지금 구간의 화음으로 6초에 걸쳐 넘어감. far는 0(집)~1(끝) */
  move(part: number, far: number) {
    const { context, filter } = this
    if (!context || !filter) return
    const now = context.currentTime
    filter.frequency.setTargetAtTime(1100 - 750 * far, now, 2)
    const next = Math.min(CHORDS.length - 1, Math.max(0, part))
    if (next === this.chord) return
    this.chord = next
    for (const { gain, oscillators } of this.voices.splice(0)) {
      gain.gain.cancelScheduledValues(now)
      gain.gain.setTargetAtTime(0, now, 2)
      oscillators.forEach((o) => o.stop(now + 10))
    }
    for (const [i, pitch] of CHORDS[next].entries()) {
      const gain = context.createGain()
      gain.gain.setValueAtTime(0, now)
      gain.gain.linearRampToValueAtTime(0.3 / (1 + i * 0.5), now + 6)
      gain.connect(filter)
      // 살짝 어긋난 두 음이 천천히 일렁임
      const oscillators = [-3, 3].map((cents) => {
        const oscillator = context.createOscillator()
        oscillator.type = i === 0 ? 'sine' : 'triangle'
        oscillator.frequency.value = pitch
        oscillator.detune.value = cents
        oscillator.connect(gain)
        oscillator.start(now)
        return oscillator
      })
      this.voices.push({ gain, oscillators })
    }
  }

  mute(on: boolean) {
    this.muted = on
    if (this.context && this.out)
      this.out.gain.setTargetAtTime(
        on ? 0 : 0.16,
        this.context.currentTime,
        0.3,
      )
  }

  pause(on: boolean) {
    void (on ? this.context?.suspend() : this.context?.resume())
  }

  stop() {
    void this.context?.close()
    this.context = undefined
    this.voices = []
    this.chord = -1
  }
}
