import { Button } from '@/components/ui/button'
import { Shuffle } from 'lucide-react'
import type { SendAction } from './game'
import type { Game, Player } from './game-state'

export function PlayerNameField({
  player,
  place,
  exitReason,
  send,
}: {
  player: Player
  place: number
  exitReason?: string
  send: SendAction
}) {
  return (
    <input
      key={player.name}
      className="judge-field judge-player-nick"
      aria-label={'Ник игрока ' + place}
      title={exitReason}
      defaultValue={player.name}
      maxLength={256}
      autoComplete="off"
      placeholder="Ник игрока"
      onBlur={(event) => {
        const name = event.currentTarget.value.trim()
        if (name !== player.name)
          send({ type: 'rename', id: player.seat, name })
      }}
      onKeyDown={(event) => {
        const isTab = event.key === 'Tab'
        if (
          (!isTab && event.key !== 'Enter') ||
          event.nativeEvent.isComposing ||
          event.altKey ||
          event.ctrlKey ||
          event.metaKey
        )
          return
        const input = event.currentTarget
        const fields = Array.from(
          input
            .closest('table')
            ?.querySelectorAll<HTMLInputElement>('input.judge-player-nick') ??
            [],
        )
        const step = isTab && event.shiftKey ? -1 : 1
        const next = fields[fields.indexOf(input) + step]
        if (next) {
          event.preventDefault()
          next.focus()
          next.select()
        } else if (!isTab) {
          event.preventDefault()
          input.blur()
        }
      }}
    />
  )
}

export function ShuffleSeating({
  game,
  send,
}: {
  game: Game
  send: SendAction
}) {
  const occupied = game.players.filter((player) => player.name.trim()).length
  return (
    <Button
      className="judge-compact judge-secondary"
      disabled={occupied < 2}
      onClick={() => send({ type: 'shuffleSeating' })}
    >
      <Shuffle aria-hidden="true" /> Перемешать
    </Button>
  )
}
