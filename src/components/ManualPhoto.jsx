import { useSyncedState } from '../useSyncedState.js'
import { manualPhotoKey } from '../manualPhotos.js'

// 운영 매뉴얼 사진 하나를 보여주는 컴포넌트. 사진은 사진별 별도 문서에서 따로 불러온다.
export default function ManualPhoto({ photoId, alt, style, onClick }) {
  const [dataUrl] = useSyncedState(manualPhotoKey(photoId), '')
  if (!dataUrl) return null
  return <img src={dataUrl} alt={alt || ''} style={style} onClick={onClick ? () => onClick(dataUrl) : undefined} />
}
