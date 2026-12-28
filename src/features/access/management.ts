import type { useAccount } from './account'

type Account = ReturnType<typeof useAccount>
export const inAdmin = /^\/admin(?:\/|$)/.test(location.pathname)
export const extra = (u: Account, id: string, key: string) =>
  !!u.permissions[id]?.includes(key)
export const site = (u: Account, key: string) =>
  u.admin || extra(u, 'site', key)
export const clubRight = (u: Account, id: string, key: string) =>
  !!u.clubs[id] ||
  extra(u, id, key) ||
  (!!u.clubJudge[id] && ['review', 'rating.create'].includes(key))
export function eventRight(u: Account, id: string, key: string) {
  if (key === 'annul') return !!u.manage[id] || extra(u, id, key)
  if (key === 'broadcast')
    return !!u.manage[id] || !!u.operator[id] || extra(u, id, key)
  return (
    !!(u.manage[id] || u.organizer[id]) ||
    extra(u, id, key) ||
    (!!u.judge[id] &&
      [
        'play',
        'own',
        'edit',
        'members',
        'stages',
        'generate',
        'seat',
        'officials',
        'finish',
      ].includes(key))
  )
}
export function gameControl(
  u: Account,
  id: string,
  canEdit?: boolean,
  table?: number,
) {
  return (
    canEdit !== false &&
    !!(
      (inAdmin && u.admin) ||
      eventRight(u, id, 'play') ||
      eventRight(u, id, 'own') ||
      eventRight(u, id, 'edit') ||
      (table && u.referee[id] === table)
    )
  )
}
export const adminPrefix = inAdmin ? '/admin' : ''

export function canManageEvent(user: Account, id: string) {
  return (
    user.permissions[id]?.length ||
    user.manage[id] ||
    user.organizer[id] ||
    user.judge[id] ||
    user.operator[id]
  )
}

export function hasPanel(user: Account) {
  return Boolean(user.id && (user.admin || user.permissions.site?.length))
}
