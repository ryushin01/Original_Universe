/**
 * 브라우저 저장소(localStorage)의 키 이름을 바꿀 때 쓰는 도우미입니다.
 */
/**
 * 옛 키에 저장된 값을 새 키로 옮기고 옛 키를 지웁니다. 새 키에 이미 값이 있으면 새 값을 그대로 둡니다.
 * 프로젝트 이름을 바꾼 뒤(Universe Simulator → Original Universe)에도 저장 목록·언어 설정을 이어 쓰려고 씁니다.
 * 저장소를 쓸 수 없거나(사생활 보호 모드 등) 새 키에 쓰지 못하면 옛 값을 지우지 않습니다.
 */
export function moveStorageKey(
  // Pick<타입, 키>는 그 타입에서 필요한 것만 고른 타입입니다. 테스트에서 가짜 저장소를 넘기기 쉬워집니다
  storage: Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>,
  from: string,
  to: string,
) {
  // localStorage는 접근만 해도 예외가 날 수 있어(쿠키 차단 등) try로 감쌉니다
  try {
    // 옛 키의 값 (없으면 null)
    const old = storage.getItem(from)
    // 옮길 것이 없음
    if (old === null) return
    // 새 키가 비어 있을 때만 옮김 (이미 쓰고 있는 새 값을 덮어쓰지 않음)
    if (storage.getItem(to) === null) storage.setItem(to, old)
    // 옮긴 뒤 옛 키를 지움
    storage.removeItem(from)
  } catch {
    // 옮기지 못하면 옛 값을 그대로 둡니다 (catch 뒤의 (error)는 쓰지 않으면 생략할 수 있음)
  }
}
