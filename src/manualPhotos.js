// 운영 매뉴얼 항목 사진도 공지 사진과 같은 이유로 사진 한 장당 별도 문서에 저장합니다
// (exercisePhotos.js 참고 — 여러 장을 한 문서에 몰아넣으면 Firestore 문서당 1MB 한도에 가까워짐).
export const manualPhotoKey = (photoId) => `nowgym-manual-photo-${photoId}`
