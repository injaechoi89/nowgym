// 운동 종목 사진을 운동 종목 하나당 별도의 Firestore 문서(app_state 컬렉션)에 저장하기 위한 키.
// 예전에는 모든 종목의 사진(base64)을 'nowgym-exercises' 문서 하나에 다 몰아넣어서, 종목에
// 사진을 몇 장만 추가해도 Firestore 문서당 1MB 한도에 가까워지는 문제가 있었다. 사진을 종목별로
// 쪼개서 각자 자기 문서에 저장하면 종목이 아무리 늘어나도 'nowgym-exercises' 문서는 작게 유지된다.
export const exercisePhotoKey = (exerciseId) => `nowgym-exercise-photo-${exerciseId}`
