import { Popover } from '@base-ui/react/popover'
import { Info } from '@/components/icons'
import { useState, useCallback, type ReactNode } from 'react'
import './info-hint.css'

export function InfoHint({
  label,
  children,
}: {
  label: string
  children: ReactNode
}) {
  // A native modal dialog makes portals outside it inert.
  const [dialog, setDialog] = useState<HTMLDialogElement | null>(null)
  const trigger = useCallback((node: HTMLElement | null) => {
    setDialog(node?.closest('dialog') ?? null)
  }, [])
  return (
    <Popover.Root>
      <Popover.Trigger
        ref={trigger}
        type="button"
        className="info-trigger"
        aria-label={label}
      >
        <Info size={16} aria-hidden />
      </Popover.Trigger>
      <Popover.Portal container={dialog ?? undefined}>
        <Popover.Positioner
          sideOffset={6}
          collisionPadding={12}
          className="info-position"
        >
          <Popover.Popup className="info-popup" aria-label={label}>
            {children}
          </Popover.Popup>
        </Popover.Positioner>
      </Popover.Portal>
    </Popover.Root>
  )
}
