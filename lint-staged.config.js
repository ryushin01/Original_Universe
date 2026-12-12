// 커밋할 때 바뀐 파일에만 ESLint·Stylelint(--fix)와 Prettier를 돌린다.
// --no-warn-ignored: ESLint 제외 대상(public/sw.js 등)을 넘겨받아도 "무시한 파일" 경고로 커밋이 막히지 않게
export default {
  '*.{ts,tsx,js,mjs,cjs}': [
    'eslint --fix --max-warnings 0 --no-warn-ignored',
    'prettier --write',
  ],
  '*.css': ['stylelint --fix', 'prettier --write'],
  '*.{json,yml,yaml}': ['prettier --write'],
}
