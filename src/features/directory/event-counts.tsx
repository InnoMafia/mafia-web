import { Gamepad2, Layers, Users } from 'lucide-react'

export function EventCounts({
  players,
  games,
  rounds,
}: {
  players: number
  games?: number
  rounds?: number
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
      {rounds != null && rounds > 0 && (
        <span role="img" aria-label={'Туров: ' + rounds} title="Туры">
          <Layers aria-hidden size={15} />
          <b>{rounds}</b>
        </span>
      )}
    </>
  )
}
