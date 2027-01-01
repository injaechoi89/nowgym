import { recordBonusAmount } from './holSettings.js'

export const TODAY = new Date();
export const ML = ['1월','2월','3월','4월','5월','6월','7월','8월','9월','10월','11월','12월'];
export const WD = ['일','월','화','수','목','금','토'];
export const DAYS = ['월','화','수','목','금','토','일'];
export const TRAINERS = [
  {name:'정우', short:'정우', av:'av0'},
  {name:'준혁', short:'준혁', av:'av1'},
  {name:'건호', short:'건호', av:'av2'},
  {name:'인재', short:'인재', av:'av3'},
];
// 회원 공개 페이지 등 성까지 붙여 표기해야 하는 곳에서 씁니다.
export const TRAINER_FULL_NAME = {정우:'박정우', 준혁:'오준혁', 건호:'최건호', 인재:'최인재'}
// 트레이너별 연간 휴가 일수. 원장님이 설정에서 각자 다르게 지정할 수 있습니다.
export const VACATION_QUOTA_INIT = {정우:12, 준혁:12, 건호:12, 인재:12}
// 트레이너가 신청하고 원장님이 승인/거절하는 휴가 신청. 승인되면 그 기간의 날짜들이
// 실제 사용 휴가(VAC_DATA)에 그대로 반영됩니다.
export const VACATION_REQUESTS_STORE_KEY = 'nowgym-vacation-requests'
export const VACATION_REQUESTS_INIT = []
// "2026-12-5" 형태(월·일 앞에 0 없음) 날짜 키를, vacData/달력이 쓰는 형식 그대로 범위로 펼칩니다.
export function datesBetween(startStr, endStr) {
  const [sy,sm,sd] = startStr.split('-').map(Number)
  const [ey,em,ed] = endStr.split('-').map(Number)
  const start = new Date(sy,sm-1,sd), end = new Date(ey,em-1,ed)
  const keys = []
  for (let d=new Date(start); d<=end; d.setDate(d.getDate()+1)) keys.push(`${d.getFullYear()}-${d.getMonth()+1}-${d.getDate()}`)
  return keys
}
export function dateDow(dateStr) {
  const [y,m,d] = dateStr.split('-').map(Number)
  return WD[new Date(y,m-1,d).getDay()]
}
export function formatVacPeriod(start, end) {
  return start===end ? `${start} (${dateDow(start)})` : `${start}(${dateDow(start)}) ~ ${end}(${dateDow(end)})`
}
// 상담 때 합의한 "기본" PT 요일·시간 템플릿. 실제 주간 시간표(PT_DATA)는 회원 사정으로 자주
// 바뀌는데, 이건 그와 별개로 요일(월=0~일=6) 기준으로 저장해서 매주 참고하거나 그대로 채울 수 있게 합니다.
export const FIXED_PT_STORE_KEY = 'nowgym-pt-fixed-schedule'
export const FIXED_PT_INIT = {}
// 회원이 지인에게 공유할 수 있는 트레이너 소개 프로필. 사진은 용량 문제로 별도 문서에 저장합니다(trainerPhotos.js).
export const TRAINER_PROFILE_STORE_KEY = 'nowgym-trainer-profiles'
const emptyTrainerProfile = () => ({intro:'', tags:[], career:'', style:'', phone:'', blogUrl:'', instaUrl:''})
export const TRAINER_PROFILE_INIT = Object.fromEntries(TRAINERS.map(t => [t.name, emptyTrainerProfile()]))
// 센터 비품 위치. 사진은 용량 문제로 별도 문서에 저장합니다(supplyPhotos.js).
export const SUPPLY_CATEGORIES = ['탈의실 비품', '소모품', '청소용품', '기타']
export const SUPPLIES_STORE_KEY = 'nowgym-supplies'
export const SUPPLIES_INIT = []
// PT 상담 예약. 아직 정식 회원이 아닌 상담 신청자를 기록하고, 카카오 알림톡으로
// 설문지 링크(앱 안에서 바로 만든 공개 설문 페이지) + 상담 안내를 자동 발송하기 위한
// 데이터입니다(발송 연동은 별도 설정 필요).
export const CONSULT_STORE_KEY = 'nowgym-consult-bookings'
export const CONSULT_INIT = []
// 상담 설문 질문은 설정에서 자유롭게 추가·삭제·순서 변경할 수 있습니다. 회원이 제출한 답변은
// 질문 문구를 그 자리에서 함께 저장해두므로, 나중에 질문을 바꿔도 예전 답변은 그대로 보입니다.
export const CONSULT_SETTINGS_STORE_KEY = 'nowgym-consult-settings'
export const CONSULT_SETTINGS_INIT = {
  intro: '회원님께 보다 세심하고 맞춤화된 PT 상담을 제공하기 위한 사전 설문입니다.\n\n작성해 주신 내용을 바탕으로 회원님의 운동 목적과 현재 상태를 이해하고, 회원님에게 적합한 운동 방향을 함께 찾아가겠습니다.\n\n부담 없이 편하게 작성해 주세요. :)',
  questions: [
    {id: 'q1', label: '운동 목적이 무엇인가요? (예: 체지방 감량, 근력 강화, 자세 교정 등)'},
    {id: 'q2', label: '부상 이력이나 지병이 있다면 알려주세요.'},
    {id: 'q3', label: '선호하는 요일/시간대가 있다면 알려주세요.'},
    {id: 'q4', label: '트레이너에게 전달하고 싶은 특이사항이 있다면 적어주세요.'},
  ],
}
// PT 만료 임박 시 보내는 리뷰 요청 알림톡의 "자세히 보기" 랜딩 페이지에 쓰는 설정(혜택 문구 + 네이버플레이스 리뷰 링크).
export const REVIEW_SETTINGS_STORE_KEY = 'nowgym-review-settings'
export const REVIEW_SETTINGS_INIT = {
  benefitText: '리뷰를 남겨주시면 다음 PT 등록 시 소정의 할인 혜택을 드려요!',
  naverUrl: '',
}
// 회원이 로그인 없이 본인 운동일지를 볼 수 있는 링크에 쓰는, 추측하기 어려운 토큰을 만듭니다.
export function genToken(){
  return crypto.randomUUID ? crypto.randomUUID().replace(/-/g,'') : Math.random().toString(36).slice(2)+Date.now().toString(36)
}
export const WORKOUT_LOGS_STORE_KEY = 'nowgym-workout-logs'
export const WORKOUT_LOGS_INIT = {
  정우:[
    {id:'a',memberId:1,memberName:'홍길동',date:new Date(2026,8,3),int:'💀 최고',parts:['하체','코어'],exs:[{name:'스쿼트',sets:[{w:100,r:5,u:''},{w:100,r:5,u:''},{w:90,r:8,u:''}]},{name:'레그프레스',sets:[{w:160,r:10,u:''},{w:140,r:12,u:''}]},{name:'플랭크',sets:[{w:0,r:60,u:'초'},{w:0,r:60,u:'초'}]}],memo:'스쿼트 100kg 3세트 완주! 다음엔 105kg 도전.',media:['📸'],cnt:2},
    {id:'b',memberId:1,memberName:'홍길동',date:new Date(2026,8,1),int:'💪 보통',parts:['가슴','어깨'],exs:[{name:'벤치프레스',sets:[{w:80,r:5,u:''},{w:75,r:8,u:''}]},{name:'숄더프레스',sets:[{w:50,r:10,u:''},{w:45,r:12,u:''}]}],memo:'벤치 80kg 5회 성공!',media:[],cnt:1},
  ],
  준혁:[{id:'c',memberId:5,memberName:'오소연',date:new Date(2026,8,2),int:'💪 보통',parts:['하체'],exs:[{name:'스쿼트',sets:[{w:60,r:10,u:''},{w:60,r:10,u:''}]}],memo:'레그프레스 60kg 달성!',media:[],cnt:1}],
  건호:[],인재:[],
}
// 트레이너 기본급/과업 인센티브는 적용 시작월(effectiveFrom, 'YYYY-MM')을 가진 이력으로 관리합니다.
// 새 변경을 추가하면 그 달부터 적용되고, 그 이전 달의 급여 정산은 그 시점에 유효했던 값을 그대로 씁니다.
export const SALARY_POLICY_INIT = [
  {id:'sp1', effectiveFrom:'2025-01', base:{정우:1100000,준혁:1200000,건호:900000,인재:1300000}, taskInsen:{정우:400000,준혁:400000,건호:300000,인재:400000}},
]
// monthKey('YYYY-MM') 시점에 유효했던 급여 정책을 찾습니다. (effectiveFrom이 monthKey 이하인 것 중 가장 최근 것)
export function salaryPolicyFor(monthKey, policies){
  const sorted = [...policies].sort((a,b)=>a.effectiveFrom.localeCompare(b.effectiveFrom))
  let picked = sorted[0]
  for(const p of sorted){ if(p.effectiveFrom<=monthKey) picked=p; else break }
  return picked
}
export const MT = [[0,0],[2750,100000],[3000,200000],[3300,300000],[3500,400000],[3700,500000],[4000,600000],[4200,800000]];
export const QT = [[0,0],[8000,500000],[8500,600000],[9000,700000],[9500,800000],[10000,900000],[10500,1000000],[11000,1200000],[11500,1400000]];
export const AT = [[0,0],[33000,1000000],[35000,1200000],[37000,1400000],[39000,1600000],[40000,2000000],[42000,2200000],[45000,2500000],[47000,3000000]];
export const PH = new Set(['2026-1-1','2026-1-28','2026-1-29','2026-1-30','2026-3-1','2026-5-5','2026-5-25','2026-6-6','2026-8-15','2026-9-24','2026-9-25','2026-9-26','2026-10-3','2026-10-9','2026-12-25']);
export const EX_CATEGORIES = {
  '가슴':['벤치프레스','인클라인 벤치프레스','덤벨 플라이','푸시업','딥스'],
  '등':['데드리프트','풀업','랫풀다운','시티드 로우','바벨 로우'],
  '하체':['스쿼트','레그프레스','런지','레그 익스텐션','레그 컬','힙 스러스트'],
  '어깨':['숄더프레스','사이드 레터럴 레이즈','프론트 레이즈','업라이트 로우'],
  '팔':['바이셉 컬','해머 컬','트라이셉 푸시다운','스컬 크러셔'],
  '코어':['플랭크','크런치','레그레이즈','러시안 트위스트'],
  '유산소':['런닝머신','싸이클','로잉머신','줄넘기'],
};
export const EXERCISES_INIT = Object.entries(EX_CATEGORIES).flatMap(([cat,names])=>names.map((name,i)=>({id:`${cat}-${i}`,category:cat,name,desc:'',hasPhoto:false,videoUrl:'',createdBy:'원장님'})))
export const BODY_PARTS = ['가슴','등','하체','어깨','팔','코어','유산소','전신']
// 어떤 회원의 운동일지 목록(logs, 작성자 무관)에서 특정 종목을 가장 최근에 한 기록을 찾습니다.
// 무게·횟수는 항상 "가장 최근에 한 기록"을 쓰고, 메모는 그 기록에 없으면 더 거슬러 올라가
// "가장 최근에 메모가 남겨진 기록"을 따로 찾아 같이 돌려줍니다.
export function latestExerciseRecord(logs, exName) {
  const sorted = logs.slice().sort((a,b)=>new Date(b.date)-new Date(a.date))
  let latest=null, latestMemo=null
  for (const l of sorted) {
    const found = l.exs.find(e=>e.name===exName)
    if (!found) continue
    if (!latest) latest = {date:l.date, sets:found.sets}
    if (!latestMemo && found.memo && found.memo.trim()) latestMemo = found.memo
    if (latest && latestMemo) break
  }
  if (!latest) return null
  return {date:latest.date, sets:latest.sets, memo:latestMemo||''}
}
// 회원별 "AI 추천 루틴"을 회원 id로 보관합니다. 재생성하면 덮어쓰고(이전 이력은 남기지 않음),
// lastGeneratedAt으로 하루 1회 생성 제한을 체크합니다.
export const MEMBER_ROUTINES_STORE_KEY = 'nowgym-member-routines'
export const MEMBER_ROUTINES_INIT = {}
// 실수로 지운 운동 종목을 나중에 복구할 수 있도록 남겨두는 삭제 기록입니다.
export const DELETED_EXERCISES_STORE_KEY = 'nowgym-deleted-exercises'
export const DELETED_EXERCISES_INIT = []
// 근무자 간 공지·인수인계 게시글(시간순으로 계속 쌓임)
export const NOTICES_STORE_KEY = 'nowgym-notices'
export const NOTICES_INIT = []
// 운영 매뉴얼(고정 참고 문서). 본문은 비어있는 채로 시작하고, 원장님이 직접 채워 넣습니다.
export const MANUAL_SECTIONS_STORE_KEY = 'nowgym-manual-sections'
export const MANUAL_SECTIONS_INIT = [
  {id:'m1', title:'신규 회원 응대', body:''},
  {id:'m2', title:'무료 체험 안내', body:''},
  {id:'m3', title:'결제 방법', body:''},
  {id:'m4', title:'재등록 절차', body:''},
  {id:'m5', title:'냉난방기 사용법', body:''},
]
export const PT_HOURS = ['09:00','09:30','10:00','10:30','11:00','11:30','12:00','12:30','13:00','13:30','14:00','14:30','15:00','15:30','16:00','16:30','17:00','17:30','18:00','18:30','19:00'];
export const PRODUCTS_INIT = [
  {id:'h10',type:'half',name:'하프PT 10회',count:10,weeks:5,price:450000},
  {id:'h20',type:'half',name:'하프PT 20회',count:20,weeks:10,price:850000},
  {id:'h30',type:'half',name:'하프PT 30회',count:30,weeks:15,price:1200000},
  {id:'f10',type:'full',name:'일반PT 10회',count:10,weeks:5,price:600000},
  {id:'f20',type:'full',name:'일반PT 20회',count:20,weeks:10,price:1100000},
  {id:'f30',type:'full',name:'일반PT 30회',count:30,weeks:15,price:1500000},
];
export const PT_MEMBERS_INIT=[
  {id:1,name:'홍길동',phone:'010-1234-5678',birth:'930315',gender:'남',trainer:'인재',goal:'체지방 감량',product:PRODUCTS_INIT[3],regType:'재등록',payMethod:'카드',start:new Date(2026,8,1),actual:600000,staff:'인재'},
  {id:2,name:'김민지',phone:'010-2345-6789',birth:'980520',gender:'여',trainer:'인재',goal:'체력 향상',product:PRODUCTS_INIT[0],regType:'신규',payMethod:'카드',start:new Date(2026,7,11),actual:450000,staff:'인재'},
  {id:3,name:'오소연',phone:'010-5678-9012',birth:'951130',gender:'여',trainer:'정우',goal:'다이어트',product:PRODUCTS_INIT[4],regType:'신규',payMethod:'카드',start:new Date(2026,6,7),actual:1100000,staff:'정우'},
].map(m=>({...m,contracts:[{id:'c'+m.id,product:m.product,regType:m.regType,payMethod:m.payMethod,start:m.start,actual:m.actual,staff:m.staff}]}))
export function getTier(tiers,val){let r=tiers[0];for(let t of tiers){if(val>=t[0])r=t;else break;}return r;}
// PT 인센티브 대상 트레이너(인재는 항상 대상 제외). 체계가 바뀌어도 대상자 명단은 그대로입니다.
export const PT_INSEN_TRAINERS = ['정우','준혁','건호']
// PT 인센티브 산정 체계는 적용 시작월(effectiveFrom, 'YYYY-MM')을 가진 이력으로 관리합니다.
// 2026년 9월까지(type:'group'): 정우·준혁·건호 세 명의 PT 매출 합산이 threshold 이상이면, 세 명 각자 본인 PT 매출의 rate를 인센티브로 지급.
// 2026년 10월부터(type:'individual'): 그룹 기준 대신 트레이너 개인별 PT 매출 기준금액(tiers)으로 바뀌어, 각자 자기 매출이 tiers의 min을 넘으면
// 그 구간의 rate를 받습니다. tiers 안에 구간이 여러 개면(예: 정우) 매출이 가장 높은 구간부터 맞는 첫 구간을 적용합니다.
export const PT_INSEN_POLICY_INIT = [
  {id:'pip1', effectiveFrom:'2025-01', type:'group', trainers:PT_INSEN_TRAINERS, threshold:8000000, rate:0.10},
  {id:'pip2', effectiveFrom:'2026-10', type:'individual', tiers:{
    정우:[{min:6000000,rate:0.15},{min:4000000,rate:0.10}],
    준혁:[{min:3000000,rate:0.10}],
    건호:[{min:2660000,rate:0.10}],
  }},
]
// monthKey('YYYY-MM') 시점에 유효했던 PT 인센티브 체계를 찾습니다. (salaryPolicyFor와 동일한 방식)
export function ptInsenPolicyFor(monthKey, policies){
  const sorted = [...policies].sort((a,b)=>a.effectiveFrom.localeCompare(b.effectiveFrom))
  let picked = sorted[0]
  for(const p of sorted){ if(p.effectiveFrom<=monthKey) picked=p; else break }
  return picked
}
export function ptInsenGroupTotal(trainerSales, policy){
  const names = policy?.type==='group' ? policy.trainers : PT_INSEN_TRAINERS
  return names.reduce((a,n)=>a+(trainerSales[n]||0),0)
}
export function ptInsenFor(name, trainerSales, policy){
  if(policy.type==='group'){
    if(!policy.trainers.includes(name)) return 0
    if(ptInsenGroupTotal(trainerSales,policy) < policy.threshold) return 0
    return Math.round((trainerSales[name]||0)*policy.rate)
  }
  const tiers = policy.tiers[name]
  if(!tiers) return 0
  const amt = trainerSales[name]||0
  const hit = [...tiers].sort((a,b)=>b.min-a.min).find(t=>amt>=t.min)
  return hit ? Math.round(amt*hit.rate) : 0
}
// 12월 급여에 포함하는 "미사용 휴가 현금 지급" 1일당 단가. 인재는 대상이 아닙니다
// (PT 인센티브·원천징수 등 다른 항목들과 동일하게 제외).
export const VAC_CASHOUT_RATE = {정우:80000, 준혁:40000, 건호:40000}

// 휴가는 매년 1월에 연간 한도(quota)만큼 새로 생기고, 그해 안에 쓴 날짜만 그해 사용량으로
// 집계됩니다. "관리시스템 사용 전 휴가 사용"(note: 접두사) 기록은 특정 날짜가 없지만, 시스템을
// 도입한 2026년에 그해 몫에서 미리 쓴 걸로 기록해둔 것이라 2026년에만 집계됩니다.
export const VAC_LEGACY_NOTE_YEAR = 2026

// 특정 연도에 해당 트레이너가 쓴(또는 쓰기로 잡아둔) 휴가 기록만 추려냅니다.
export function vacationEntriesInYear(name, year, vacData) {
  const vacs = vacData[name] || []
  return vacs.filter(k => isVacNote(k) ? year === VAC_LEGACY_NOTE_YEAR : +k.split('-')[0] === year)
}

// 트레이너의 특정 연도 남은(미사용) 휴가 일수. Schedule.jsx 화면의 "남음" 배지와 같은 정의를
// 연도별로 적용한 것입니다 — 그해 한도(quota)에서 그해에 기록된 휴가 전체를 뺀 값.
export function remainingVacationDays(name, year, vacData, vacQuota) {
  const quota = vacQuota[name] ?? 12
  return Math.max(0, quota - vacationEntriesInYear(name, year, vacData).length)
}

export function vacationCashOut(name, year, vacData, vacQuota) {
  const rate = VAC_CASHOUT_RATE[name]
  if (!rate) return 0
  return remainingVacationDays(name, year, vacData, vacQuota) * rate
}

// 급여 원천징수: 정우·준혁·건호는 사업소득(3.3%) 방식으로 지급해서, 실제 통장에 들어가는 금액은
// 세전 총액에서 사업소득세 3%·지방소득세 0.3%를 뗀 금액입니다. (인재는 해당 없음)
export const WITHHOLDING_TRAINERS = ['정우','준혁','건호']
export const INCOME_TAX_RATE = 0.03
export const LOCAL_TAX_RATE = 0.003
export function calcWithholding(name, total){
  if(!WITHHOLDING_TRAINERS.includes(name)) return {incomeTax:0, localTax:0, net: total}
  const incomeTax = Math.floor(total*INCOME_TAX_RATE/10)*10
  const localTax = Math.floor(total*LOCAL_TAX_RATE/10)*10
  return {incomeTax, localTax, net: total-incomeTax-localTax}
}
export function fmt(n){return Math.round(n).toLocaleString('ko-KR')+'원';}
export function fmtM(n){return Math.round(n/10000).toLocaleString('ko-KR')+'만';}
function asDate(d){return d instanceof Date ? d : new Date(d);}
export function fmtDate(d){d=asDate(d);return d.getFullYear()+'년 '+(d.getMonth()+1)+'월 '+d.getDate()+'일';}
export function fmtDateShort(d){d=asDate(d);return (d.getMonth()+1)+'월 '+d.getDate()+'일';}
export function toDateInput(d){d=asDate(d);return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0');}
export function addWeeks(d,w){const r=asDate(d);const r2=new Date(r);r2.setDate(r2.getDate()+w*7);return r2;}
export function isPast(d){return d<new Date(TODAY.getFullYear(),TODAY.getMonth(),TODAY.getDate());}
export function isHoliday(y,m,d){const dw=new Date(y,m-1,d).getDay();const ph=PH.has(y+'-'+m+'-'+d);return{isSat:dw===6,isSun:dw===0,isPh:ph,isH:dw===0||dw===6||ph};}

// dateKey('y-m-d' 문자열)가 속한 주의 월요일 날짜를 같은 형식의 키로 반환합니다.
// 주차를 구분하는 용도로만 쓰이며(달력 표시용 아님), 휴가 연장 로직에서 "몇 번 겹쳤는지"가
// 아니라 "몇 개 주차에 걸쳐 겹쳤는지"를 세기 위한 기준입니다.
function mondayKeyOfDateKey(dateKeyStr) {
  const [y,m,d] = dateKeyStr.split('-').map(Number)
  const dt = new Date(y, m-1, d)
  const dow = dt.getDay()
  const diff = dow===0 ? -6 : 1-dow
  const monday = new Date(y, m-1, d+diff)
  return `${monday.getFullYear()}-${monday.getMonth()+1}-${monday.getDate()}`
}

// 트레이너의 휴가가 승인되면, 그 휴가 기간 중 실제로 그 트레이너와 PT 예약이 잡혀있던
// 회원(개인 일정 제외)의 계약 만료일을 자동으로 연장합니다. 같은 주차에 휴가와 PT 수업이
// 여러 번 겹쳐도 그 주차는 7일만 연장하고, 겹치는 주차가 여러 개면 주차 수만큼 7일씩
// 누적해서 연장합니다(휴가 "횟수"가 아니라 겹치는 "주차 수" 기준). 예약에 contractId가
// 있으면 그 계약을, 없으면(레거시) 회원의 현재 만료일 자체를 늘립니다.
export function extendExpiryForVacationDays(trainer, dateKeys, members, ptData) {
  const dateKeySet = new Set(dateKeys)
  const pts = (ptData[trainer] || []).filter(p => p.type !== 'personal' && dateKeySet.has(p.dateKey))
  if (!pts.length) return { members, extended: [] }

  // (회원명 + 계약id + 주차) 조합으로 묶어서, 같은 주차에 여러 번 겹쳐도 한 번만 셉니다.
  const byMemberWeek = new Map()
  for (const p of pts) {
    const weekKey = mondayKeyOfDateKey(p.dateKey)
    const key = `${p.m}__${p.contractId||''}__${weekKey}`
    const entry = byMemberWeek.get(key)
    if (entry) entry.dates.push(p.dateKey)
    else byMemberWeek.set(key, {name:p.m, contractId:p.contractId, dates:[p.dateKey]})
  }

  const extended = []
  let next = members
  for (const {name, contractId, dates} of byMemberWeek.values()) {
    const idx = next.findIndex(m => m.name === name)
    if (idx < 0) continue
    const mem = next[idx]
    const repDate = dates.slice().sort()[0]
    const contracts = mem.contracts && mem.contracts.length ? mem.contracts : null
    const cIdx = contracts ? contracts.findIndex(c => c.id === contractId) : -1
    const histEntry = {date:repDate, days:7, reason:'휴가', trainer, extendedAt:Date.now()}
    if (contracts && cIdx >= 0) {
      const c = contracts[cIdx]
      const curExpire = c.expire ? asDate(c.expire) : addWeeks(c.start, c.product.weeks)
      const newExpire = new Date(curExpire); newExpire.setDate(newExpire.getDate()+7)
      const newContracts = contracts.map((x,i) => i===cIdx ? {...x, expire:newExpire, extensionHistory:[...(x.extensionHistory||[]), histEntry]} : x)
      const isLatest = cIdx === contracts.length-1
      next = next.map((m,i) => i===idx ? {...m, contracts:newContracts, ...(isLatest?{expire:newExpire}:{})} : m)
      extended.push({name, date:repDate, newExpire})
    } else {
      const curExpire = mem.expire ? asDate(mem.expire) : addWeeks(mem.start, mem.product.weeks)
      const newExpire = new Date(curExpire); newExpire.setDate(newExpire.getDate()+7)
      next = next.map((m,i) => i===idx ? {...m, expire:newExpire, extensionHistory:[...(m.extensionHistory||[]), histEntry]} : m)
      extended.push({name, date:repDate, newExpire})
    }
  }
  return { members: next, extended }
}

// 승인된 휴가 날짜를 캘린더에서 취소(삭제)하면, 그 날짜가 속한 주차에 더 이상 겹치는
// 휴가가 남아있지 않을 경우 그 주차로 인해 연장됐던 PT 만료일을 원래대로 되돌립니다.
// (같은 주차에 다른 휴가 날짜가 남아있으면 여전히 연장 사유가 유효하므로 되돌리지 않습니다.)
export function revertExpiryForVacationDay(trainer, removedDateKey, remainingVacDateKeys, members) {
  const weekKey = mondayKeyOfDateKey(removedDateKey)
  const stillCovered = remainingVacDateKeys.some(k => !isVacNote(k) && mondayKeyOfDateKey(k) === weekKey)
  if (stillCovered) return { members, reverted: [] }

  const reverted = []
  const matches = h => h.trainer === trainer && mondayKeyOfDateKey(h.date) === weekKey
  const next = members.map(mem => {
    if (mem.contracts && mem.contracts.length) {
      let touchedLast = false
      const newContracts = mem.contracts.map((c, i) => {
        if (!c.extensionHistory || !c.extensionHistory.length) return c
        const keep = c.extensionHistory.filter(h => !matches(h))
        const removedCount = c.extensionHistory.length - keep.length
        if (!removedCount) return c
        const newExpire = new Date(asDate(c.expire)); newExpire.setDate(newExpire.getDate() - 7*removedCount)
        if (i === mem.contracts.length-1) touchedLast = true
        reverted.push({name:mem.name})
        return {...c, expire:newExpire, extensionHistory:keep}
      })
      if (newContracts === mem.contracts || newContracts.every((c,i)=>c===mem.contracts[i])) return mem
      return touchedLast ? {...mem, contracts:newContracts, expire:newContracts[newContracts.length-1].expire} : {...mem, contracts:newContracts}
    }
    if (mem.extensionHistory && mem.extensionHistory.length) {
      const keep = mem.extensionHistory.filter(h => !matches(h))
      const removedCount = mem.extensionHistory.length - keep.length
      if (!removedCount) return mem
      const newExpire = new Date(asDate(mem.expire)); newExpire.setDate(newExpire.getDate() - 7*removedCount)
      reverted.push({name:mem.name})
      return {...mem, expire:newExpire, extensionHistory:keep}
    }
    return mem
  })
  return { members: next, reverted }
}

// 휴가 신청 화면에서, 신청하려는 기간에 실제 PT 예약이 잡혀있어 만료일 연장 대상이 될
// 회원 이름과 날짜를 미리 보여주기 위한 함수입니다(실제 연장은 승인 시점에만 일어남).
export function previewVacationAffectedMembers(trainer, dateKeys, ptData) {
  const dateKeySet = new Set(dateKeys)
  const pts = (ptData[trainer] || []).filter(p => p.type !== 'personal' && dateKeySet.has(p.dateKey))
  const byMember = new Map()
  for (const p of pts) {
    if (!byMember.has(p.m)) byMember.set(p.m, [])
    byMember.get(p.m).push(p.dateKey)
  }
  return [...byMember.entries()].map(([name, dates]) => ({name, dates: dates.sort()}))
}

// 특정 날짜 대신 "관리시스템 사용 전에 이미 썼다"는 걸 개수로만 기록하는 휴가 항목입니다.
// 'note:' 접두사로 시작하는 문자열이면 날짜가 아니라 이 기록이고, 휴가 내역에는 VAC_LEGACY_NOTE
// 문구로 표시되며 항상 "사용완료"로 집계됩니다.
export const VAC_LEGACY_NOTE = '관리시스템 사용 전 휴가 사용'
export const isVacNote = k => typeof k === 'string' && k.startsWith('note:')
const legacyVacNotes = (name, n) => Array.from({length:n}, (_,i)=>`note:legacy-${name}-${i+1}`)

export const VAC_DATA = {
  정우: legacyVacNotes('정우', 7),
  준혁: legacyVacNotes('준혁', 6),
  건호: legacyVacNotes('건호', 4),
  인재: [],
};

export const HOL_RECORDS_INIT = [
  {date:'2026-9-5',trainerName:'정우',type:'normal'},
  {date:'2026-9-6',trainerName:'준혁',type:'extra'},
  {date:'2026-9-12',trainerName:'건호',type:'normal'},
  {date:'2026-9-13',trainerName:'정우',type:'extra'},
  {date:'2026-9-19',trainerName:'준혁',type:'normal'},
  {date:'2026-9-20',trainerName:'건호',type:'extra'},
  {date:'2026-9-26',trainerName:'인재',type:'extra'},
];

// PT 스케줄은 이제 요일 반복 템플릿이 아니라 실제 날짜별 등록 기록이라 시드 데이터 없이 빈 상태로 시작합니다.
export const PT_DATA = {};

// 매출 데이터는 실제 스프레드시트에서 동기화한 salesData.js의 MONTH_SALES를 사용합니다.
// 휴일/추가 근무 유형과 추가금은 holSettings.js에서 관리합니다.

export function sumHolidayBonus(holRecs, trainerName, year, month) {
  return holRecs
    .filter(r => r.trainerName===trainerName)
    .filter(r => {
      const p = r.date.split('-')
      return +p[0]===year && +p[1]===month
    })
    .reduce((sum, r) => sum + recordBonusAmount(r), 0)
}

// 분기(3,6,9,12월) 마지막 달에만 지급되는 분기 매출 인센티브. 그 분기 3개월 매출 합산(만원 단위)으로 구간을 찾습니다.
export function getQInsen(key,sales){
  const [yearStr,monthStr]=key.split('-'); const year=+yearStr; const m=+monthStr
  const qEnd=[3,6,9,12]; if(!qEnd.includes(m))return{insen:0,label:''};
  const q=Math.ceil(m/3)
  const qMonths=[q*3-2,q*3-1,q*3]
  const qKeys=qMonths.map(mm=>`${year}-${String(mm).padStart(2,'0')}`).filter(k=>sales[k])
  const qSum=qKeys.reduce((a,k)=>a+Math.round((sales[k]?.total||0)/10000),0)
  const insen=getTier(QT,qSum)[1]
  const firstM=+qKeys[0]?.split('-')[1]||qMonths[0]
  const lastM=+qKeys[qKeys.length-1]?.split('-')[1]||qMonths[qMonths.length-1]
  return{insen,label:`${q}분기 (${ML[firstM-1]}~${ML[lastM-1]}, 총 ${qSum.toLocaleString()}만원)`}
}

// 12월에만 지급되는 연간 매출 인센티브. 그 해 1~12월 매출 합산(만원 단위)으로 구간을 찾습니다.
export function getYInsen(key,sales){
  const [yearStr,monthStr]=key.split('-'); const year=+yearStr; const m=+monthStr
  if(m!==12)return{insen:0,label:''};
  const yKeys=Array.from({length:12},(_,i)=>`${year}-${String(i+1).padStart(2,'0')}`).filter(k=>sales[k])
  const ySum=yKeys.reduce((a,k)=>a+Math.round((sales[k]?.total||0)/10000),0)
  const insen=getTier(AT,ySum)[1]
  return{insen,label:`${year}년 (총 ${ySum.toLocaleString()}만원)`}
}

// 트레이너 한 명의 특정 달 최종 급여(기본급+과업인센+센터매출인센+PT인센+휴일근무+분기인센+연간인센+[12월]미사용휴가현금) 합계.
// vacData/vacQuota를 안 넘기면(옛 호출부 호환) 미사용 휴가 현금은 0으로 계산됩니다.
export function calcTrainerSalaryForMonth(name, key, {salaryPolicies, holRecs, monthSales, vacData, vacQuota}) {
  const d = monthSales[key]
  const [year, monthStr] = key.split('-'); const month = +monthStr
  const policy = salaryPolicyFor(key, salaryPolicies)
  const base = policy.base[name] || 1300000
  const taskInsen = policy.taskInsen[name] ?? 400000
  const mi = getTier(MT, Math.round(d.total/10000))[1]
  const ptInsen = ptInsenFor(name, d.trainer, ptInsenPolicyFor(key, PT_INSEN_POLICY_INIT))
  const hol = sumHolidayBonus(holRecs, name, +year, month)
  const qI = getQInsen(key, monthSales).insen
  const yI = getYInsen(key, monthSales).insen
  const vacCash = (month===12 && vacData && vacQuota) ? vacationCashOut(name, +year, vacData, vacQuota) : 0
  return base+taskInsen+mi+ptInsen+hol+qI+yI+vacCash
}
