import type { SendAction } from './game'
import { playerLabel, type Game } from './game-state'

const fields = [
  ['shot', 'Отстрел'],
  ['don', 'Дон'],
  ['sheriff', 'Шериф'],
] as const

export function Nights({ game, send }: { game: Game; send: SendAction }) {
  return (
    <div className="judge-section judge-side-content">
      {game.nights.map((night, index) => (
        <details
          key={index}
          className="judge-inset"
          open={index >= game.nights.length - 2}
        >
          <summary>Ночь {index + 1}</summary>
          <div className="judge-section">
            {fields.map(([field, label]) => {
              const check =
                field === 'shot' ? '' : game.shootingChecks[index][field]
              return (
                <label className="judge-night-field" key={field}>
                  <span>
                    {label}
                    {check && <strong>{check}</strong>}
                  </span>
                  <select
                    className="judge-field"
                    aria-label={label + ', ночь ' + (index + 1)}
                    value={night[field] ?? ''}
                    onChange={(event) =>
                      send({
                        type: 'night',
                        index,
                        field,
                        id: Number(event.currentTarget.value) || null,
                      })
                    }
                  >
                    <option value="">—</option>
                    {game.players.map((p) => (
                      <option
                        key={p.seat}
                        value={p.seat}
                        disabled={!p.name && night[field] !== p.seat}
                      >
                        {playerLabel(game, p.seat)}
                      </option>
                    ))}
                  </select>
                </label>
              )
            })}
          </div>
        </details>
      ))}
    </div>
  )
}
