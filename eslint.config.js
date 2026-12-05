// @ts-check
import js from '@eslint/js'
import { defineConfig, globalIgnores } from 'eslint/config'
import tseslint from 'typescript-eslint'
import solid from 'eslint-plugin-solid/configs/typescript'
import jsxA11y from 'eslint-plugin-jsx-a11y'
import globals from 'globals'

export default defineConfig([
  globalIgnores([
    'dist/**',
    'storybook-static/**',
    'playwright-report/**',
    'test-results/**',
    'lhci-report/**',
    '.lighthouseci/**',
    'coverage/**',
    'public/**',
  ]),
  js.configs.recommended,
  tseslint.configs.recommended,
  { files: ['**/*.{ts,tsx}'], ...solid },
  {
    files: ['**/*.tsx'],
    ...jsxA11y.flatConfigs.recommended,
    rules: {
      ...jsxA11y.flatConfigs.recommended.rules,
      // 가로로 스크롤되는 표 영역은 키보드로 스크롤할 수 있게 이름을 가진 region에 tabIndex={0}을 줍니다.
      // 3D 장면 조작 영역(role="group")은 키보드(화살표·+/-)로 조작하므로 초점과 키 입력을 받습니다.
      'jsx-a11y/no-noninteractive-tabindex': [
        'error',
        { tags: [], roles: ['tabpanel', 'region', 'group'] },
      ],
    },
  },
  {
    // 3D 장면 조작 영역(div role="group")은 화살표·+/- 키를 직접 받습니다. 이 파일의 div에만 onKeyDown을 허용합니다.
    files: ['src/pages/universe/ui/viewport/Viewport.tsx'],
    rules: {
      'jsx-a11y/no-noninteractive-element-interactions': [
        'error',
        {
          ...jsxA11y.flatConfigs.recommended.rules[
            'jsx-a11y/no-noninteractive-element-interactions'
          ][1],
          div: ['onKeyDown'],
        },
      ],
    },
  },
  {
    languageOptions: { globals: { ...globals.browser, ...globals.node } },
    rules: {
      '@typescript-eslint/no-unused-vars': [
        'error',
        { argsIgnorePattern: '^_', varsIgnorePattern: '^_' },
      ],
    },
  },
])
