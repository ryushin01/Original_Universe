/**
 * 우주적 존재의 3D 몸 만들기입니다 (장면이 존재를 처음 그릴 때 따로 받는 묶음).
 * 몸 표(bodySpecs.ts)에 따라 모델을 받거나 계산으로 몸을 짓습니다.
 * 이 파일을 동적 import의 대상으로 삼아, 몸을 짓는 코드 전체가 처음 필요할 때 한 조각으로 받아집니다.
 */
import type { Being } from '../../../../model/mythic/catalog'
import type { Body3D } from './body'
import { BODIES } from './bodySpecs'
import { createModelBody } from './modelBody'
import { loadModel } from './models'
import { createSerpentBody } from './serpent'
import {
  createBlobBody,
  createColourBody,
  createEyeBody,
  createGlobesBody,
  createHarvesterBody,
  createVoidBody,
  createWheelsBody,
  createWingedBody,
} from './shapes'
import { createSwarmBody } from './swarm'

/** 존재마다 같은 무늬가 나오게 하는 씨앗 (id 글자로 만든 해시. >>> 0은 32비트 부호 없는 정수로 자름) */
function seedOf(id: string) {
  return [...id].reduce((h, c) => (h * 31 + c.charCodeAt(0)) >>> 0, 7)
}

/** 존재의 3D 몸 (몸 표에 없으면 null: 별자리 그림으로 그림) */
export async function createBody(being: Being): Promise<Body3D | null> {
  const spec = BODIES[being.id]
  if (!spec) return null
  const color = being.color
  const seed = seedOf(being.id)
  // 몸의 종류마다 짓는 함수가 다름
  switch (spec.kind) {
    // 받은 3D 모델 (움직임이 있으면 그대로)
    case 'model':
      return createModelBody(await loadModel(spec.model), {
        color,
        scale: spec.scale,
        extras: spec.extras,
        ghosts: spec.ghosts,
        seed,
      })
    // 작은 모델 여럿의 무리
    case 'swarm':
      return createSwarmBody(
        await loadModel(spec.model),
        spec.count,
        color,
        seed,
      )
    // 등뼈를 따라 굵기가 변하는 관으로 지은 뱀·용
    case 'serpent':
      return createSerpentBody(spec.style, color, spec)
    // 그 밖은 계산으로 짓는 추상적인 몸 (shapes.ts)
    case 'void':
      return createVoidBody(color, seed)
    case 'globes':
      return createGlobesBody(color, seed)
    case 'blob':
      return createBlobBody(color, seed, spec.tentacles, spec.wings ?? false)
    case 'eye':
      return createEyeBody(color, seed)
    case 'wheels':
      return createWheelsBody(color)
    case 'harvester':
      return createHarvesterBody(color)
    case 'winged':
      return createWingedBody(color, spec.pairs, spec.faces ?? 0)
    case 'colour':
      return createColourBody(color, seed)
  }
}
