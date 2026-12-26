import { adb } from './firebaseAdmin.js'

// src/docStore.js와 동일한 저장 방식(app_state 컬렉션, 문서당 json 문자열 한 필드)을 서버에서 읽습니다.
function deserialize(text) {
  return JSON.parse(text, (_key, v) => (v && typeof v === 'object' && v.__isDate ? new Date(v.iso) : v))
}

export async function readStore(key, fallback) {
  const snap = await adb.collection('app_state').doc(key).get()
  if (!snap.exists) return fallback
  const json = snap.data().json
  if (typeof json !== 'string') return fallback
  try {
    return deserialize(json)
  } catch {
    return fallback
  }
}

// src/docStore.js와 동일한 직렬화 방식으로 서버(크론)에서 값을 저장합니다.
// 예: 알림톡 중복 발송을 막기 위한 "이미 보냄" 플래그를 크론이 직접 기록할 때 씁니다.
function serialize(value) {
  return JSON.stringify(value, (_key, v) => (v instanceof Date ? { __isDate: true, iso: v.toISOString() } : v))
}

export async function writeStore(key, value) {
  await adb.collection('app_state').doc(key).set({ json: serialize(value), updatedAt: Date.now() })
}
