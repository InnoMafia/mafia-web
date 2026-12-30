import civilian from '@/assets/civilian.svg'
import don from '@/assets/don.svg'
import mafia from '@/assets/mafia.svg'
import sheriff from '@/assets/sheriff.svg'
import { roleLabels, type Player } from './game-state'

const icons = { civilian, unassigned: civilian, sheriff, mafia, don }

export function RoleIcon({ role }: { role: Player['role'] }) {
  return (
    <img
      className="inline-block h-6 w-7 object-contain"
      src={icons[role]}
      alt={roleLabels[role]}
      title={roleLabels[role]}
    />
  )
}
