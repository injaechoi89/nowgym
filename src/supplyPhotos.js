// 비품 사진도 운동 종목·트레이너 사진과 같은 이유로 비품 하나당 별도 문서에 저장합니다
// (exercisePhotos.js 참고 — 여러 장을 한 문서에 몰아넣으면 Firestore 문서당 1MB 한도에 가까워짐).
export const supplyPhotoKey = (supplyId) => `nowgym-supply-photo-${supplyId}`
