import { Popover } from '@base-ui/react/popover'
import {
  Ellipsis,
  Settings2,
  UserMinus,
  UserRoundPlus,
} from '@/components/icons'
import { useEffect, useRef, useState } from 'react'
import { RightsDialog, type grantPolicy } from '../access/rights'
import { useAccessChange } from '../access/account'
import type { Club, Profile } from './api'

type Member = { club: Club; player: Profile }

function RemoveMember({ club, player, close }: Member & { close: () => void }) {
  const dialog = useRef<HTMLDialogElement>(null)
  const { busy, change, error } = useAccessChange('club', club.id)
  useEffect(() => {
    dialog.current?.showModal()
  }, [])
  return (
    <dialog
      ref={dialog}
      className="dir-dialog leave-dialog"
      aria-label="Исключить из клуба"
      onCancel={(ev) => {
        if (busy) ev.preventDefault()
      }}
      onClose={close}
    >
      <h2>Исключить из клуба?</h2>
      <p>
        <strong>
          {player.name} (@{player.alias})
        </strong>{' '}
        покинет клуб «{club.name}». История игр сохранится.
      </p>
      {error && <p role="alert">{error}</p>}
      <div className="settings-save">
        <button
          type="button"
          disabled={busy}
          className="dir-edit"
          onClick={() => dialog.current?.close()}
        >
          Отмена
        </button>
        <button
          type="button"
          disabled={busy}
          className="dir-edit danger"
          onClick={async () => {
            if (await change('kick', player.id)) dialog.current?.close()
          }}
        >
          Исключить
        </button>
      </div>
    </dialog>
  )
}

export type ClubActions = {
  club: Club
  canRemove: boolean
  policy?: ReturnType<typeof grantPolicy>
}

export function MemberActions({
  player,
  club,
  canRemove,
  policy,
}: ClubActions & { player: Profile }) {
  const [action, setAction] = useState<'remove' | 'assign'>()
  const assigned = policy?.byID.has(player.id)
  const close = () => setAction(undefined)
  return (
    <>
      <Popover.Root>
        <Popover.Trigger
          className="member-trigger"
          title="Действия"
          aria-label={'Действия · ' + player.alias}
        >
          <Ellipsis size={21} />
        </Popover.Trigger>
        <Popover.Portal>
          <Popover.Positioner align="end" sideOffset={6} className="z-50">
            <Popover.Popup className="nav-popup member-popup">
              <Popover.Title>@{player.alias}</Popover.Title>
              {policy && (
                <Popover.Close
                  className="member-assign"
                  onClick={() => setAction('assign')}
                >
                  {assigned ? <Settings2 /> : <UserRoundPlus />}
                  {assigned ? 'Изменить права' : 'Назначить администратором'}
                </Popover.Close>
              )}
              {canRemove && (
                <Popover.Close
                  className="member-remove"
                  onClick={() => setAction('remove')}
                >
                  <UserMinus />
                  Исключить из клуба
                </Popover.Close>
              )}
            </Popover.Popup>
          </Popover.Positioner>
        </Popover.Portal>
      </Popover.Root>
      {policy && action === 'assign' && (
        <RightsDialog policy={policy} initialPlayer={player} onClose={close} />
      )}
      {canRemove && action === 'remove' && (
        <RemoveMember club={club} player={player} close={close} />
      )}
    </>
  )
}
