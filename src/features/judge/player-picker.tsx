import { Button } from '@/components/ui/button'
import { useEffect, useEffectEvent, useRef, useState } from 'react'
import { placeOf, playerLabel, type Game } from './game-state'

function parsePicks(text: string, game: Game, limit: number) {
  const matches = text.match(/10|[1-9]/g) ?? []
  return [...new Set(matches)]
    .slice(0, limit)
    .map((place) => game.players[Number(place) - 1].seat)
}

export function PlayerPicker({
  game,
  chosen,
  limit = 10,
  label,
  onChange,
  onClose,
}: {
  game: Game
  chosen: number[]
  limit?: number
  label: string
  onChange: (ids: number[], done: (accepted: boolean) => void) => void
  onClose: () => void
}) {
  const input = useRef<HTMLInputElement>(null)
  const [draft, setDraft] = useState<string | null>(null)
  const [failed, setFailed] = useState(false)
  const lastSent = useRef<number[] | null>(null)
  const timeout = useRef<number | undefined>(undefined)
  const format = (ids: number[]) => ids.map((id) => placeOf(game, id)).join(' ')
  const text = draft ?? format(chosen)
  const selected = parsePicks(text, game, limit)

  const flush = useEffectEvent(() => {
    if (draft !== null && input.current?.validity.valid) save(selected)
  })

  useEffect(() => {
    input.current?.focus()
    input.current?.select()
    const onPageHide = () => flush()
    window.addEventListener('pagehide', onPageHide)
    return () => {
      window.clearTimeout(timeout.current)
      window.removeEventListener('pagehide', onPageHide)
    }
  }, [])

  function save(ids: number[]) {
    window.clearTimeout(timeout.current)
    setFailed(false)
    if (ids.join() === (lastSent.current ?? chosen).join()) return
    lastSent.current = ids
    onChange(ids, (accepted) => {
      if (lastSent.current !== ids) return
      if (!accepted) lastSent.current = null
      setFailed(!accepted)
    })
  }

  function update(value: string, immediate = false) {
    window.clearTimeout(timeout.current)
    setDraft(value)
    const ids = parsePicks(value, game, limit)
    const invalid = value.trim() && !ids.length
    input.current?.setCustomValidity(
      invalid ? 'Введите номера игроков от 1 до 10' : '',
    )
    if (invalid) return
    if (immediate) {
      save(ids)
      return
    }
    // A premature 1 while typing 10 can remove player 1 from the other colour.
    timeout.current = window.setTimeout(
      () => save(ids),
      value.endsWith('1') ? 550 : 150,
    )
  }

  return (
    <div
      className="judge-picker"
      onBlur={(event) => {
        if (
          !event.currentTarget.contains(event.relatedTarget) &&
          draft !== null &&
          input.current?.validity.valid
        )
          save(selected)
      }}
    >
      <form
        className="judge-controls"
        onSubmit={(event) => {
          event.preventDefault()
          save(selected)
          onClose()
        }}
      >
        <input
          ref={input}
          className="judge-field"
          name="places"
          inputMode="numeric"
          autoComplete="off"
          aria-label={label + ' с клавиатуры'}
          placeholder="2 9 10"
          maxLength={60}
          value={text}
          onChange={(event) => update(event.currentTarget.value)}
        />
        <Button className="judge-compact judge-primary" type="submit">
          Готово
        </Button>
      </form>
      {failed && (
        <span role="alert">
          Не удалось сохранить. Нажмите «Готово», чтобы повторить.
        </span>
      )}
      <div className="judge-controls" role="group" aria-label={label}>
        {game.players.map((player, index) => {
          const id = player.seat
          const picked = selected.includes(id)
          return (
            <Button
              key={id}
              className="judge-icon-button"
              aria-label={label + ': ' + playerLabel(game, id)}
              aria-pressed={picked}
              disabled={!picked && selected.length >= limit && limit !== 1}
              onMouseDown={(event) => {
                if (document.activeElement === input.current)
                  event.preventDefault()
              }}
              onKeyDown={(event) => {
                if (event.key !== 'Enter' || event.nativeEvent.isComposing)
                  return
                event.preventDefault()
                input.current?.form?.requestSubmit()
              }}
              onClick={() => {
                const next = picked
                  ? selected.filter((pick) => pick !== id)
                  : limit === 1
                    ? [id]
                    : [...selected, id]
                update(format(next), true)
              }}
            >
              {index + 1}
            </Button>
          )
        })}
      </div>
    </div>
  )
}
