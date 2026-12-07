/**
 * 공간을 가로지르는 레이저입니다 (우주 대전의 장거리 포격, 은하 사이를 질러가는 레이저).
 * 얇은 원통을 인스턴스로 그려, 짧은 토막이 날아가거나(볼트) 줄기가 그어졌다 사라집니다(빔).
 * 가산 혼합이라 색을 어둡게 하면 흐려지므로 인스턴스 색으로 나타났다 사라지게 합니다.
 *
 * InstancedMesh: 같은 모양을 위치·크기·색만 바꿔 여러 개 그릴 때, 그리기 호출 한 번으로 모두 그립니다.
 */
import {
  AdditiveBlending,
  Color,
  CylinderGeometry,
  InstancedMesh,
  Matrix4,
  MeshBasicMaterial,
  Quaternion,
  Vector3,
} from 'three'

// 레이저 한 발
export interface Shot {
  from: Vector3
  to: Vector3
  color: string
  /** 날아가는 토막의 길이 비율 (1이면 처음부터 끝까지 그어지는 줄기) */
  tail?: number
}

/** 붉은 레이저 */
const REDS = ['#ff2e2e', '#ff4d3a', '#ff1f5a']
/** 그 밖의 레이저 색 */
export const LASER_COLORS = [
  '#4fc3ff',
  '#7dff8a',
  '#d6a8ff',
  '#ffd27a',
  '#ff6ec7',
  '#9fd3ff',
]

// 무작위 레이저 색 (열에 여섯은 붉은색)
export const laserColor = (random: () => number = Math.random) =>
  random() < 0.6
    ? REDS[Math.floor(random() * REDS.length)]
    : LASER_COLORS[Math.floor(random() * LASER_COLORS.length)]

// 인스턴스 자리 하나의 상태: 쏜 레이저, 시작 시각, 수명
interface Streak {
  shot: Shot | null
  start: number
  life: number
}

export interface LaserStorm {
  mesh: InstancedMesh
  /** spawn이 null을 돌려주면 그 자리는 쉼 */
  update(
    now: number,
    active: boolean,
    width: number,
    spawn: () => Shot | null,
  ): void
  dispose(): void
}

// 계산에 다시 쓰는 임시 값들 (매 프레임 새로 만들지 않으려고 밖에 둠). 원통은 +Y 방향으로 서 있음
const up = new Vector3(0, 1, 0)
const m4 = new Matrix4()
const q4 = new Quaternion()
const s3 = new Vector3()
const head = new Vector3()
const tailPos = new Vector3()
const dir = new Vector3()
const tint = new Color()
// 크기 0 행렬: 쉬는 자리를 숨김
const hidden = new Matrix4().makeScale(0, 0, 0)

// 인스턴스 count개짜리 레이저 묶음을 만듦
export function createLaserStorm(count: number): LaserStorm {
  // 반지름 1, 높이 1, 옆면 6개, 뚜껑 없는 원통
  const geometry = new CylinderGeometry(1, 1, 1, 6, 1, true)
  const material = new MeshBasicMaterial({
    transparent: true,
    depthWrite: false,
    blending: AdditiveBlending,
  })
  const mesh = new InstancedMesh(geometry, material, count)
  mesh.frustumCulled = false
  const black = new Color(0, 0, 0)
  // 처음에는 모두 숨김
  for (let i = 0; i < count; i++) {
    mesh.setMatrixAt(i, hidden)
    mesh.setColorAt(i, black)
  }
  const streaks: Streak[] = Array.from({ length: count }, () => ({
    shot: null,
    start: 0,
    life: 0,
  }))

  return {
    mesh,
    update(now, active, width, spawn) {
      streaks.forEach((s, i) => {
        // 이 자리가 비었거나 수명이 끝났으면 새로 쏨 (시작을 0~0.9초 흩뜨려 한꺼번에 나가지 않게)
        if (active && (!s.shot || now - s.start > s.life)) {
          s.shot = spawn()
          s.start = now + Math.random() * 0.9
          s.life = 0.8 + Math.random() * 1.2
        }
        // 수명 중 어디쯤인지 (0~1)
        const k = (now - s.start) / Math.max(s.life, 1e-3)
        if (!s.shot || k < 0 || k > 1) {
          mesh.setMatrixAt(i, hidden)
          mesh.setColorAt(i, black)
          return
        }
        const { from, to } = s.shot
        const tail = s.shot.tail ?? 0.22
        // 머리가 끝까지 가는 동안 꼬리가 따라옴 (줄기는 꼬리가 출발점에 머묾)
        const reach = Math.min(1, k * (1 + tail) * 1.6)
        const back = tail >= 1 ? 0 : Math.max(0, reach - tail)
        head.lerpVectors(from, to, reach)
        tailPos.lerpVectors(from, to, back)
        dir.subVectors(head, tailPos)
        const length = dir.length()
        if (length < 1e-6) {
          mesh.setMatrixAt(i, hidden)
          return
        }
        // 원통을 꼬리→머리 방향으로 돌리고, 길이만큼 늘이고, 가운데에 놓음
        q4.setFromUnitVectors(up, dir.multiplyScalar(1 / length))
        s3.set(width, length, width)
        m4.compose(head.clone().add(tailPos).multiplyScalar(0.5), q4, s3)
        mesh.setMatrixAt(i, m4)
        // 가운데에서 가장 밝게
        const fade = Math.sin(Math.min(1, k) * Math.PI)
        tint.set(s.shot.color).multiplyScalar(1.4 * fade)
        mesh.setColorAt(i, tint)
      })
      // 바뀐 행렬·색을 GPU로 다시 올림
      mesh.instanceMatrix.needsUpdate = true
      if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true
    },
    dispose() {
      geometry.dispose()
      material.dispose()
      mesh.removeFromParent()
    },
  }
}

/** 지금 벌어지는 우주 대전 세력들의 레이저 색 (없으면 빈 목록) */
export function warPalette(
  wars: ReadonlyArray<{ status: string; a: string; b: string }>,
  lasersOf: (faction: string) => string[],
): string[] {
  return wars
    .filter((w) => w.status === 'raging')
    .flatMap((w) => [...lasersOf(w.a), ...lasersOf(w.b)])
}
