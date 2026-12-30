import { Button } from '@/components/ui/button'
import { Plus } from '@/components/icons'
import { useState } from 'react'
import { createSavedGame, judgePath } from './game-api'

export function CreateGameButton({
  label,
  eventId,
  className,
}: {
  label: string
  eventId: string
  className?: string
}) {
  const [failed, setFailed] = useState(false)
  const [creating, setCreating] = useState(false)

  return (
    <div>
      <Button
        className={className}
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
        <Plus size={16} aria-hidden="true" /> {label}
      </Button>
      {failed && (
        <p className="mt-1 text-xs text-red-300" role="alert">
          Не удалось создать игру на сервере.
        </p>
      )}
    </div>
  )
}
