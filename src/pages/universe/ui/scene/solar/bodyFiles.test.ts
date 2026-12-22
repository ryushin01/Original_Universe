/**
 * 테스트: models/bodies/ 폴더의 파일에서 천체별 3D 모델 고르기
 */
import { describe, expect, it } from 'vitest'
import { BODY_IDS } from '../../../model/solar/bodies'
import {
  BODY_FILES,
  BODY_SOURCES,
  EXTRA_MODEL_IDS,
  findBodyModels,
} from './bodyFiles'

describe('천체 3D 모델 폴더', () => {
  it('천체 id 이름의 .glb·.gltf를 고르고, 같은 이름이면 .glb를 쓰며, 천체가 아닌 이름은 건너뛴다', () => {
    const found = findBodyModels(
      {
        '/models/bodies/earth.gltf': '/assets/earth-1.gltf',
        '/models/bodies/earth.bin': '/assets/earth-2.bin',
        '/models/bodies/textures/earth_day.jpg': '/assets/earth_day-3.jpg',
        '/models/bodies/moon.glb': '/assets/moon-4.glb',
        '/models/bodies/mars.gltf': '/assets/mars-5.gltf',
        '/models/bodies/mars.glb': '/assets/mars-6.glb',
        '/models/bodies/deathstar.glb': '/assets/deathstar-7.glb',
      },
      BODY_IDS,
    )
    expect(Object.keys(found.models).sort()).toEqual(['earth', 'mars', 'moon'])
    expect(found.models.earth).toBe('/assets/earth-1.gltf')
    expect(found.models.mars).toBe('/assets/mars-6.glb')
    expect(found.ignored).toEqual(['deathstar.glb'])
    // .gltf가 부르는 .bin·이미지는 파일 이름으로 찾음 (빌드 뒤에는 이름에 해시가 붙어 상대 경로가 맞지 않음)
    expect(found.resources['earth.bin']).toBe('/assets/earth-2.bin')
    expect(found.resources['earth_day.jpg']).toBe('/assets/earth_day-3.jpg')
  })

  it('천체가 아닌 효과 모델(블랙홀)도 이름으로 고른다', () => {
    const found = findBodyModels(
      {
        '/models/bodies/blackhole.glb': '/assets/blackhole-1.glb',
        '/models/bodies/moon.glb': '/assets/moon-2.glb',
      },
      [...BODY_IDS, ...EXTRA_MODEL_IDS],
    )
    expect(found.models.blackhole).toBe('/assets/blackhole-1.glb')
    expect(found.ignored).toEqual([])
  })

  it('폴더에 넣은 모델마다 sources.json에 제목·작가·라이선스·주소가 있다', () => {
    const { models } = findBodyModels(BODY_FILES, [
      ...BODY_IDS,
      ...EXTRA_MODEL_IDS,
    ])
    for (const id of Object.keys(models)) {
      const source = BODY_SOURCES.find((s) => s.id === id)
      for (const field of ['title', 'author', 'license', 'url'] as const)
        expect(source?.[field], `${id} ${field}`).toBeTruthy()
    }
  })
})
