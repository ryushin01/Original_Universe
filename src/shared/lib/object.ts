/**
 * 객체와 배열을 다루는 작은 도우미입니다.
 */
/**
 * `Object.keys`의 결과 타입을 키 이름 그대로 돌려줍니다.
 * Object.keys는 타입이 늘 string[]이라, 표 객체(`Record<종류, 자료>`)의 키를 돌 때마다 `as 종류[]` 단언이 필요합니다.
 * 그 단언을 이 함수 한 곳에만 두려고 만들었습니다. <T extends object>는 "객체라면 어떤 타입이든"이라는 제네릭입니다.
 */
export const keysOf = <T extends object>(object: T) =>
  Object.keys(object) as Array<Extract<keyof T, string>>

/**
 * 두 배열의 길이와 같은 자리의 값이 모두 같은지 봅니다.
 * Solid의 `createMemo`에 `equals`로 넘기면, 내용이 같은 새 배열이 와도 "바뀌지 않았다"고 보아 화면을 다시 그리지 않습니다.
 */
export const sameList = <T>(a: readonly T[], b: readonly T[]) =>
  a.length === b.length && a.every((value, index) => value === b[index])
