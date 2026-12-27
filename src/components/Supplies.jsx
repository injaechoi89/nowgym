import { useState } from 'react'
import { useSyncedState } from '../useSyncedState.js'
import { getSyncedValue, setSyncedValue } from '../docStore.js'
import { SUPPLY_CATEGORIES, SUPPLIES_STORE_KEY, SUPPLIES_INIT } from '../data.js'
import { readFileAsDataUrl, processImage } from '../photoUtils.js'
import { supplyPhotoKey } from '../supplyPhotos.js'
import SupplyPhoto from './SupplyPhoto.jsx'

const emptyForm = () => ({id:null, name:'', category:SUPPLY_CATEGORIES[0], location:'', imageUrl:''})

// 센터 비품(탈의실 비품·소모품·청소용품·기타)이 어디 있는지 트레이너들이 찾아볼 수 있는 화면입니다.
export default function Supplies({ myTrainer }) {
  const [supplies, setSupplies] = useSyncedState(SUPPLIES_STORE_KEY, SUPPLIES_INIT)
  const [form, setForm] = useState(null)
  const [uploading, setUploading] = useState(false)
  const [search, setSearch] = useState('')
  const [preview, setPreview] = useState(null)

  const byCat = {}
  supplies.forEach(s => { (byCat[s.category] = byCat[s.category] || []).push(s) })
  const searchQ = search.trim().toLowerCase()
  const filteredByCat = Object.fromEntries(
    SUPPLY_CATEGORIES
      .map(cat => [cat, (byCat[cat]||[]).filter(s=>!searchQ || s.name.toLowerCase().includes(searchQ))])
      .filter(([,list]) => list.length>0)
  )

  const openNew = () => setForm(emptyForm())
  const openEdit = (s) => setForm({...s, imageUrl: getSyncedValue(supplyPhotoKey(s.id), '')})
  const onImageChange = async (e) => {
    const file = e.target.files[0]
    if (!file) return
    setUploading(true)
    try {
      const raw = await readFileAsDataUrl(file)
      const compressed = await processImage(raw, { maxWidth: 700, quality: 0.6 })
      setForm(f => ({...f, imageUrl: compressed}))
    } finally {
      setUploading(false)
    }
  }
  const save = () => {
    if (!form.name.trim()) { alert('비품명을 입력해주세요'); return }
    const id = form.id || 'sp'+Date.now()
    const nsp = {id, name: form.name.trim(), category: form.category, location: form.location, hasPhoto: !!form.imageUrl}
    setSupplies(list => form.id ? list.map(x => x.id === form.id ? nsp : x) : [...list, nsp])
    setSyncedValue(supplyPhotoKey(id), '', form.imageUrl || '')
    setForm(null)
  }
  const remove = (id) => {
    if (!window.confirm('이 비품을 삭제할까요?')) return
    setSupplies(list => list.filter(x => x.id !== id))
    setSyncedValue(supplyPhotoKey(id), '', '')
  }
  const toggleOrder = (s) => {
    const needsOrder = !s.needsOrder
    setSupplies(list => list.map(x => x.id===s.id ? {...x, needsOrder} : x))
    if (needsOrder) {
      fetch('/api/notify', {
        method: 'POST',
        headers: {'Content-Type':'application/json'},
        body: JSON.stringify({type:'supply-order', name:s.name, trainer:myTrainer, location:s.location}),
      }).catch(()=>{})
    }
  }

  return (
    <div>
      <div style={{display:'flex',gap:8,marginBottom:14}}>
        <input
          type="text"
          value={search}
          onChange={e=>setSearch(e.target.value)}
          placeholder="🔍 비품명으로 검색"
          style={{flex:1,minWidth:0}}
        />
        <button className="btn btn-g" style={{flexShrink:0}} onClick={openNew}>+ 비품 추가</button>
      </div>
      {searchQ && Object.keys(filteredByCat).length===0 && (
        <div className="empty-state">검색 결과가 없어요.</div>
      )}
      {!searchQ && supplies.length===0 && (
        <div className="empty-state">등록된 비품이 없어요.</div>
      )}
      {SUPPLY_CATEGORIES.filter(cat=>filteredByCat[cat]).map(cat => (
        <div key={cat} style={{border:'0.5px solid var(--border)',borderRadius:'var(--radius)',marginBottom:10,overflow:'hidden'}}>
          <div style={{fontSize:12,fontWeight:600,color:'var(--green-dark)',background:'var(--green-light)',padding:'6px 12px'}}>{cat} <span style={{fontWeight:400,color:'var(--text3)'}}>· {filteredByCat[cat].length}개</span></div>
          <div style={{padding:'0 12px'}}>
            {filteredByCat[cat].map(s => (
              <div key={s.id} className="rrow" style={{gap:10,alignItems:'center',padding:'10px 0'}}>
                {s.hasPhoto && <SupplyPhoto supplyId={s.id} style={{width:40,height:40,borderRadius:8,objectFit:'cover',flexShrink:0,cursor:'pointer'}} onClick={setPreview}/>}
                <div style={{flex:1,minWidth:0}}>
                  <div style={{fontSize:13,fontWeight:500,display:'flex',alignItems:'center',gap:6,flexWrap:'wrap'}}>
                    {s.name}
                    {s.needsOrder && <span className="badge badge-o">📦 주문 필요</span>}
                  </div>
                  <div style={{fontSize:12,color:'var(--text3)',marginTop:2}}>{s.location || '위치 정보 없음'}</div>
                </div>
                <button className={`btn ${s.needsOrder?'btn-g':'btn-outline'}`} style={{padding:'5px 10px',fontSize:12,flexShrink:0}} onClick={()=>toggleOrder(s)}>{s.needsOrder?'주문 완료':'📦 주문 필요'}</button>
                <button className="btn btn-outline" style={{padding:'5px 10px',fontSize:12,flexShrink:0}} onClick={()=>openEdit(s)}>수정</button>
                <button className="btn btn-danger" style={{padding:'5px 10px',fontSize:12,flexShrink:0}} onClick={()=>remove(s.id)}>삭제</button>
              </div>
            ))}
          </div>
        </div>
      ))}
      {form && (
        <div className="modal-backdrop" onClick={e=>e.target===e.currentTarget&&setForm(null)}>
          <div className="modal">
            <div className="modal-title">{form.id ? '비품 수정' : '비품 추가'}</div>
            <div style={{marginBottom:10}}>
              <label style={{fontSize:12,color:'var(--text3)',display:'block',marginBottom:4}}>비품명</label>
              <input type="text" value={form.name} onChange={e=>setForm(f=>({...f,name:e.target.value}))} placeholder="예: 폼롤러" style={{width:'100%'}}/>
            </div>
            <div style={{marginBottom:10}}>
              <label style={{fontSize:12,color:'var(--text3)',display:'block',marginBottom:4}}>분류</label>
              <select value={form.category} onChange={e=>setForm(f=>({...f,category:e.target.value}))} style={{width:'100%'}}>
                {SUPPLY_CATEGORIES.map(c=><option key={c} value={c}>{c}</option>)}
              </select>
            </div>
            <div style={{marginBottom:10}}>
              <label style={{fontSize:12,color:'var(--text3)',display:'block',marginBottom:4}}>위치</label>
              <input type="text" value={form.location} onChange={e=>setForm(f=>({...f,location:e.target.value}))} placeholder="예: 창고 선반 2번째 칸" style={{width:'100%'}}/>
            </div>
            <div style={{marginBottom:14}}>
              <label style={{fontSize:12,color:'var(--text3)',display:'block',marginBottom:4}}>사진</label>
              {form.imageUrl && (
                <div style={{marginBottom:6}}>
                  <img src={form.imageUrl} alt="" style={{width:'100%',maxHeight:160,objectFit:'cover',borderRadius:'var(--radius)',marginBottom:6}}/>
                  <button type="button" className="btn btn-danger" style={{padding:'5px 10px',fontSize:12}} onClick={()=>setForm(f=>({...f,imageUrl:''}))}>사진 삭제</button>
                </div>
              )}
              <input type="file" accept="image/*" onChange={onImageChange}/>
              {uploading && <span style={{fontSize:12,color:'var(--text3)'}}> 업로드 중…</span>}
            </div>
            <div className="modal-btns">
              <button className="btn btn-outline" onClick={()=>setForm(null)}>취소</button>
              <button className="btn btn-g" onClick={save}>저장</button>
            </div>
          </div>
        </div>
      )}
      {preview && (
        <div className="modal-backdrop" onClick={()=>setPreview(null)}>
          <img src={preview} alt="비품 사진 미리보기" style={{maxWidth:'90vw',maxHeight:'90vh',borderRadius:8}}/>
        </div>
      )}
    </div>
  )
}
