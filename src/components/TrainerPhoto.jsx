import { useSyncedState } from '../useSyncedState.js'
import { trainerPhotoKey } from '../trainerPhotos.js'

// 트레이너 프로필 사진 하나를 보여주는 컴포넌트. 사진은 트레이너별 별도 문서에서 따로 불러온다.
export default function TrainerPhoto({ trainerName, alt, style }) {
  const [dataUrl] = useSyncedState(trainerPhotoKey(trainerName), '')
  if (!dataUrl) return null
  return <img src={dataUrl} alt={alt || ''} style={style} />
}
