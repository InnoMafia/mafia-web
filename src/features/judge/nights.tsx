import shot from '@/assets/shot.svg'
import { Moon } from '@/components/icons'
import type { SendAction } from './game'
import { placeOf, playerLabel, type Game } from './game-state'
import { RoleIcon } from './role-icon'

const fields = [
  ['shot', 'Отстрел', 'Отстрел'],
  ['don', 'Проверка Дона', 'Дон'],
  ['sheriff', 'Проверка Шерифа', 'Шериф'],
] as const

function NightIcon({ field }: { field: (typeof fields)[number][0] }) {
  return (
    <span className="judge-night-icon" data-action={field} aria-hidden="true">
      {field === 'shot' ? <img src={shot} alt="" /> : <RoleIcon role={field} />}
    </span>
  )
}

export function Nights({ game, send }: { game: Game; send: SendAction }) {
  return (
    <section className="judge-nights" aria-label="Ночные действия">
      {game.nights.map((night, index) => (
        <details
          className="judge-panel"
          key={index}
          open={index >= game.nights.length - 2}
        >
          <summary>
            <Moon aria-hidden="true" />
            Ночь {index + 1}
            <span className="judge-night-preview">
              {!game.hideRoles &&
                fields.map(([field, label]) => {
                  const id = night[field]
                  return (
                    id && (
                      <span
                        key={field}
                        title={label + ' · ' + playerLabel(game, id)}
                      >
                        <NightIcon field={field} />
                        {placeOf(game, id)}
                      </span>
                    )
                  )
                })}
            </span>
          </summary>
          <div className="judge-night-fields">
            {fields.map(([field, label, name]) => {
              const check =
                field === 'shot' ? '' : game.shootingChecks[index][field]
              return (
                <label className="judge-night-field" key={field}>
                  <span title={label}>
                    <NightIcon field={field} />
                  </span>
                  <select
                    className="judge-field"
                    aria-label={name + ', ночь ' + (index + 1)}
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
                    <option value="">— не выбран —</option>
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
                  {check && <strong data-check={check}>{check}</strong>}
                </label>
              )
            })}
          </div>
        </details>
      ))}
    </section>
  )
}
