/**
 * 클래스 이름을 조건에 따라 이어 붙이는 작은 도우미입니다.
 * 예: cn('tab', selected && 'on') → 선택됐으면 'tab on', 아니면 'tab'
 */
/** 참인 클래스 이름만 공백으로 이어 붙입니다 */
export function cn(
  // ...은 나머지 매개변수: 인자를 몇 개 넘기든 배열 하나로 받습니다.
  // `조건 && '이름'`은 조건이 거짓이면 false가 되므로 false·null·undefined도 받게 해 둡니다
  ...classes: Array<string | false | null | undefined>
): string {
  // filter(Boolean)은 거짓 같은 값(false, null, undefined, '')을 걸러 냅니다. 남은 것을 공백으로 잇습니다
  return classes.filter(Boolean).join(' ')
}
