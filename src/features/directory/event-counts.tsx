import { Gamepad2, Users } from '@/components/icons'

export function EventCounts({
  players,
  games,
}: {
  players: number
  games?: number
}) {
  return (
    <>
      {players > 0 && (
        <span role="img" aria-label={'Игроков: ' + players} title="Игроки">
          <Users aria-hidden size={15} />
          <b>{players}</b>
        </span>
      )}
      {games != null && games > 0 && (
        <span role="img" aria-label={'Игр: ' + games} title="Игры">
          <Gamepad2 aria-hidden size={15} />
          <b>{games}</b>
        </span>
      )}
    </>
  )
}
