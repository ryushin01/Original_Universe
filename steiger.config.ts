/**
 * Steiger 설정: Feature-Sliced Design 규칙(층 순서 app → pages → shared, 슬라이스 공개 API 등)을 검사합니다 (pnpm lint:fsd).
 */
import { defineConfig } from 'steiger'
import fsd from '@feature-sliced/steiger-plugin'

export default defineConfig([...fsd.configs.recommended])
