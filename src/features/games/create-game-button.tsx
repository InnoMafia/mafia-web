import { Button } from '@/components/ui/button'
import { Plus } from 'lucide-react'
import { useState } from 'react'
import { createSavedGame, judgePath, type GameSettings } from './game-api'

export function CreateGameButton({
  label,
  className,
  settings,
  beforeCreate,
}: {
  label: string
  className?: string
  settings?: GameSettings
  beforeCreate?: () => Promise<void>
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
            await beforeCreate?.()
            const saved = await createSavedGame(settings)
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
