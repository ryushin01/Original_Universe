/**
 * `Object.keys`의 타입을 키 이름 그대로 돌려줍니다.
 * 표 객체(`Record<종류, 자료>`)의 키를 돌 때 `as 종류[]` 단언을 되풀이하지 않으려고 씁니다.
 */
export const keysOf = <T extends object>(object: T) =>
  Object.keys(object) as Array<Extract<keyof T, string>>

/** 두 배열의 길이와 같은 자리의 값이 모두 같은지 (`createMemo`의 `equals`에 씀) */
export const sameList = <T>(a: readonly T[], b: readonly T[]) =>
  a.length === b.length && a.every((value, index) => value === b[index])
