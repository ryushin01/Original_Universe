/**
 * 천체 3D 모델 목록 (`pnpm bodies`가 만든 파일, 손으로 고치지 않음).
 * 원본은 scripts/bodies/<천체>.glb, 출처는 scripts/bodies/sources.json에 있습니다.
 * texture: 모델 텍스처가 있는지(public/models/bodies/<천체>.webp), turn·tilt: 돌려 놓을 각(도)
 */
import type { BodyId } from '../../../model/solar/bodies'

export interface BodyModelSpec {
  texture: boolean
  turn: number
  tilt: number
}

export const BODY_MODELS: Partial<Record<BodyId, BodyModelSpec>> = {}
