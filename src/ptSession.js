// PT 예약 회차("n/총횟수") 계산과, 새 예약이 어느 계약(계약 갱신 이력 중 어느 것)에 속해야
// 하는지를 정하는 공용 로직입니다. PT 시간표(PT.jsx)와 PT 운동일지(PTDiary.jsx — 회원 카톡
// 발송용 회차 계산)에서 똑같은 로직을 써야, 같은 회원·같은 세션에 대해 두 화면이 서로 다른
// 숫자를 보여주는 일이 없습니다.
//
// 정책: 회차는 날짜 구간이 아니라 "순차 소진(FIFO)" 기준입니다 — 같은 종목(하프/일반)의
// 계약이 여러 개면, 아직 다 안 쓴 가장 오래된 계약부터 채우고, 그 계약을 다 써야 다음 계약으로
// 넘어갑니다. 이 원칙이 왜 필요한지는 memory(pt-session-count-sequential-not-date-based)를
// 참고하세요.

export function dateKeyToDate(k) { const p = k.split('-'); return new Date(+p[0], +p[1]-1, +p[2]) }

// 회원의 현재(가장 최근) 계약 id.
export function currentContractIdOf(mem) {
  return (mem.contracts && mem.contracts.length) ? mem.contracts[mem.contracts.length-1].id : null
}

// 새 예약이 그 종목(하프/일반)의 어느 계약에 속해야 하는지 고릅니다. pts는 이 트레이너의 전체
// 예약 목록, extraPts는 같은 배치 작업(지난주 복사 등) 중 아직 pts에는 없지만 이미 배정하기로
// 확정된 예약들입니다.
export function contractIdForType(mem, type, pts, extraPts = []) {
  const contractsOfType = (mem.contracts || []).filter(c => c.product.type === type)
  if (!contractsOfType.length) return currentContractIdOf(mem)
  for (const c of contractsOfType) {
    const usedCount = pts.concat(extraPts).filter(p => p.m === mem.name && p.contractId === c.id).length
    if (usedCount < (c.count ?? c.product.count)) return c.id
  }
  return contractsOfType[contractsOfType.length-1].id
}

// 이 회원의 "대상 계약"에 속하는 예약만 날짜·시간 순으로 정렬했을 때 몇 번째 회차인지 계산합니다.
// targetContractId를 안 넘기면 회원의 현재(최신) 계약 기준으로 계산합니다. contractId가 없는
// 예전 예약은 계약 시작일 이후 날짜인지로 대략 구분합니다(완벽하진 않지만 레거시 데이터 호환용).
export function computeSessionNumber(mem, dateKey, hour, pts, extraPts = [], targetContractId) {
  if (!mem) return null
  const contractId = targetContractId ?? currentContractIdOf(mem)
  const targetContract = (mem.contracts || []).find(c => c.id === contractId)
  const total = targetContract ? (targetContract.count ?? targetContract.product.count) : (mem.count ?? mem.product.count)
  const rawStart = targetContract ? targetContract.start : mem.start
  const memberStart = rawStart instanceof Date ? rawStart : new Date(rawStart)
  const existingSlots = pts.concat(extraPts).filter(p => {
    if (p.m !== mem.name) return false
    if (contractId && p.contractId) return p.contractId === contractId
    if (p.contractId) return false
    return dateKeyToDate(p.dateKey) >= memberStart
  })
  const already = existingSlots.some(s => s.dateKey === dateKey && s.hour === hour)
  const slots = (already ? existingSlots : existingSlots.concat([{dateKey, hour}])).slice().sort((a, b) => {
    const da = dateKeyToDate(a.dateKey), db = dateKeyToDate(b.dateKey)
    return da - db || a.hour.localeCompare(b.hour)
  })
  const pos = slots.findIndex(s => s.dateKey === dateKey && s.hour === hour) + 1
  return {n: pos, total, contractId, targetContract}
}

// 운동일지(실제로 그 세션을 진행했다는 기록)를 바탕으로 각 일지가 그 회원의 어느 계약 몇 회차에
// 해당하는지 순차 소진(FIFO)으로 시뮬레이션합니다. PT 시간표에 예약을 안 잡아도(트레이너가 바로
// 운동일지만 쓰는 경우가 실제로 많습니다) 똑같이 계산할 수 있어야 해서, 위 computeSessionNumber
// (PT 시간표 예약 기준)와 별도로 운동일지 자체의 날짜만으로 계산하는 버전입니다.
// sortedLogs: 그 회원의 로그 배열, 날짜 오름차순 정렬(각 항목은 최소 {id, date} 보유).
// 반환값: {로그id: {n, total, contract}} 맵.
export function simulateLogContracts(mem, sortedLogs) {
  const contracts = mem.contracts || []
  const result = {}
  if (!contracts.length) {
    const total = mem.count ?? mem.product?.count
    sortedLogs.forEach((log, i) => { result[log.id] = {n: i+1, total, contract: null} })
    return result
  }
  let ci = 0, used = 0
  for (const log of sortedLogs) {
    while (ci < contracts.length-1 && used >= (contracts[ci].count ?? contracts[ci].product.count)) { ci++; used = 0 }
    const contract = contracts[ci]
    used++
    result[log.id] = {n: used, total: contract.count ?? contract.product.count, contract}
  }
  return result
}
