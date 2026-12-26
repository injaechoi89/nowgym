import { useSyncedState } from '../useSyncedState.js'
import { exercisePhotoKey } from '../exercisePhotos.js'

// 운동 종목 사진 하나를 보여주는 컴포넌트. 사진은 종목별 별도 문서에서 따로 불러온다.
export default function ExercisePhoto({ exerciseId, alt, style, onClick }) {
  const [dataUrl] = useSyncedState(exercisePhotoKey(exerciseId), '')
  if (!dataUrl) return null
  return <img src={dataUrl} alt={alt || ''} style={style} onClick={onClick ? () => onClick(dataUrl) : undefined}/>
}
