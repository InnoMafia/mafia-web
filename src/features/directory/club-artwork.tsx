import type { Club } from './api'
import './club-artwork.css'

// Keep the existing purchase keys so previously unlocked styles stay available.
export const clubThemes = {
  none: { title: 'Без оформления', className: '' },
  monogram: { title: 'Аметист', className: 'amethyst' },
  city: { title: 'Лунная ночь', className: 'moonlight' },
  seal: { title: 'Ар-деко', className: 'art-deco' },
} satisfies Record<Club['clubStyle'], { title: string; className: string }>

export function ClubArtwork({ style }: { style: Club['clubStyle'] }) {
  if (style === 'none') return null
  return (
    <span
      aria-hidden="true"
      className={'club-art club-art-' + clubThemes[style].className}
    />
  )
}
