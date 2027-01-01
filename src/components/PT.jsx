import {useState, useEffect, Fragment} from 'react'
import {useSyncedState} from '../useSyncedState.js'
import {TODAY, TRAINERS, PT_DATA, PT_MEMBERS_INIT, DAYS, ML, FIXED_PT_STORE_KEY, FIXED_PT_INIT, VAC_DATA} from '../data.js'
import {getPtHoursSettings, subscribePtHoursSettings, buildHourSlots} from '../ptHoursSettings.js'
import {dateKeyToDate, contractIdForType as contractIdForTypeShared, computeSessionNumber as computeSessionNumberShared} from '../ptSession.js'

function emptyForm() {
  return {m:'', type:'full', label:'', color:'grey', slots:1}
}

// 개인 일정은 하나의 블록(30분 단위 여러 칸)이 같은 groupId를 공유하는 여러 슬롯 레코드로 저장됩니다.
// (이 기능 이전에 저장된, groupId가 없는 옛날 1칸짜리 레코드는 각자 자기 자신만의 블록으로 취급합니다.)
function personalGroupId(booking) { return booking.groupId || `${booking.dateKey}_${booking.hour}` }

// 개인 일정 배경색 팔레트. 한 줄에 다 들어가도록 핵심 색상 위주로 적게 구성.
const PERSONAL_COLORS = [
  {key:'grey', swatch:'#8A8A8A', bg:'#EFEFEF', border:'#8A8A8A', text:'#444'},
  {key:'red', swatch:'var(--red)', bg:'var(--red-light)', border:'var(--red)', text:'var(--red)'},
  {key:'orange', swatch:'var(--orange)', bg:'var(--orange-light)', border:'var(--orange)', text:'var(--orange)'},
  {key:'yellow', swatch:'var(--amber)', bg:'var(--amber-light)', border:'var(--amber)', text:'var(--amber)'},
  {key:'green', swatch:'var(--green)', bg:'var(--green-light)', border:'var(--green)', text:'var(--green-dark)'},
  {key:'blue', swatch:'var(--blue)', bg:'var(--blue-light)', border:'var(--blue)', text:'var(--blue-dark)'},
  {key:'purple', swatch:'var(--purple)', bg:'var(--purple-light)', border:'var(--purple)', text:'var(--purple-dark)'},
  {key:'pink', swatch:'var(--pink)', bg:'var(--pink-light)', border:'var(--pink)', text:'#712B13'},
]
const personalColorOf = key => PERSONAL_COLORS.find(c=>c.key===key) || PERSONAL_COLORS[0]

function toKey(d){return `${d.getFullYear()}-${d.getMonth()+1}-${d.getDate()}`}
function mondayOf(d){
  const dow=d.getDay(); const diff=dow===0?-6:1-dow
  const r=new Date(d.getFullYear(),d.getMonth(),d.getDate()); r.setDate(r.getDate()+diff); return r
}

export default function PT({role, myTrainer, onOpenDiary}) {
  const isOwner = role==='원장님'
  const [trainer, setTrainer] = useState('정우')
  const effectiveTrainer = isOwner ? trainer : myTrainer
  const [offset, setOffset] = useState(0)
  const [ptData, setPtData] = useSyncedState('nowgym-pt-schedule', PT_DATA)
  const [members] = useSyncedState('nowgym-pt-members', PT_MEMBERS_INIT)
  const [vacData] = useSyncedState('nowgym-vacations', VAC_DATA)
  const vacSetForTrainer = new Set(vacData[effectiveTrainer]||[])
  const [hoursSettings, setHoursSettings] = useState(getPtHoursSettings())
  useEffect(() => subscribePtHoursSettings(setHoursSettings), [])
  const myHours = hoursSettings[effectiveTrainer] || {start:'09:00', end:'19:00'}
  const PT_HOURS = buildHourSlots(myHours.start, myHours.end)
  const [modal, setModal] = useState(null)
  const [form, setForm] = useState(emptyForm())
  const [entryKind, setEntryKind] = useState('pt')
  const [memberPickerOpen, setMemberPickerOpen] = useState(false)
  const [fixedData, setFixedData] = useSyncedState(FIXED_PT_STORE_KEY, FIXED_PT_INIT)
  const [fixedModal, setFixedModal] = useState(null)
  const [fixedOpen, setFixedOpen] = useState(false)
  const [fixedForm, setFixedForm] = useState({m:'', type:'full'})
  const pts = (ptData[effectiveTrainer]||[]).filter(p=>typeof p.dateKey==='string')
  const myMembers = members.filter(m=>m.trainer===effectiveTrainer).sort((a,b)=>a.name.localeCompare(b.name,'ko'))
  const selectedMember = myMembers.find(m=>m.name===form.m)
  // 회원이 하프PT·일반PT 계약을 둘 다 가지고 있으면(예: 재등록하면서 종목을 바꾸지 않고 추가로 등록) 둘 다 선택 가능해야 합니다.
  const latestContractOfType = (mem, type) => {
    const list = mem.contracts || []
    for (let i=list.length-1;i>=0;i--) if (list[i].product.type===type) return list[i]
    return null
  }
  // 새 예약이 그 종목(하프/일반)의 어느 계약에 속해야 하는지 고릅니다(순차 소진/FIFO). 실제 로직은
  // PTDiary.jsx(회원 카톡 발송 회차 계산)와 공유하는 ptSession.js에 있습니다 — 두 화면이 같은
  // 회원·세션에 대해 다른 숫자를 보여주지 않도록 하나로 통일합니다.
  const contractIdForType = (mem, type, extraPts=[]) => contractIdForTypeShared(mem, type, pts, extraPts)
  const allowedTypes = selectedMember ? {
    half: !!latestContractOfType(selectedMember,'half'),
    full: !!latestContractOfType(selectedMember,'full'),
  } : {half:true, full:true}
  const fixedSelectedMember = myMembers.find(m=>m.name===fixedForm.m)
  const fixedAllowedTypes = fixedSelectedMember ? {
    half: !!latestContractOfType(fixedSelectedMember,'half'),
    full: !!latestContractOfType(fixedSelectedMember,'full'),
  } : {half:true, full:true}
  const lookup = {}
  pts.forEach(p=>{if(!lookup[p.dateKey])lookup[p.dateKey]={};lookup[p.dateKey][p.hour]=p})
  const fixedEntries = fixedData[effectiveTrainer]||[]
  const fixedLookup = {}
  fixedEntries.forEach(p=>{if(!fixedLookup[p.dow])fixedLookup[p.dow]={};fixedLookup[p.dow][p.hour]=p})
  const getMonday = (off) => {
    const d=mondayOf(TODAY); d.setDate(d.getDate()+off*7); return d
  }
  const mon = getMonday(offset)
  const sun = new Date(mon); sun.setDate(sun.getDate()+6)
  const todayDow = (()=>{const d=TODAY.getDay();return d===0?6:d-1})()

  const thisWeekMon = mondayOf(TODAY)
  const weekDateKeys = new Set(Array.from({length:7},(_,i)=>{const d=new Date(thisWeekMon); d.setDate(d.getDate()+i); return toKey(d)}))
  const half = pts.filter(p=>p.type==='half' && weekDateKeys.has(p.dateKey)).length
  const full = pts.filter(p=>p.type==='full' && weekDateKeys.has(p.dateKey)).length

  const monthStats = (() => {
    const inMonth = p => { const dt=dateKeyToDate(p.dateKey); return dt.getFullYear()===TODAY.getFullYear() && dt.getMonth()===TODAY.getMonth() }
    const mHalf = pts.filter(p=>p.type==='half' && inMonth(p)).length
    const mFull = pts.filter(p=>p.type==='full' && inMonth(p)).length
    return {mHalf, mFull}
  })()

  // 예약이 있는 달마다 하프PT·일반PT 횟수, 총 횟수, 총 시간(하프 30분·일반 50분 기준)을 집계합니다. 최근 달이 먼저 나오도록 정렬.
  const monthlyBreakdown = (() => {
    const map = {}
    pts.forEach(p => {
      const dt = dateKeyToDate(p.dateKey)
      const key = `${dt.getFullYear()}-${String(dt.getMonth()+1).padStart(2,'0')}`
      if (!map[key]) map[key] = {half:0, full:0}
      if (p.type==='half'||p.type==='full') map[key][p.type]++
    })
    return Object.keys(map).sort().reverse().map(key => {
      const [y,m] = key.split('-')
      const {half:h, full:f} = map[key]
      return {key, y:+y, m:+m, half:h, full:f, total:h+f, hours: Math.round((h*30+f*60)/60*10)/10}
    })
  })()

  // 이 회원의 "대상 계약"에 속하는 예약만 날짜·시간 순으로 정렬했을 때 몇 번째 회차인지 계산합니다.
  // 실제 로직은 ptSession.js를 공유해서 씁니다(위 contractIdForType과 같은 이유).
  const computeSessionNumber = (memberName, dateKey, hour, extraPts=[], targetContractId) => {
    const mem = members.find(x=>x.name===memberName && x.trainer===effectiveTrainer)
    return computeSessionNumberShared(mem, dateKey, hour, pts, extraPts, targetContractId)
  }

  const sessionCount = (booking) => {
    const sc = computeSessionNumber(booking.m, booking.dateKey, booking.hour, [], booking.contractId)
    if (!sc) return null
    return {n: Math.min(sc.n, sc.total), total: sc.total}
  }

  const nextSlotOf = (hour) => {
    const idx = PT_HOURS.indexOf(hour)
    return idx>=0 ? PT_HOURS[idx+1] : undefined
  }

  // 이 슬롯을 덮고 있는 예약을 찾는다 (본인 시작 슬롯이거나, 직전 슬롯에서 시작한 일반PT의 두번째
  // 칸이거나, 여러 칸짜리 개인 일정 블록의 이어지는 칸). 개인 일정은 블록에 속한 칸마다 각자 레코드를
  // 갖고 있어서(각 레코드의 isStart로 시작 칸인지 구분) 직접 조회로 바로 찾을 수 있습니다.
  const coveringOf = (dateKey, hour) => {
    const direct = lookup[dateKey] && lookup[dateKey][hour]
    if (direct) {
      if (direct.type==='personal') return {booking: direct, isStart: direct.groupId ? !!direct.isStart : true}
      return {booking: direct, isStart: true}
    }
    const idx = PT_HOURS.indexOf(hour)
    const prevHour = idx>0 ? PT_HOURS[idx-1] : undefined
    const prevBooking = prevHour && lookup[dateKey] && lookup[dateKey][prevHour]
    if (prevBooking && prevBooking.type==='full') return {booking: prevBooking, isStart: false}
    return null
  }

  // 고정 시간표(요일 기준 템플릿)용 coveringOf. 계약·회차 추적 없이 회원·종류만 가진 단순한 참고용입니다.
  const fixedCoveringOf = (dow, hour) => {
    const direct = fixedLookup[dow] && fixedLookup[dow][hour]
    if (direct) return {booking: direct, isStart: true}
    const idx = PT_HOURS.indexOf(hour)
    const prevHour = idx>0 ? PT_HOURS[idx-1] : undefined
    const prevBooking = prevHour && fixedLookup[dow] && fixedLookup[dow][prevHour]
    if (prevBooking && prevBooking.type==='full') return {booking: prevBooking, isStart: false}
    return null
  }
  const openFixedCell = (dow, hour) => {
    const covering = fixedCoveringOf(dow, hour)
    if (covering && !covering.isStart) return
    const existing = covering?.booking
    setFixedForm(existing ? {m:existing.m, type:existing.type} : {m:'', type:'full'})
    setMemberPickerOpen(false)
    setFixedModal({dow, hour, existing: !!existing})
  }
  const saveFixed = () => {
    if (!fixedForm.m.trim()) { alert('회원을 선택해주세요'); return }
    if (fixedForm.type==='full') {
      const next = nextSlotOf(fixedModal.hour)
      if (!next) { alert('마지막 시간대에는 일반PT(50분)를 등록할 수 없어요.'); return }
      const nextBooking = fixedLookup[fixedModal.dow] && fixedLookup[fixedModal.dow][next]
      if (nextBooking) { alert(`${next}에 이미 다른 고정 일정이 있어서 일반PT를 등록할 수 없어요.`); return }
    }
    setFixedData(fd => {
      const list = (fd[effectiveTrainer]||[]).filter(p => !(p.dow===fixedModal.dow && p.hour===fixedModal.hour))
      list.push({dow:fixedModal.dow, hour:fixedModal.hour, type:fixedForm.type, m:fixedForm.m.trim()})
      return {...fd, [effectiveTrainer]: list}
    })
    setFixedModal(null)
  }
  const removeFixed = () => {
    setFixedData(fd => ({...fd, [effectiveTrainer]: (fd[effectiveTrainer]||[]).filter(p => !(p.dow===fixedModal.dow && p.hour===fixedModal.hour))}))
    setFixedModal(null)
  }

  // 이 groupId를 가진 개인 일정 블록이 몇 칸(30분 단위)인지.
  const personalBlockSlotCount = (gid) => (ptData[effectiveTrainer]||[]).filter(p => p.type==='personal' && personalGroupId(p)===gid).length

  const openCell = (dateKey, hour, dt) => {
    const covering = coveringOf(dateKey, hour)
    if (covering && !covering.isStart) return // 이어지는 칸은 시작 칸에서만 수정
    const existing = covering?.booking
    const kind = existing?.type==='personal' ? 'personal' : 'pt'
    setEntryKind(kind)
    if (existing && kind==='personal') {
      setForm({...emptyForm(), label:existing.label||'', color:existing.color||'grey', slots: personalBlockSlotCount(personalGroupId(existing))||1})
    } else {
      setForm(existing ? {m:existing.m, type:existing.type, label:''} : emptyForm())
    }
    setMemberPickerOpen(false)
    setModal({dateKey, hour, y:dt.getFullYear(), m:dt.getMonth(), d:dt.getDate(), dow:(dt.getDay()===0?6:dt.getDay()-1), existing: !!existing})
  }

  // 개인 일정은 PT회원·PT종류 없이 자유 메모만 가진 블록입니다. 다른 트레이너는 애초에 자기
  // 시간표만 볼 수 있어서(effectiveTrainer가 본인으로 고정) 원장님과 본인만 보게 됩니다.
  // 30분보다 긴 블록은 같은 groupId를 공유하는 연속된 슬롯 레코드 여러 개로 저장합니다.
  const savePersonalEntry = () => {
    if (!form.label.trim()) { alert('내용을 입력해주세요'); return }
    const slotCount = form.slots || 1
    const hours = [modal.hour]
    let h = modal.hour
    for (let i=1;i<slotCount;i++) {
      const next = nextSlotOf(h)
      if (!next) { alert(`선택한 시간(${slotCount*30}분)이 운영시간을 벗어나서 등록할 수 없어요.`); return }
      hours.push(next)
      h = next
    }
    const existingDirect = lookup[modal.dateKey] && lookup[modal.dateKey][modal.hour]
    const oldGroupId = existingDirect && existingDirect.type==='personal' ? personalGroupId(existingDirect) : null
    for (const hh of hours) {
      const cov = coveringOf(modal.dateKey, hh)
      if (cov && !(oldGroupId && cov.booking.type==='personal' && personalGroupId(cov.booking)===oldGroupId)) {
        alert(`${hh}에 이미 다른 일정이 있어서 등록할 수 없어요.`)
        return
      }
    }
    const groupId = oldGroupId || ('pg'+Date.now())
    setPtData(pd => {
      let list = pd[effectiveTrainer]||[]
      if (oldGroupId) list = list.filter(p => !(p.type==='personal' && personalGroupId(p)===oldGroupId))
      const newEntries = hours.map((hh,i)=>({dateKey: modal.dateKey, hour: hh, type:'personal', label: form.label.trim(), color: form.color||'grey', groupId, isStart: i===0}))
      return {...pd, [effectiveTrainer]: [...list, ...newEntries]}
    })
    setModal(null)
  }

  const saveBooking = () => {
    if (entryKind==='personal') { savePersonalEntry(); return }
    if (!form.m.trim()) { alert('회원을 선택해주세요'); return }
    if (form.type==='full') {
      const next = nextSlotOf(modal.hour)
      if (!next) { alert('마지막 시간대에는 일반PT(50분)를 등록할 수 없어요.'); return }
      const nextBooking = lookup[modal.dateKey] && lookup[modal.dateKey][next]
      if (nextBooking) { alert(`${next}에 이미 다른 예약이 있어서 일반PT를 등록할 수 없어요.`); return }
    }
    const memberName = form.m.trim()
    const mem = members.find(x=>x.name===memberName && x.trainer===effectiveTrainer)
    const existing = lookup[modal.dateKey] && lookup[modal.dateKey][modal.hour]
    const isNewAllocation = !(existing && existing.m===memberName)
    // 이미 잡혀있던 예약을 그대로 두고 저장만 다시 누르는 경우(종목 변경 등)에는 원래 배정된
    // 계약을 그대로 유지합니다. 그 사이에 회원이 재등록을 했어도, 예약은 "저장을 다시 누른
    // 시점"이 아니라 "실제로 그 예약이 잡혔던 시점"의 계약에 속해야 하기 때문입니다 — 그렇지
    // 않으면 재등록 후 기존 예약을 한 번만 다시 열어봐도 새 계약으로 슬쩍 넘어가 버립니다.
    const contractId = isNewAllocation
      ? (mem ? contractIdForType(mem, form.type) : null)
      : existing.contractId
    if (isNewAllocation) {
      const sc = computeSessionNumber(memberName, modal.dateKey, modal.hour, [], contractId)
      if (sc && sc.n > sc.total) {
        alert(`${memberName}님은 등록한 PT ${sc.total}회를 이미 모두 사용해서 더 등록할 수 없어요.`)
        return
      }
    }
    setPtData(pd => {
      const list = (pd[effectiveTrainer]||[]).filter(p => !(p.dateKey===modal.dateKey && p.hour===modal.hour))
      list.push({dateKey: modal.dateKey, hour: modal.hour, type: form.type, m: memberName, contractId})
      return {...pd, [effectiveTrainer]: list}
    })
    setModal(null)
  }

  const removeBooking = () => {
    const existing = lookup[modal.dateKey] && lookup[modal.dateKey][modal.hour]
    if (existing && existing.type==='personal') {
      const gid = personalGroupId(existing)
      setPtData(pd => ({...pd, [effectiveTrainer]: (pd[effectiveTrainer]||[]).filter(p => !(p.type==='personal' && personalGroupId(p)===gid))}))
      setModal(null)
      return
    }
    setPtData(pd => ({...pd, [effectiveTrainer]: (pd[effectiveTrainer]||[]).filter(p => !(p.dateKey===modal.dateKey && p.hour===modal.hour))}))
    setModal(null)
  }

  const copyLastWeek = () => {
    const prevMon = new Date(mon); prevMon.setDate(prevMon.getDate()-7)
    const prevSun = new Date(prevMon); prevSun.setDate(prevSun.getDate()+6)
    const prevKeys = Array.from({length:7},(_,i)=>{const d=new Date(prevMon); d.setDate(d.getDate()+i); return toKey(d)})
    const curKeys = Array.from({length:7},(_,i)=>{const d=new Date(mon); d.setDate(d.getDate()+i); return toKey(d)})
    const prevBookings = pts.filter(p=>prevKeys.includes(p.dateKey))
    if (!prevBookings.length) { alert(`${prevMon.getMonth()+1}월 ${prevMon.getDate()}일 – ${prevSun.getMonth()+1}월 ${prevSun.getDate()}일 주에는 예약이 없어요.`); return }
    if (!window.confirm(`${prevMon.getMonth()+1}월 ${prevMon.getDate()}일 주 예약 ${prevBookings.length}건을 이번에 보는 주로 복사할까요? 이미 등록된 시간대는 그대로 두고 빈 칸만 채워요. 등록한 PT 횟수를 이미 다 쓴 회원은 복사되지 않아요.`)) return
    const skippedNames = new Set()
    const sortedBookings = prevBookings.slice().sort((a,b)=>{
      const da=dateKeyToDate(a.dateKey), db=dateKeyToDate(b.dateKey)
      return da-db || a.hour.localeCompare(b.hour)
    })
    setPtData(pd => {
      const list = [...(pd[effectiveTrainer]||[])]
      const extraPts = []
      const groupIdMap = {} // 원래 블록의 groupId -> 복사된 주에서 새로 쓸 groupId (블록 전체를 한 묶음으로 유지)
      sortedBookings.forEach(p => {
        const idx = prevKeys.indexOf(p.dateKey)
        const newDateKey = curKeys[idx]
        if (list.some(x=>x.dateKey===newDateKey && x.hour===p.hour)) return
        if (p.type==='personal') {
          const oldGid = personalGroupId(p)
          if (!groupIdMap[oldGid]) groupIdMap[oldGid] = 'pg'+Date.now()+Math.random().toString(36).slice(2,6)
          list.push({dateKey:newDateKey, hour:p.hour, type:'personal', label:p.label, color:p.color, groupId:groupIdMap[oldGid], isStart: p.groupId ? !!p.isStart : true})
          return
        }
        const mem = members.find(x=>x.name===p.m && x.trainer===effectiveTrainer)
        const contractId = mem ? contractIdForType(mem, p.type, extraPts) : null
        const sc = computeSessionNumber(p.m, newDateKey, p.hour, extraPts, contractId)
        if (sc && sc.n > sc.total) { skippedNames.add(p.m); return }
        list.push({dateKey:newDateKey, hour:p.hour, type:p.type, m:p.m, contractId})
        extraPts.push({dateKey:newDateKey, hour:p.hour, type:p.type, m:p.m, contractId})
      })
      return {...pd, [effectiveTrainer]: list}
    })
    if (skippedNames.size) {
      alert(`${[...skippedNames].join(', ')}님은 등록한 PT 횟수를 이미 모두 사용해서 복사되지 않았어요. 재등록 후 다시 시도해주세요.`)
    }
  }

  const fillFromFixed = () => {
    if (!fixedEntries.length) { alert('등록된 고정 시간표가 없어요.'); return }
    if (!window.confirm(`고정 시간표 ${fixedEntries.length}건을 이번에 보는 주 빈 칸에 채울까요? 이미 등록된 시간대는 그대로 두고 빈 칸만 채워요. 등록한 PT 횟수를 이미 다 쓴 회원은 채워지지 않아요.`)) return
    const skippedNames = new Set()
    const sortedEntries = fixedEntries.slice().sort((a,b)=> a.dow-b.dow || a.hour.localeCompare(b.hour))
    setPtData(pd => {
      const list = [...(pd[effectiveTrainer]||[])]
      const extraPts = []
      sortedEntries.forEach(p => {
        const d = new Date(mon); d.setDate(d.getDate()+p.dow)
        const dateKey = toKey(d)
        if (list.some(x=>x.dateKey===dateKey && x.hour===p.hour)) return
        const mem = members.find(x=>x.name===p.m && x.trainer===effectiveTrainer)
        const contractId = mem ? contractIdForType(mem, p.type, extraPts) : null
        const sc = computeSessionNumber(p.m, dateKey, p.hour, extraPts, contractId)
        if (sc && sc.n > sc.total) { skippedNames.add(p.m); return }
        list.push({dateKey, hour:p.hour, type:p.type, m:p.m, contractId})
        extraPts.push({dateKey, hour:p.hour, type:p.type, m:p.m, contractId})
      })
      return {...pd, [effectiveTrainer]: list}
    })
    if (skippedNames.size) {
      alert(`${[...skippedNames].join(', ')}님은 등록한 PT 횟수를 이미 모두 사용해서 채워지지 않았어요.`)
    }
  }

  const weekRangeLabel = `${mon.getMonth()+1}월 ${mon.getDate()}일 – ${sun.getMonth()+1}월 ${sun.getDate()}일`
  const resetWeekSchedule = () => {
    if (!window.confirm(`${effectiveTrainer} 트레이너의 ${weekRangeLabel} 주 PT 시간표를 전부 삭제할까요? 되돌릴 수 없어요.`)) return
    const weekKeys = new Set(Array.from({length:7},(_,i)=>{const d=new Date(mon); d.setDate(d.getDate()+i); return toKey(d)}))
    setPtData(pd => ({...pd, [effectiveTrainer]: (pd[effectiveTrainer]||[]).filter(p => !weekKeys.has(p.dateKey))}))
  }

  const hourRows = PT_HOURS.filter(h=>h.endsWith(':00'))
  const dayColWidthPct = (100 - 6) / 7 / 2 // 라벨 6% 남기고 7일 x 2칸 균등 분할

  const cellStyle = (covering, dayIndex) => {
    if (!covering) return {border:'1px solid var(--border)',background:dayIndex%2===0?'var(--surface)':'var(--surface1)',cursor:'pointer',height:32,width:dayColWidthPct+'%'}
    if (covering.booking.type==='personal') {
      const c = personalColorOf(covering.booking.color)
      return {border:'1px solid '+c.border,background:c.bg,color:c.text,textAlign:'center',fontWeight:500,fontSize:10,cursor:covering.isStart?'pointer':'default',height:32,width:dayColWidthPct+'%'}
    }
    const isHalf = covering.booking.type==='half'
    return {border:'1px solid '+(isHalf?'#D4537E':'#378ADD'),background:isHalf?'#FBEAF0':'#E6F1FB',color:isHalf?'#712B13':'#042C53',textAlign:'center',fontWeight:500,fontSize:10,cursor:covering.isStart?'pointer':'default',height:32,width:dayColWidthPct+'%'}
  }
  const fixedCellStyle = (covering, dayIndex) => {
    if (!covering) return {border:'1px solid var(--border)',background:dayIndex%2===0?'var(--surface)':'var(--surface1)',cursor:'pointer',height:26,width:dayColWidthPct+'%'}
    const isHalf = covering.booking.type==='half'
    return {border:'1px solid '+(isHalf?'#D4537E':'#378ADD'),background:isHalf?'#FBEAF0':'#E6F1FB',color:isHalf?'#712B13':'#042C53',textAlign:'center',fontWeight:500,fontSize:10,cursor:covering.isStart?'pointer':'default',height:26,width:dayColWidthPct+'%'}
  }

  return (
    <div>
      {isOwner&&(
        <div style={{display:'flex',gap:8,marginBottom:16,flexWrap:'wrap'}}>
          {TRAINERS.map(t=>(
            <button key={t.name} className={`btn ${effectiveTrainer===t.name?'btn-g':'btn-outline'}`} onClick={()=>setTrainer(t.name)}>{t.name}</button>
          ))}
          <button className="btn btn-danger" style={{marginLeft:'auto'}} onClick={resetWeekSchedule}>{effectiveTrainer} {offset===0?'이번 주':weekRangeLabel+' 주'} 일정 삭제</button>
        </div>
      )}
      <div className="metric-grid" style={{gridTemplateColumns:'repeat(4,1fr)',marginBottom:16}}>
        <div className="metric"><div className="metric-label" style={{display:'flex',alignItems:'center',gap:5}}><span style={{width:9,height:9,borderRadius:'50%',background:'#D4537E',display:'inline-block'}}></span>하프PT</div><div className="metric-val">{half}회 <span style={{fontSize:13,fontWeight:400,color:'var(--text3)'}}>/ {monthStats.mHalf}회</span></div><div className="metric-sub">이번주 / 이번달</div></div>
        <div className="metric"><div className="metric-label" style={{display:'flex',alignItems:'center',gap:5}}><span style={{width:9,height:9,borderRadius:'50%',background:'#378ADD',display:'inline-block'}}></span>일반PT</div><div className="metric-val">{full}회 <span style={{fontSize:13,fontWeight:400,color:'var(--text3)'}}>/ {monthStats.mFull}회</span></div><div className="metric-sub">이번주 / 이번달</div></div>
        <div className="metric"><div className="metric-label">총 횟수</div><div className="metric-val">{half+full}회 <span style={{fontSize:13,fontWeight:400,color:'var(--text3)'}}>/ {monthStats.mHalf+monthStats.mFull}회</span></div><div className="metric-sub">이번주 / 이번달</div></div>
        <div className="metric"><div className="metric-label">총 시간</div><div className="metric-val">{Math.round((half*30+full*60)/60*10)/10}h <span style={{fontSize:13,fontWeight:400,color:'var(--text3)'}}>/ {Math.round((monthStats.mHalf*30+monthStats.mFull*60)/60*10)/10}h</span></div><div className="metric-sub">이번주 / 이번달</div></div>
      </div>
      <div className="card" style={{marginBottom:16}}>
        <div className="card-title" style={{cursor:'pointer',marginBottom:fixedOpen?14:0}} onClick={()=>setFixedOpen(o=>!o)}>
          <span>📌 고정 시간표 <span style={{fontSize:11,color:'var(--text3)',fontWeight:400}}>상담 때 정한 기본 요일·시간 (주차와 무관)</span></span>
          <span style={{fontSize:11,color:'var(--text3)'}}>{fixedOpen?'닫기 ▲':'펼치기 ▼'}</span>
        </div>
        {fixedOpen && (
        <div style={{overflowX:'auto'}}>
          <table style={{borderCollapse:'collapse',tableLayout:'fixed',width:'100%',minWidth:760,fontSize:11}}>
            <colgroup>
              <col style={{width:'6%'}}/>
              {DAYS.map((_,i)=>(<Fragment key={i}><col style={{width:dayColWidthPct+'%'}}/><col style={{width:dayColWidthPct+'%'}}/></Fragment>))}
            </colgroup>
            <thead>
              <tr>
                <th></th>
                {DAYS.map((d,i)=>(
                  <th key={i} colSpan={2} style={{padding:'3px 4px',textAlign:'center',color:'var(--text3)',fontWeight:500,borderLeft:'2px solid var(--border-strong)',background:i%2===0?'var(--surface)':'var(--surface1)'}}>{d}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {hourRows.map(h=>{
                const half30 = nextSlotOf(h)
                return (
                  <tr key={h}>
                    <td style={{border:'1px solid var(--border)',padding:'0 6px',background:'var(--surface1)',color:'var(--text3)',whiteSpace:'nowrap',height:26}}>{h}</td>
                    {DAYS.map((_,i)=>{
                      const cov0 = fixedCoveringOf(i,h)
                      const cov1 = half30 && half30.endsWith(':30') ? fixedCoveringOf(i,half30) : null
                      return (
                        <Fragment key={i}>
                          <td onClick={()=>openFixedCell(i,h)} style={{...fixedCellStyle(cov0,i), borderLeft:'2px solid var(--border-strong)'}}>
                            {cov0&&cov0.isStart?<>{cov0.booking.type==='half'?'하프':'PT'} {cov0.booking.m.slice(0,3)}</>:null}
                          </td>
                          {half30&&half30.endsWith(':30') ? (
                            <td onClick={()=>openFixedCell(i,half30)} style={fixedCellStyle(cov1,i)}>
                              {cov1&&cov1.isStart?<>{cov1.booking.type==='half'?'하프':'PT'} {cov1.booking.m.slice(0,3)}</>:null}
                            </td>
                          ) : <td style={{border:'1px solid var(--border)',background:i%2===0?'var(--surface)':'var(--surface1)',width:dayColWidthPct+'%'}}></td>}
                        </Fragment>
                      )
                    })}
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
        )}
      </div>
      <div className="card">
        <div className="cal-nav">
          <button className="cal-nav-btn" onClick={()=>setOffset(o=>o-1)}>◀</button>
          <span className="cal-nav-label">{mon.getMonth()+1}월 {mon.getDate()}일 – {sun.getMonth()+1}월 {sun.getDate()}일{offset===0?' (이번주)':''}</span>
          <button className="cal-nav-btn" onClick={()=>setOffset(o=>o+1)}>▶</button>
        </div>
        <div style={{display:'flex',gap:12,marginBottom:10,flexWrap:'wrap',alignItems:'center'}}>
          <button className="btn btn-outline" style={{padding:'6px 12px',fontSize:12}} onClick={copyLastWeek}>📋 지난주 그대로 복사</button>
          <button className="btn btn-outline" style={{padding:'6px 12px',fontSize:12}} onClick={fillFromFixed}>📌 고정 시간표대로 채우기</button>
          <div style={{display:'flex',alignItems:'center',gap:5,fontSize:12,color:'var(--text3)'}}><div style={{width:12,height:12,borderRadius:3,background:'#FBEAF0',border:'1.5px solid #D4537E'}}></div>하프PT 30분 (1칸)</div>
          <div style={{display:'flex',alignItems:'center',gap:5,fontSize:12,color:'var(--text3)'}}><div style={{width:12,height:12,borderRadius:3,background:'#E6F1FB',border:'1.5px solid #378ADD'}}></div>일반PT 50분 (2칸)</div>
          <div style={{display:'flex',alignItems:'center',gap:5,fontSize:12,color:'var(--text3)'}}><div style={{width:12,height:12,borderRadius:3,background:'#EFEFEF',border:'1.5px solid #8A8A8A'}}></div>개인 일정</div>
          <div style={{fontSize:11,color:'var(--text3)',marginLeft:'auto'}}>빈 칸 클릭 → 등록 · 예약 클릭 → 수정/삭제 (해당 날짜에만 등록돼요)</div>
        </div>
        <div style={{overflowX:'auto'}}>
          <table style={{borderCollapse:'collapse',tableLayout:'fixed',width:'100%',minWidth:760,fontSize:11}}>
            <colgroup>
              <col style={{width:'6%'}}/>
              {DAYS.map((_,i)=>(<Fragment key={i}><col style={{width:dayColWidthPct+'%'}}/><col style={{width:dayColWidthPct+'%'}}/></Fragment>))}
            </colgroup>
            <thead>
              <tr>
                <th style={{padding:'4px 6px',color:'var(--text3)',fontWeight:500}}></th>
                {DAYS.map((d,i)=>{
                  const dt=new Date(mon); dt.setDate(dt.getDate()+i)
                  const isTd=offset===0&&i===todayDow
                  const isVac=vacSetForTrainer.has(toKey(dt))
                  return <th key={i} colSpan={2} style={{padding:'4px 4px',textAlign:'center',color:isVac?'var(--red)':isTd?'var(--blue)':'var(--text3)',fontWeight:isVac?700:500,borderLeft:'2px solid var(--border-strong)',background:i%2===0?'var(--surface)':'var(--surface1)'}}>{isVac?'휴무':d}<br/><span style={{fontWeight:400,color:isVac?'var(--red)':'var(--text3)'}}>{dt.getDate()}</span></th>
                })}
              </tr>
              <tr>
                <th></th>
                {DAYS.map((_,i)=>(
                  <Fragment key={i}>
                    <th style={{fontWeight:400,color:'var(--text3)',fontSize:9,padding:'0 0 3px',borderLeft:'2px solid var(--border-strong)',background:i%2===0?'var(--surface)':'var(--surface1)'}}>:00</th>
                    <th style={{fontWeight:400,color:'var(--text3)',fontSize:9,padding:'0 0 3px',background:i%2===0?'var(--surface)':'var(--surface1)'}}>:30</th>
                  </Fragment>
                ))}
              </tr>
            </thead>
            <tbody>
              {hourRows.map(h=>{
                const half30 = nextSlotOf(h)
                return (
                  <tr key={h}>
                    <td style={{border:'1px solid var(--border)',padding:'0 6px',background:'var(--surface1)',color:'var(--text3)',whiteSpace:'nowrap',height:32}}>{h}</td>
                    {DAYS.map((_,i)=>{
                      const dt = new Date(mon); dt.setDate(dt.getDate()+i)
                      const dKey = toKey(dt)
                      const cov0 = coveringOf(dKey,h)
                      const cov1 = half30 && half30.endsWith(':30') ? coveringOf(dKey,half30) : null
                      return (
                        <Fragment key={i}>
                          <td onClick={()=>openCell(dKey,h,dt)} style={{...cellStyle(cov0,i), borderLeft:'2px solid var(--border-strong)'}}>
                            {cov0&&cov0.isStart?(()=>{
                              if (cov0.booking.type==='personal') return <>개인<br/>{cov0.booking.label.slice(0,6)}</>
                              const sc=sessionCount(cov0.booking);return <>{cov0.booking.type==='half'?'하프':'PT'}<br/>{cov0.booking.m.slice(0,3)}{sc?` ${sc.n}/${sc.total}`:''}</>
                            })():null}
                          </td>
                          {half30&&half30.endsWith(':30') ? (
                            <td onClick={()=>openCell(dKey,half30,dt)} style={cellStyle(cov1,i)}>
                              {cov1&&cov1.isStart?(()=>{
                                if (cov1.booking.type==='personal') return <>개인<br/>{cov1.booking.label.slice(0,6)}</>
                                const sc=sessionCount(cov1.booking);return <>{cov1.booking.type==='half'?'하프':'PT'}<br/>{cov1.booking.m.slice(0,3)}{sc?` ${sc.n}/${sc.total}`:''}</>
                              })():null}
                            </td>
                          ) : <td style={{border:'1px solid var(--border)',background:i%2===0?'var(--surface)':'var(--surface1)',width:dayColWidthPct+'%'}}></td>}
                        </Fragment>
                      )
                    })}
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
      </div>
      <div className="card" style={{marginTop:16}}>
        <div className="card-title">월별 PT 통계 <span style={{fontSize:11,color:'var(--text3)'}}>{effectiveTrainer}</span></div>
        {monthlyBreakdown.length===0 ? (
          <div className="empty-state">등록된 예약이 없어요.</div>
        ) : (
          <div style={{overflowX:'auto'}}>
            <table style={{borderCollapse:'collapse',width:'100%',fontSize:13,minWidth:420}}>
              <thead>
                <tr style={{borderBottom:'1px solid var(--border-strong)'}}>
                  <th style={{textAlign:'left',padding:'8px 6px',color:'var(--text3)',fontWeight:500,fontSize:11}}>월</th>
                  <th style={{textAlign:'right',padding:'8px 6px',color:'var(--text3)',fontWeight:500,fontSize:11}}>하프PT</th>
                  <th style={{textAlign:'right',padding:'8px 6px',color:'var(--text3)',fontWeight:500,fontSize:11}}>일반PT</th>
                  <th style={{textAlign:'right',padding:'8px 6px',color:'var(--text3)',fontWeight:500,fontSize:11}}>총 횟수</th>
                  <th style={{textAlign:'right',padding:'8px 6px',color:'var(--text3)',fontWeight:500,fontSize:11}}>총 시간</th>
                </tr>
              </thead>
              <tbody>
                {monthlyBreakdown.map(mm=>(
                  <tr key={mm.key} style={{borderBottom:'0.5px solid var(--border)'}}>
                    <td style={{padding:'8px 6px',fontWeight:500}}>{mm.y}년 {ML[mm.m-1]}</td>
                    <td style={{padding:'8px 6px',textAlign:'right',color:'#D4537E'}}>{mm.half}회</td>
                    <td style={{padding:'8px 6px',textAlign:'right',color:'#378ADD'}}>{mm.full}회</td>
                    <td style={{padding:'8px 6px',textAlign:'right',fontWeight:500}}>{mm.total}회</td>
                    <td style={{padding:'8px 6px',textAlign:'right',color:'var(--text3)'}}>{mm.hours}h</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
      {modal&&(
        <div className="modal-backdrop" onClick={e=>e.target===e.currentTarget&&setModal(null)}>
          <div className="modal" style={{width:360}}>
            <div className="modal-title">{entryKind==='personal'?'개인 일정':'PT 예약'} {modal.existing?'수정':'등록'}</div>
            <div style={{fontSize:13,color:'var(--text3)',marginBottom:12}}>{effectiveTrainer} · {modal.y}년 {modal.m+1}월 {modal.d}일 ({DAYS[modal.dow]}) {modal.hour}</div>
            <div style={{display:'flex',gap:8,marginBottom:12}}>
              <button type="button" style={{flex:1,padding:'7px 4px',border:'1.5px solid '+(entryKind==='pt'?'var(--green)':'var(--border)'),borderRadius:'var(--radius)',background:entryKind==='pt'?'var(--green-light)':'transparent',color:entryKind==='pt'?'var(--green-dark)':'var(--text2)',fontSize:12,fontWeight:500,cursor:'pointer'}} onClick={()=>setEntryKind('pt')}>PT 예약</button>
              <button type="button" style={{flex:1,padding:'7px 4px',border:'1.5px solid '+(entryKind==='personal'?'var(--green)':'var(--border)'),borderRadius:'var(--radius)',background:entryKind==='personal'?'var(--green-light)':'transparent',color:entryKind==='personal'?'var(--green-dark)':'var(--text2)',fontSize:12,fontWeight:500,cursor:'pointer'}} onClick={()=>setEntryKind('personal')}>개인 일정</button>
            </div>
            {entryKind==='personal' ? (
              <>
                <div style={{marginBottom:12}}>
                  <label style={{fontSize:12,color:'var(--text3)',display:'block',marginBottom:4}}>내용</label>
                  <input type="text" value={form.label} onChange={e=>setForm(f=>({...f,label:e.target.value}))} placeholder="예: 병원 진료, 개인 용무" style={{width:'100%'}}/>
                </div>
                <div style={{marginBottom:12}}>
                  <label style={{fontSize:12,color:'var(--text3)',display:'block',marginBottom:4}}>시간</label>
                  <select value={form.slots} onChange={e=>setForm(f=>({...f,slots:+e.target.value}))} style={{width:'100%'}}>
                    {Array.from({length:16},(_,i)=>i+1).map(n=>{
                      const h=Math.floor(n/2), m=(n%2)*30
                      const label=(h>0?`${h}시간`:'')+(m>0?` ${m}분`:'')
                      return <option key={n} value={n}>{label.trim()}</option>
                    })}
                  </select>
                </div>
                <div style={{marginBottom:12}}>
                  <label style={{fontSize:12,color:'var(--text3)',display:'block',marginBottom:6}}>색상</label>
                  <div style={{display:'flex',gap:10}}>
                    {PERSONAL_COLORS.map(c=>(
                      <button key={c.key} type="button" onClick={()=>setForm(f=>({...f,color:c.key}))} aria-label={c.key}
                        style={{width:26,height:26,borderRadius:'50%',background:c.swatch,border:form.color===c.key?'2px solid var(--text)':'2px solid transparent',boxShadow:form.color===c.key?'0 0 0 2px var(--surface), 0 0 0 3px var(--text3)':'none',cursor:'pointer',padding:0,flexShrink:0}}
                      />
                    ))}
                  </div>
                </div>
              </>
            ) : (
              <>
                <div style={{marginBottom:10,position:'relative'}}>
                  <label style={{fontSize:12,color:'var(--text3)',display:'block',marginBottom:4}}>회원 선택</label>
                  <button
                    type="button"
                    onClick={()=>setMemberPickerOpen(o=>!o)}
                    style={{width:'100%',textAlign:'left',padding:'8px 10px',border:'0.5px solid var(--border)',borderRadius:'var(--radius)',background:'var(--surface1)',color:form.m?'var(--text)':'var(--text3)',fontSize:13,cursor:'pointer'}}>
                    {form.m||'회원을 선택하세요'} ▾
                  </button>
                  {memberPickerOpen&&(
                    <div style={{position:'absolute',top:'100%',left:0,right:0,zIndex:10,background:'var(--surface)',border:'0.5px solid var(--border-strong)',borderRadius:'var(--radius)',marginTop:4,maxHeight:220,overflowY:'auto',boxShadow:'0 4px 12px rgba(0,0,0,0.12)'}}>
                      {myMembers.length===0&&<div style={{padding:10,fontSize:12,color:'var(--text3)'}}>{effectiveTrainer} 담당 PT 회원이 없어요. 먼저 PT회원 관리에서 등록해주세요.</div>}
                      {myMembers.map(m=>(
                        <div key={m.id}
                          onClick={()=>{setForm(f=>({...f,m:m.name,type:m.product.type}));setMemberPickerOpen(false)}}
                          style={{padding:'9px 12px',fontSize:13,cursor:'pointer',borderBottom:'0.5px solid var(--border)'}}
                          onMouseEnter={e=>e.currentTarget.style.background='var(--surface1)'}
                          onMouseLeave={e=>e.currentTarget.style.background='transparent'}>
                          {m.name} <span style={{color:'var(--text3)',fontSize:11}}>· {m.product.name}</span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
                <div style={{marginBottom:4}}>
                  <label style={{fontSize:12,color:'var(--text3)',display:'block',marginBottom:6}}>PT 종류{selectedMember&&<span style={{color:'var(--text3)',fontWeight:400}}> · {selectedMember.name}님 가입 종목만 선택 가능</span>}</label>
                  <div style={{display:'flex',gap:8}}>
                    {(()=>{const halfDisabled=!allowedTypes.half;return <button disabled={halfDisabled} style={{flex:1,padding:'8px 4px',border:'1.5px solid '+(form.type==='half'?'#D4537E':'var(--border)'),borderRadius:'var(--radius)',background:form.type==='half'?'#FBEAF0':'transparent',color:halfDisabled?'var(--text3)':form.type==='half'?'#712B13':'var(--text2)',opacity:halfDisabled?0.4:1,cursor:halfDisabled?'not-allowed':'pointer',fontSize:12,fontWeight:500}} onClick={()=>!halfDisabled&&setForm(f=>({...f,type:'half'}))}>하프PT (30분)</button>})()}
                    {(()=>{const fullDisabled=!allowedTypes.full;return <button disabled={fullDisabled} style={{flex:1,padding:'8px 4px',border:'1.5px solid '+(form.type==='full'?'#378ADD':'var(--border)'),borderRadius:'var(--radius)',background:form.type==='full'?'#E6F1FB':'transparent',color:fullDisabled?'var(--text3)':form.type==='full'?'#042C53':'var(--text2)',opacity:fullDisabled?0.4:1,cursor:fullDisabled?'not-allowed':'pointer',fontSize:12,fontWeight:500}} onClick={()=>!fullDisabled&&setForm(f=>({...f,type:'full'}))}>일반PT (50분, 2칸)</button>})()}
                  </div>
                </div>
              </>
            )}
            {modal.existing&&onOpenDiary&&entryKind==='pt'&&(
              <button className="btn btn-outline" style={{width:'100%',marginBottom:8}} onClick={()=>{onOpenDiary({trainer:effectiveTrainer,member:form.m,dateKey:modal.dateKey});setModal(null)}}>📝 {form.m}님 운동일지 작성/보기</button>
            )}
            <div className="modal-btns">
              <button className="btn btn-outline" onClick={()=>setModal(null)}>취소</button>
              {modal.existing&&<button className="btn btn-danger" onClick={removeBooking}>삭제</button>}
              <button className="btn btn-g" onClick={saveBooking}>저장</button>
            </div>
          </div>
        </div>
      )}
      {fixedModal&&(
        <div className="modal-backdrop" onClick={e=>e.target===e.currentTarget&&setFixedModal(null)}>
          <div className="modal" style={{width:360}}>
            <div className="modal-title">고정 시간표 {fixedModal.existing?'수정':'등록'}</div>
            <div style={{fontSize:13,color:'var(--text3)',marginBottom:12}}>{effectiveTrainer} · {DAYS[fixedModal.dow]}요일 {fixedModal.hour}</div>
            <div style={{marginBottom:10,position:'relative'}}>
              <label style={{fontSize:12,color:'var(--text3)',display:'block',marginBottom:4}}>회원 선택</label>
              <button
                type="button"
                onClick={()=>setMemberPickerOpen(o=>!o)}
                style={{width:'100%',textAlign:'left',padding:'8px 10px',border:'0.5px solid var(--border)',borderRadius:'var(--radius)',background:'var(--surface1)',color:fixedForm.m?'var(--text)':'var(--text3)',fontSize:13,cursor:'pointer'}}>
                {fixedForm.m||'회원을 선택하세요'} ▾
              </button>
              {memberPickerOpen&&(
                <div style={{position:'absolute',top:'100%',left:0,right:0,zIndex:10,background:'var(--surface)',border:'0.5px solid var(--border-strong)',borderRadius:'var(--radius)',marginTop:4,maxHeight:220,overflowY:'auto',boxShadow:'0 4px 12px rgba(0,0,0,0.12)'}}>
                  {myMembers.length===0&&<div style={{padding:10,fontSize:12,color:'var(--text3)'}}>{effectiveTrainer} 담당 PT 회원이 없어요.</div>}
                  {myMembers.map(m=>(
                    <div key={m.id}
                      onClick={()=>{setFixedForm(f=>({...f,m:m.name,type:m.product.type}));setMemberPickerOpen(false)}}
                      style={{padding:'9px 12px',fontSize:13,cursor:'pointer',borderBottom:'0.5px solid var(--border)'}}
                      onMouseEnter={e=>e.currentTarget.style.background='var(--surface1)'}
                      onMouseLeave={e=>e.currentTarget.style.background='transparent'}>
                      {m.name} <span style={{color:'var(--text3)',fontSize:11}}>· {m.product.name}</span>
                    </div>
                  ))}
                </div>
              )}
            </div>
            <div style={{marginBottom:4}}>
              <label style={{fontSize:12,color:'var(--text3)',display:'block',marginBottom:6}}>PT 종류{fixedSelectedMember&&<span style={{color:'var(--text3)',fontWeight:400}}> · {fixedSelectedMember.name}님 가입 종목만 선택 가능</span>}</label>
              <div style={{display:'flex',gap:8}}>
                {(()=>{const halfDisabled=!fixedAllowedTypes.half;return <button disabled={halfDisabled} style={{flex:1,padding:'8px 4px',border:'1.5px solid '+(fixedForm.type==='half'?'#D4537E':'var(--border)'),borderRadius:'var(--radius)',background:fixedForm.type==='half'?'#FBEAF0':'transparent',color:halfDisabled?'var(--text3)':fixedForm.type==='half'?'#712B13':'var(--text2)',opacity:halfDisabled?0.4:1,cursor:halfDisabled?'not-allowed':'pointer',fontSize:12,fontWeight:500}} onClick={()=>!halfDisabled&&setFixedForm(f=>({...f,type:'half'}))}>하프PT (30분)</button>})()}
                {(()=>{const fullDisabled=!fixedAllowedTypes.full;return <button disabled={fullDisabled} style={{flex:1,padding:'8px 4px',border:'1.5px solid '+(fixedForm.type==='full'?'#378ADD':'var(--border)'),borderRadius:'var(--radius)',background:fixedForm.type==='full'?'#E6F1FB':'transparent',color:fullDisabled?'var(--text3)':fixedForm.type==='full'?'#042C53':'var(--text2)',opacity:fullDisabled?0.4:1,cursor:fullDisabled?'not-allowed':'pointer',fontSize:12,fontWeight:500}} onClick={()=>!fullDisabled&&setFixedForm(f=>({...f,type:'full'}))}>일반PT (50분, 2칸)</button>})()}
              </div>
            </div>
            <div className="modal-btns">
              <button className="btn btn-outline" onClick={()=>setFixedModal(null)}>취소</button>
              {fixedModal.existing&&<button className="btn btn-danger" onClick={removeFixed}>삭제</button>}
              <button className="btn btn-g" onClick={saveFixed}>저장</button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
