import type { Club } from './api'
import './club-artwork.css'

export function ClubArtwork({ style }: { style: Club['clubStyle'] }) {
  if (style === 'none') return null
  return (
    <span
      aria-hidden="true"
      className="scene-art club-art"
      data-club-art=""
      data-background={style}
    />
  )
}
