import don from '@/assets/don.svg'
import mafia from '@/assets/mafia.png'
import sheriff from '@/assets/sheriff.svg'
import { roleLabels, type Player } from './game-state'

const icons = { sheriff, mafia, don }

export function RoleIcon({ role }: { role: Player['role'] }) {
  if (role === 'civilian' || role === 'unassigned') return null
  return (
    <img
      className="inline-block h-6 w-7 object-contain"
      src={icons[role]}
      alt={roleLabels[role]}
      title={roleLabels[role]}
    />
  )
}
