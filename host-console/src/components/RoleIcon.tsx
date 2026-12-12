import { Crosshair, Crown, Star } from 'lucide-react';
import type { Role } from '../state/types';
import { ROLE_COLORS, ROLE_LABELS } from '../state/roles';

/** Иконка роли для карточек игр: дон — корона, мафия — прицел, шериф — звезда. У мирных иконки нет. */
export function RoleIcon({ role, size = 16 }: { role: Role; size?: number }) {
  const props = { size, color: ROLE_COLORS[role], role: 'img', 'aria-label': ROLE_LABELS[role] } as const;
  if (role === 'don') return <Crown {...props} />;
  if (role === 'mafia') return <Crosshair {...props} />;
  if (role === 'sheriff') return <Star {...props} fill={ROLE_COLORS.sheriff} />;
  return null;
}
