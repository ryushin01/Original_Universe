/**
 * 우주 거대 구조 규모 장면입니다: 젤도비치 근사로 만든 우주 거미줄(model: lib/cosmicWeb.ts),
 * 우주 배경 복사(관측 가능한 우주의 끝), 실제 거대 구조 표지(초은하단, 장성, 거대 공동, 거대 퀘이사군).
 * 우주 나이를 바꾸면 성장 인자 D에 따라 거미줄이 자라거나 흐려집니다.
 */
import {
  AdditiveBlending,
  BackSide,
  BufferAttribute,
  BufferGeometry,
  Color,
  Group,
  LineBasicMaterial,
  LineLoop,
  Mesh,
  MeshBasicMaterial,
  Points,
  Raycaster,
  Scene,
  ShaderMaterial,
  SphereGeometry,
  Vector3,
} from 'three'
import type { Object3D, PerspectiveCamera } from 'three'
import { clamp, seededRandom } from '@/shared/lib'
import { COSMIC_STRUCTURES } from '../../../model/cosmic/catalog'
import type { CosmicStructure } from '../../../model/cosmic/catalog'
import {
  cosmicAgeAtYear,
  growth,
  scaleFactor,
} from '../../../model/cosmic/cosmology'
import { makeCosmicWeb } from '../../../lib/cosmicWeb'
import { NOISE, pointsVertex, starPointsFragment } from '../../../lib/shaders'
import {
  disposeObject,
  faceCamera,
  makeGlow,
  makeSelectionShell,
  raDecToGalacticScene,
} from '../common'
import type { FrameContext, ScaleScene, Target } from '../types'

/** 거리 압축: 장면 반지름 = 8·√(백만 광년) */
const sceneRadius = (mly: number) => 8 * Math.sqrt(Math.max(mly, 0))

// 우주 배경 복사 하늘: 방향마다 잡음으로 차가운(파랑)·뜨거운(주황) 얼룩
const cmbFragment = /* glsl */ `
${NOISE}
varying vec3 vDir;
void main() {
  vec3 d = normalize(vDir);
  float n = fbm(d * 4.0) * 0.6 + fbm(d * 11.0) * 0.4;
  vec3 cold = vec3(0.08, 0.2, 0.55);
  vec3 hot = vec3(0.75, 0.32, 0.12);
  vec3 c = mix(cold, hot, smoothstep(-0.35, 0.35, n));
  gl_FragColor = vec4(c * 0.16, 1.0);
}
`
const cmbVertex = /* glsl */ `
varying vec3 vDir;
void main() {
  vDir = normalize(position);
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}
`

// 구조물의 화면 크기: 거리를 압축하므로 앞쪽 끝과 뒤쪽 끝의 장면 거리 차이로 구함
function structureSize(s: CosmicStructure) {
  const half = s.sizeMly / 2
  return Math.max(
    4,
    (sceneRadius(s.distanceMly + half) -
      sceneRadius(Math.max(s.distanceMly - half, 0))) /
      2,
  )
}

// 우주 거대 구조 장면을 만듦
export function createCosmicScene(): ScaleScene {
  const scene = new Scene()
  scene.background = new Color('#020308')

  // 우주 거미줄 (상자 1,200백만 광년, 우리를 가운데 둠)
  const web = makeCosmicWeb({
    grid: 36,
    box: 1200,
    modes: 140,
    seed: 11,
    strength: 1.05,
  })
  // 입자 위치·색·크기 버퍼 (우주 나이가 바뀌면 다시 채움)
  const positions = new Float32Array(web.count * 3)
  const colors = new Float32Array(web.count * 3)
  const sizes = new Float32Array(web.count).fill(1.3)
  const webGeometry = new BufferGeometry()
  webGeometry.setAttribute('position', new BufferAttribute(positions, 3))
  webGeometry.setAttribute('aColor', new BufferAttribute(colors, 3))
  webGeometry.setAttribute('aSize', new BufferAttribute(sizes, 1))
  const webPoints = new Points(
    webGeometry,
    new ShaderMaterial({
      vertexShader: pointsVertex,
      fragmentShader: starPointsFragment,
      uniforms: {
        uPixelRatio: { value: 1 },
        uSize: { value: 1100 },
        uOpacity: { value: 0.9 },
      },
      transparent: true,
      depthWrite: false,
      blending: AdditiveBlending,
    }),
  )
  webPoints.frustumCulled = false
  scene.add(webPoints)
  // 마지막으로 그린 성장 인자
  let lastGrowth = -1

  // 성장 인자 D로 입자를 옮기고 밀도에 따라 밝기·크기를 정함
  function updateWeb(D: number) {
    for (let i = 0; i < web.count; i++) {
      // 젤도비치 근사: 지금 위치 = 처음 격자 위치 + D × 변위 벡터
      const x = web.q[i * 3] + D * web.psi[i * 3]
      const y = web.q[i * 3 + 1] + D * web.psi[i * 3 + 1]
      const z = web.q[i * 3 + 2] + D * web.psi[i * 3 + 2]
      const r = Math.hypot(x, y, z) || 1
      // 방향은 그대로 두고 거리만 압축
      const s = sceneRadius(r) / r
      positions[i * 3] = x * s
      positions[i * 3 + 1] = y * s
      positions[i * 3 + 2] = z * s
      // 젤도비치 밀도 대비 δ ≈ −D·∇·ψ (모여든 곳은 밝고 크게)
      const density = clamp(1 - D * web.divergence[i], 0.02, 8)
      const b = clamp(0.1 + 0.55 * density ** 1.3, 0.06, 2.2)
      colors[i * 3] = 0.62 * b
      colors[i * 3 + 1] = 0.7 * b
      colors[i * 3 + 2] = 1 * b
      sizes[i] = 0.6 + Math.min(density, 5) * 0.5
    }
    // 세 버퍼를 GPU로 다시 올림
    webGeometry.attributes.position.needsUpdate = true
    webGeometry.attributes.aColor.needsUpdate = true
    webGeometry.attributes.aSize.needsUpdate = true
  }

  // 실제 구조 표지
  const markers = new Map<string, Group>()
  // 카메라를 보게 돌릴 원·호 (표지 묶음 → 그 물체)
  const billboards = new Map<Group, Object3D>()
  const pickables: Mesh[] = []
  const random = seededRandom(5)
  for (const s of COSMIC_STRUCTURES) {
    const group = new Group()
    // 표지 크기: 관측 가능한 우주는 그 거리, KBC 공동은 우리를 둘러싼 크기, 나머지는 압축된 크기
    const size =
      s.kind === 'horizon'
        ? sceneRadius(s.distanceMly)
        : s.id === 'kbc-void'
          ? sceneRadius(1000)
          : structureSize(s)
    // 하늘의 방향이 있는 구조물만 그 자리에 (우리를 둘러싼 것은 원점)
    if (s.ra !== null && s.dec !== null)
      group.position.copy(
        raDecToGalacticScene(s.ra, s.dec, sceneRadius(s.distanceMly)),
      )
    // 관측 가능한 우주의 끝: 우주 배경 복사를 큰 구의 안쪽 면에
    if (s.kind === 'horizon') {
      const cmb = new Mesh(
        new SphereGeometry(size, 64, 32),
        // 불투명 배경으로 가장 먼저 그려 거미줄 입자를 덮지 않게 함
        new ShaderMaterial({
          vertexShader: cmbVertex,
          fragmentShader: cmbFragment,
          side: BackSide,
          depthWrite: false,
        }),
      )
      cmb.renderOrder = -10
      group.add(cmb)
      // 거대 공동: 원 하나 (카메라를 보게 돌림)
    } else if (s.kind === 'void') {
      const ring = new LineLoop(
        new BufferGeometry().setFromPoints(
          Array.from(
            { length: 96 },
            (_, i) =>
              new Vector3(
                Math.cos((i / 96) * Math.PI * 2),
                Math.sin((i / 96) * Math.PI * 2),
                0,
              ),
          ),
        ),
        new LineBasicMaterial({
          color: '#7c9cff',
          transparent: true,
          opacity: 0.45,
          depthWrite: false,
        }),
      )
      ring.scale.setScalar(size)
      group.add(ring)
      billboards.set(group, ring)
      // 장성·거대 퀘이사군·고리: 시선에 수직인 호 위의 점들
    } else if (s.kind === 'wall' || s.kind === 'lqg' || s.kind === 'ring') {
      const count = s.kind === 'lqg' ? 80 : 420
      const pts = new Float32Array(count * 3)
      for (let i = 0; i < count; i++) {
        const t = (i / count - 0.5) * (s.kind === 'ring' ? Math.PI * 2 : 1.6)
        const r = s.kind === 'ring' ? size : size * 1.4
        const x = s.kind === 'ring' ? Math.cos(t) * r : Math.sin(t) * r
        const y =
          s.kind === 'ring' ? Math.sin(t) * r : (Math.cos(t) - 0.8) * r * 0.5
        pts.set(
          [
            x + (random() - 0.5) * size * 0.12,
            y + (random() - 0.5) * size * 0.12,
            (random() - 0.5) * size * 0.2,
          ],
          i * 3,
        )
      }
      const geometry = new BufferGeometry()
      geometry.setAttribute('position', new BufferAttribute(pts, 3))
      geometry.setAttribute(
        'aColor',
        new BufferAttribute(new Float32Array(count * 3).fill(0.9), 3),
      )
      geometry.setAttribute(
        'aSize',
        new BufferAttribute(
          new Float32Array(count).fill(s.kind === 'lqg' ? 3 : 1.6),
          1,
        ),
      )
      const arc = new Points(
        geometry,
        new ShaderMaterial({
          vertexShader: pointsVertex,
          fragmentShader: starPointsFragment,
          uniforms: {
            uPixelRatio: { value: 1 },
            uSize: { value: 1400 },
            uOpacity: { value: 0.85 },
          },
          transparent: true,
          depthWrite: false,
          blending: AdditiveBlending,
        }),
      )
      arc.frustumCulled = false
      group.add(arc)
      billboards.set(group, arc)
      // 초은하단·은하군: 빛 번짐
    } else {
      const glow = makeGlow(
        s.kind === 'group' ? '#ffd27a' : '#c9b8ff',
        size * 1.1,
        0.45,
      )
      group.add(glow)
      group.userData.glow = glow
    }
    const pick = new Mesh(
      new SphereGeometry(s.kind === 'horizon' ? 1 : Math.max(size, 6), 8, 6),
      new MeshBasicMaterial({ visible: false }),
    )
    // 관측 가능한 우주는 장면 전체를 감싸므로 고르기에서 뺌
    if (s.kind !== 'horizon') {
      pick.userData.id = s.id
      pickables.push(pick)
      group.add(pick)
    }
    scene.add(group)
    markers.set(s.id, group)
  }

  const shell = makeSelectionShell()
  scene.add(shell)

  // 대상의 위치와 크기
  const target = (id: string): Target | null => {
    const m = markers.get(id)
    const s = COSMIC_STRUCTURES.find((x) => x.id === id)
    if (!m || !s) return null
    const radius =
      s.kind === 'horizon'
        ? sceneRadius(s.distanceMly) * 0.62
        : s.id === 'kbc-void'
          ? sceneRadius(1000) * 0.6
          : Math.max(structureSize(s), 5)
    return { position: m.position.clone(), radius }
  }

  return {
    id: 'cosmic',
    scene,
    near: 0.5,
    far: 120_000,
    overview: () => ({
      target: new Vector3(0, 0, 0),
      distance: 900,
      elevation: 0.45,
    }),
    target,
    labelAnchor: (id: string, camera: PerspectiveCamera) => {
      const t = target(id)
      if (!t) return null
      // 우주 배경 복사의 이름은 위쪽 하늘에
      if (id === 'cmb')
        return { position: new Vector3(0, t.radius * 1.55, 0), radius: 1 }
      return camera.position.distanceTo(t.position) < 6000 ? t : null
    },
    pick(raycaster: Raycaster) {
      const hit = raycaster.intersectObjects(pickables, false)[0]
      return (hit?.object.userData.id as string | undefined) ?? null
    },
    // 한 프레임
    update(ctx: FrameContext) {
      // 볼 우주 나이 (따로 고르지 않았으면 시뮬레이션 날짜) → 성장 인자
      const age = ctx.cosmicAge ?? cosmicAgeAtYear(ctx.world.year)
      const D = growth(scaleFactor(Math.max(age, 0.05)))
      // 성장 인자가 조금이라도 바뀌었을 때만 입자 수만 개를 다시 계산
      if (Math.abs(D - lastGrowth) > 0.002) {
        lastGrowth = D
        updateWeb(D)
      }
      ;(webPoints.material as ShaderMaterial).uniforms.uPixelRatio.value =
        ctx.pixelRatio
      // 빛·원·호는 카메라를 보게, 점은 화면 배율을 맞춤
      for (const group of markers.values()) {
        const glow = group.userData.glow as Mesh | undefined
        if (glow) faceCamera(glow, ctx.camera)
        const board = billboards.get(group)
        if (board) faceCamera(board, ctx.camera)
        for (const child of group.children)
          if (child instanceof Points)
            (child.material as ShaderMaterial).uniforms.uPixelRatio.value =
              ctx.pixelRatio
      }
      // 선택 표시 (우주 배경 복사는 너무 커서 표시하지 않음)
      const t = ctx.selected ? target(ctx.selected) : null
      shell.visible = Boolean(t) && ctx.selected !== 'cmb'
      if (t) {
        shell.position.copy(t.position)
        shell.scale.setScalar(t.radius * 1.4)
        if (!ctx.reducedMotion) shell.rotation.y = ctx.elapsed * 0.05
      }
    },
    dispose: () => disposeObject(scene),
  }
}
