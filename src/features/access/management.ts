import type { useAccount } from './account'

type Account = ReturnType<typeof useAccount>
export const inAdmin = /^\/admin(?:\/|$)/.test(location.pathname)
export const adminPrefix = inAdmin ? '/admin' : ''

export function canManageEvent(user: Account, id: string) {
  return (
    user.manage[id] || user.organizer[id] || user.judge[id] || user.operator[id]
  )
}

export function hasPanel(user: Account) {
  return Boolean(user.id && user.admin)
}
