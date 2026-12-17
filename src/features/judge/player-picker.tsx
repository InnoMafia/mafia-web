import { Button } from '@/components/ui/button'
import { useRef, useState } from 'react'
import { placeOf, playerLabel, type Game } from './game-state'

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
  onChange: (ids: number[]) => void
  onClose: () => void
}) {
  const form = useRef<HTMLFormElement>(null)
  const [text, setText] = useState(() =>
    chosen.map((id) => placeOf(game, id)).join(' '),
  )
  const matches = text.match(/10|[1-9]/g) ?? []
  const selected = [...new Set(matches)]
    .slice(0, limit)
    .map((place) => game.players[Number(place) - 1].seat)

  return (
    <div className="judge-picker">
      <form
        ref={form}
        className="judge-controls"
        onSubmit={(event) => {
          event.preventDefault()
          const input = event.currentTarget.elements.namedItem('places')
          if (!(input instanceof HTMLInputElement)) return
          if (text.trim() && !matches.length) {
            input.setCustomValidity('Введите номера игроков от 1 до 10')
            input.reportValidity()
            return
          }
          onChange(selected)
          onClose()
        }}
      >
        <input
          className="judge-field"
          name="places"
          aria-label={label + ' с клавиатуры'}
          placeholder="2 9 10"
          maxLength={60}
          value={text}
          onChange={(event) => {
            event.currentTarget.setCustomValidity('')
            setText(event.currentTarget.value)
          }}
        />
        <Button className="judge-compact judge-primary" type="submit">
          Готово
        </Button>
      </form>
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
              onKeyDown={(event) => {
                if (event.key !== 'Enter' || event.nativeEvent.isComposing)
                  return
                event.preventDefault()
                form.current?.requestSubmit()
              }}
              onClick={() => {
                const next = picked
                  ? selected.filter((pick) => pick !== id)
                  : limit === 1
                    ? [id]
                    : [...selected, id]
                const input = form.current?.elements.namedItem('places')
                if (input instanceof HTMLInputElement)
                  input.setCustomValidity('')
                setText(next.map((pick) => placeOf(game, pick)).join(' '))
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
