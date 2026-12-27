import { useSyncedState } from '../useSyncedState.js'
import { noticePhotoKey } from '../noticePhotos.js'

// 공지 사진 하나를 보여주는 컴포넌트. 사진은 공지별 별도 문서에서 따로 불러온다.
export default function NoticePhoto({ noticeId, alt, style, onClick }) {
  const [dataUrl] = useSyncedState(noticePhotoKey(noticeId), '')
  if (!dataUrl) return null
  return <img src={dataUrl} alt={alt || ''} style={style} onClick={onClick ? () => onClick(dataUrl) : undefined} />
}
