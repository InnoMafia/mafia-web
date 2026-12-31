import { CreateButton } from '@/components/create-button'
import { useState } from 'react'
import { createSavedGame, judgePath } from './game-api'

export function CreateGameButton({
  label,
  eventId,
}: {
  label: string
  eventId: string
}) {
  const [failed, setFailed] = useState(false)
  const [creating, setCreating] = useState(false)

  return (
    <div>
      <CreateButton
        disabled={creating}
        onClick={async () => {
          setFailed(false)
          setCreating(true)
          try {
            const saved = await createSavedGame(eventId)
            window.location.assign(judgePath(saved.id))
          } catch {
            setFailed(true)
          } finally {
            setCreating(false)
          }
        }}
      >
        {label}
      </CreateButton>
      {failed && (
        <p className="mt-1 text-xs text-red-300" role="alert">
          Не удалось создать игру на сервере.
        </p>
      )}
    </div>
  )
}
