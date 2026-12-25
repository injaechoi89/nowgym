import { useSyncedState } from '../useSyncedState.js'
import { supplyPhotoKey } from '../supplyPhotos.js'

// 비품 사진 하나를 보여주는 컴포넌트. 사진은 비품별 별도 문서에서 따로 불러온다.
export default function SupplyPhoto({ supplyId, alt, style, onClick }) {
  const [dataUrl] = useSyncedState(supplyPhotoKey(supplyId), '')
  if (!dataUrl) return null
  return <img src={dataUrl} alt={alt || ''} style={style} onClick={onClick ? () => onClick(dataUrl) : undefined} />
}
