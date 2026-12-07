/**
 * Stylelint 설정: CSS 모듈의 클래스 이름은 camelCase, 표준 규칙을 따릅니다 (pnpm lint:css).
 */
export default {
  extends: ['stylelint-config-standard'],
  rules: {
    // CSS 모듈 클래스는 이 저장소의 기존 이름 관례인 camelCase를 씁니다.
    'selector-class-pattern': [
      '^[a-z][a-zA-Z0-9]*(-[a-z0-9]+)*$',
      {
        message: (name) =>
          `클래스 "${name}"는 camelCase(또는 소문자 kebab-case)여야 합니다.`,
      },
    ],
  },
  // 상태 수식 규칙(`.introOn .stage`, `.loading .brand`)이 기본 규칙보다 앞에 있는 구조라, 순서를 옮기면 덮어쓰기 결과가 바뀔 수 있어 끕니다.
  overrides: [
    { files: ['src/**/*.css'], rules: { 'no-descending-specificity': null } },
  ],
  ignoreFiles: [
    'dist/**',
    'storybook-static/**',
    'coverage/**',
    'public/**',
    'playwright-report/**',
    'test-results/**',
    'lhci-report/**',
    '.lighthouseci/**',
    'src/app/styles/fonts/**',
  ],
}
