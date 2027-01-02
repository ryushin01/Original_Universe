/** 미션에서만 보이는 불구름: 해에서 지구로 부풀며 날아가는 코로나 물질 방출, 소행성에서 퍼지는 폭발 */
import { BufferAttribute, BufferGeometry, Points, Vector3 } from 'three'
import type { Group, ShaderMaterial } from 'three'
import { add, cross, length, normalize, scale, smoothstep } from '@/shared/lib'
import type { Vec3 } from '@/shared/lib'
import { AU, KM } from '../../model/units'
import type { FilmPose } from './CosmosEngine'
import { glow } from './points'
import type { Frame } from './points'

const COUNT = 5200
/** 해에서 지구까지 날아가는 시간(초) */
const SECONDS = 11

const VERTEX = /* glsl */ `
attribute float aSeed;
uniform vec3 uAt;
uniform mat3 uTurn;
uniform float uSize;
uniform float uPixel;
uniform float uScale;
uniform float uTime;
varying float vHeat;
varying float vFade;
varying float vPuff;
void main() {
  // 알갱이마다 조금씩 다른 때로 일렁여 한 덩이로 보이지 않게
  vec3 swirl = 0.05 * sin(uTime * 1.7 + aSeed * vec3(31.0, 47.0, 59.0));
  vec3 place = uAt + uTurn * ((position + swirl) * uSize);
  vec4 seen = viewMatrix * vec4(place, 1.0);
  gl_Position = projectionMatrix * seen;
  // 앞머리가 가장 뜨겁고 꼬리로 갈수록 식음
  vHeat = clamp(position.x * 0.8 + 0.35, 0.0, 1.0);
  // 카메라 바로 앞을 지나는 것은 눈부시지 않게 옅음
  vFade = smoothstep(0.05, 0.5, -seen.z / uSize);
  // 셋 가운데 하나는 크고 흐린 덩이(플라스마), 나머지는 반짝이는 알갱이
  vPuff = step(0.66, fract(aSeed * 13.7));
  float puff = clamp(uScale * uSize * 0.3 / max(1e-12, -seen.z), 6.0, 340.0);
  gl_PointSize = mix(uPixel * (1.4 + 2.2 * fract(aSeed * 7.3)), puff, vPuff);
}`
const FRAGMENT = /* glsl */ `
precision highp float;
uniform float uAlpha;
varying float vHeat;
varying float vFade;
varying float vPuff;
void main() {
  float r = length(gl_PointCoord - 0.5) * 2.0;
  float body = pow(max(0.0, 1.0 - r), 1.6);
  vec3 colour = mix(vec3(0.85, 0.22, 0.1), vec3(1.0, 0.82, 0.5), vHeat);
  gl_FragColor = vec4(colour * body * vFade * uAlpha * mix(0.9, 0.045, vPuff), 1.0);
}`

/** 멀리 갈수록 부풂: 1AU에서 지름이 0.36AU쯤 */
const swell = (away: number) => 0.012 * AU + 0.17 * away

/** 난수 대신 고른 나머지 수열: 볼 때마다 같은 모양 */
const spread = (i: number, step: number) => (i * step) % 1

export class StormCloud {
  private readonly points: Points<BufferGeometry, ShaderMaterial>
  private head?: Vec3
  private started = 0
  /** 지금의 반지름(파섹) */
  private size = () => 1
  /** 다 온 뒤 사라지는 시각(초) */
  private gone = Infinity

  constructor(group: Group) {
    const position = new Float32Array(COUNT * 3)
    const seed = new Float32Array(COUNT)
    for (let i = 0; i < COUNT; i++) {
      // 초승달처럼 앞이 둥글고 속이 빈 껍질
      const around = spread(i, 0.618034) * 2 * Math.PI
      const open = Math.sqrt(spread(i, 0.754878)) * 1.25
      const shell = 1 - 0.42 * spread(i, 0.56984) ** 2
      position[i * 3] = Math.cos(open) * shell - 0.45
      position[i * 3 + 1] = Math.sin(open) * Math.cos(around) * shell
      position[i * 3 + 2] = Math.sin(open) * Math.sin(around) * shell * 0.72
      seed[i] = spread(i, 0.3247)
    }
    const geometry = new BufferGeometry()
    geometry.setAttribute('position', new BufferAttribute(position, 3))
    geometry.setAttribute('aSeed', new BufferAttribute(seed, 1))
    this.points = new Points(
      geometry,
      glow(VERTEX, FRAGMENT, {
        uAt: { value: new Vector3() },
        uTurn: { value: [1, 0, 0, 0, 1, 0, 0, 0, 1] },
        uSize: { value: 1 },
        uPixel: { value: 1 },
        uScale: { value: 1 },
        uTime: { value: 0 },
        uAlpha: { value: 0 },
      }),
    )
    this.points.frustumCulled = false
    this.points.visible = false
    this.points.renderOrder = 15
    group.add(this.points)
  }

  /** 지금부터 earth 쪽으로 날아가며, 뒤에서 따라가는 카메라를 돌려줌. quick이면 도착한 모습만 */
  launch(
    earth: Vec3,
    up: Vec3,
    /** 좁은 화면에서 더 물러나는 배수 */
    wide: number,
    quick: boolean,
    onEnd: () => void,
  ) {
    const out = normalize(earth)
    const side = normalize(cross(up, out))
    const top = cross(out, side)
    this.points.material.uniforms.uTurn.value = [...out, ...side, ...top]
    this.started = performance.now()
    this.gone = Infinity
    this.size = () => swell(length(this.head ?? earth))
    const seconds = quick ? 0.1 : SECONDS
    let ended = false
    return (): FilmPose => {
      const t = Math.min(1, (performance.now() - this.started) / 1000 / seconds)
      // 해를 떠날 때 빠르고 지구에 다가가며 느려지게 보임
      const share = 0.03 + 0.97 * (1 - (1 - t) ** 1.7)
      const head = scale(earth, share)
      this.head = head
      if (t >= 1 && !ended) {
        ended = true
        this.gone = performance.now() + 5000
        // 프레임 중간에 카메라를 바꾸지 않게 한 박자 뒤에
        setTimeout(onEnd)
      }
      // 구름 전체가 보이게 뒤따르다가, 끝의 네 토막 가운데 하나에서 구름을 뚫고 지구로
      const far = Math.log(3.1 * wide * swell(length(head)))
      const near = Math.log(90000 * KM)
      const dive = smoothstep(0.74, 1, t)
      const ease = smoothstep(0, 1, t)
      const swing = 1.15 - 0.95 * ease
      return {
        target: head,
        distance: Math.exp(far + (near - far) * dive),
        way: normalize(
          add(scale(out, -0.8), add(scale(side, swing), scale(top, 0.42))),
        ),
        up: top,
        calm: true,
        aside: true,
      }
    }
  }

  /** 그 자리에서 터져 reach까지 퍼지고 옅어짐 */
  burst(at: Vec3, way: Vec3, reach: number) {
    const out = normalize(way)
    const side = normalize(cross(out, [0.3, 0.9, 0.2]))
    this.points.material.uniforms.uTurn.value = [
      ...out,
      ...side,
      ...cross(out, side),
    ]
    this.head = at
    this.started = performance.now()
    this.gone = this.started + 6000
    this.size = () => {
      const t = (performance.now() - this.started) / 6000
      return reach * (0.08 + 0.92 * (1 - (1 - Math.min(1, t)) ** 3))
    }
  }

  clear() {
    this.head = undefined
  }

  update(frame: Frame) {
    const { head, points } = this
    points.visible = head !== undefined
    if (!head) return
    const { uniforms } = points.material
    const now = performance.now()
    const left = Math.min(1, (this.gone - now) / 5000)
    if (left <= 0) {
      this.head = undefined
      return
    }
    uniforms.uAt.value.set(
      head[0] - frame.camera[0],
      head[1] - frame.camera[1],
      head[2] - frame.camera[2],
    )
    uniforms.uSize.value = this.size()
    uniforms.uPixel.value = frame.pixel
    uniforms.uScale.value = frame.scale * frame.pixel
    uniforms.uTime.value = frame.time
    uniforms.uAlpha.value = left * Math.min(1, (now - this.started) / 800)
  }
}
