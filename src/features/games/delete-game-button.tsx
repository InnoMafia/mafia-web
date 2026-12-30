import { AlertDialog } from '@base-ui/react/alert-dialog'
import { Trash2 } from '@/components/icons'
import { useState } from 'react'
import { Button } from '@/components/ui/button'
import { deleteSavedGame } from './game-api'

export function DeleteGameButton({
  id,
  number,
  onDeleted,
}: {
  id: string
  number: number
  onDeleted: (id: string) => void
}) {
  const [open, setOpen] = useState(false)
  const [pending, setPending] = useState(false)
  const [failed, setFailed] = useState(false)

  async function remove() {
    setPending(true)
    setFailed(false)
    try {
      await deleteSavedGame(id)
      setOpen(false)
      onDeleted(id)
    } catch {
      setFailed(true)
    } finally {
      setPending(false)
    }
  }

  return (
    <AlertDialog.Root
      open={open}
      onOpenChange={(next) => {
        if (pending) return
        setFailed(false)
        setOpen(next)
      }}
    >
      <AlertDialog.Trigger
        aria-label={'Удалить игру ' + number}
        title="Удалить игру"
        className="inline-grid size-8 cursor-pointer place-items-center rounded-md hover:bg-white/15 focus-visible:outline-2"
      >
        <Trash2 className="size-4" aria-hidden="true" />
      </AlertDialog.Trigger>
      <AlertDialog.Portal>
        <AlertDialog.Backdrop className="fixed inset-0 z-30 bg-black/70" />
        <AlertDialog.Popup className="border-border bg-card text-card-foreground fixed top-1/2 left-1/2 z-40 w-[calc(100%-2rem)] max-w-sm -translate-x-1/2 -translate-y-1/2 rounded-xl border p-5 shadow-xl">
          <AlertDialog.Title className="text-lg font-semibold">
            Удалить игру {number}?
          </AlertDialog.Title>
          <AlertDialog.Description className="text-muted-foreground mt-2 text-sm">
            Игра исчезнет из списка и станет недоступна по ссылке.
          </AlertDialog.Description>
          {failed && (
            <p className="mt-3 text-sm text-red-300" role="alert">
              Не удалось удалить игру. Попробуйте ещё раз.
            </p>
          )}
          <div className="mt-5 flex flex-wrap justify-end gap-2">
            <AlertDialog.Close
              disabled={pending}
              className="border-border hover:bg-accent rounded-lg border px-4 py-2 text-sm font-medium disabled:opacity-50"
            >
              Отмена
            </AlertDialog.Close>
            <Button
              className="bg-red-700 text-white hover:bg-red-800"
              disabled={pending}
              onClick={() => void remove()}
            >
              {pending ? 'Удаляем…' : 'Удалить игру'}
            </Button>
          </div>
        </AlertDialog.Popup>
      </AlertDialog.Portal>
    </AlertDialog.Root>
  )
}
