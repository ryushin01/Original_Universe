/**
 * 천체 3D 모델 폴더(저장소 맨 위 `models/bodies/`)를 읽습니다. 사용법은 docs/3d-models.md.
 *
 * `<천체 id>.glb` 또는 `<천체 id>.gltf`(+ 부르는 .bin·이미지)를 넣으면, Vite의 import.meta.glob이 개발 서버와 빌드에서
 * 폴더를 바로 읽어 파일 주소를 넘겨 줍니다(목록 등록이나 명령 없이). 빌드하면 assets/에 해시 이름으로 들어가
 * 서비스 워커가 미리 받으므로 오프라인에서도 보입니다. 출처는 같은 폴더의 sources.json에 적습니다.
 */

/** 천체는 아니지만 같은 폴더에서 이름으로 찾는 효과 모델 (blackhole: 블랙홀 그림 대신 모델 그대로 그림) */
export const EXTRA_MODEL_IDS = ['blackhole'] as const

/** 폴더의 모델·자원 파일 → 주소 (`?url`: 파일 내용이 아니라 받을 주소만) */
export const BODY_FILES: Record<string, string> = import.meta.glob(
  '/models/bodies/**/*.{glb,gltf,bin,png,jpg,jpeg,webp,ktx2}',
  { query: '?url', import: 'default', eager: true },
)

/** sources.json 한 줄: 출처(필수)와 돌려 놓기·고리 남기기(선택) */
export interface BodySource {
  id: string
  title?: string
  author?: string
  license?: string
  url?: string
  /** 세로축·가로축으로 돌릴 각도 (도, 기본 0) */
  turn?: number
  tilt?: number
  /** 고리처럼 납작한 부분을 남길지 (기본 false: 장면이 고리를 따로 그림) */
  keepRings?: boolean
}

// sources.json이 없어도 되도록 glob으로 읽음 (있으면 한 개)
const sourceFiles: Record<string, { bodies?: BodySource[] }> = import.meta.glob(
  '/models/bodies/sources.json',
  { import: 'default', eager: true },
)
export const BODY_SOURCES: BodySource[] =
  Object.values(sourceFiles)[0]?.bodies ?? []

const MODEL = /\/([^/]+)\.(glb|gltf)$/

/**
 * 폴더 파일에서 이름별 모델을 고름: 이름이 ids(천체 id·효과 모델 이름)에 있는 .glb·.gltf(같은 이름이면 .glb), 그 밖의 이름은 건너뜀.
 * resources는 .gltf가 부르는 .bin·이미지를 파일 이름으로 찾는 표 (빌드 뒤에는 해시 이름이라 상대 경로로는 못 찾음)
 */
export function findBodyModels<Id extends string>(
  files: Record<string, string>,
  ids: readonly Id[],
) {
  const known = new Set<string>(ids)
  // 아는 이름인지 확인하며 타입도 좁힘 (as 단언 대신)
  const isBodyId = (name: string): name is Id => known.has(name)
  const models: Partial<Record<Id, string>> = {}
  const ignored: string[] = []
  const resources: Record<string, string> = {}
  for (const [path, url] of Object.entries(files).sort()) {
    const name = path.slice(path.lastIndexOf('/') + 1)
    resources[name] = url
    const match = MODEL.exec(path)
    if (!match || path.split('/').length !== 4) continue
    const [, id, ext] = match
    if (!id || !isBodyId(id)) {
      ignored.push(name)
      continue
    }
    // 같은 천체에 .glb와 .gltf가 함께 있으면 한 파일로 묶인 .glb를 씀
    if (ext === 'glb' || !models[id]) models[id] = url
  }
  return { models, ignored, resources }
}
