import { CreateButton } from '@/components/create-button'
import { quantity } from '@/lib/quantity'
import { PlayerAvatar } from './player-card'
import { InfoHint } from '@/components/info-hint'
import { adminPrefix } from '../access/management'
import { useState } from 'react'
import { identify, meetings, type Props } from './tournament-api'
export function Placement({
  c,
  d,
  e,
  save,
  fail,
  create,
}: Props & { create?: boolean }) {
  const [stage, set] = useState(0)
  const [replace, toggle] = useState(false)
  const x = c.Stages[stage]
  if (!x) return <p>Сначала добавьте стадию турнира.</p>
  const start = 1 + c.Stages.slice(0, stage).reduce((a, s) => a + s.Rounds, 0)
  const games = c.Fixtures.filter(
    (f) => f.Round >= start && f.Round < start + x.Rounds,
  )
  const n = games.filter((f) => f.Players.length).length
  async function upload(file: File) {
    try {
      const seats: Record<number, string[]> = {}
      for (const line of (await file.text()).split(/\r?\n/)) {
        if (!line.trim()) continue
        const [r, t, p, nick, ...extra] = line.split(/[;,\t]/)
        if (
          !nick ||
          extra.length ||
          ![r, t, p].every((v) => Number.isInteger(+v) && +v >= 1) ||
          +r < start ||
          +r >= start + x.Rounds ||
          +t > x.Count / 10 ||
          +p > 10
        )
          throw Error('Проверьте строку «' + line + '»')
        const row = (seats[+r] ??= Array(x.Count).fill(''))
        const i = (+t - 1) * 10 + (+p - 1)
        if (row[i]) throw Error('Место повторяется: ' + line)
        row[i] = identify(d, nick)
      }
      await save('import', { Stage: stage, Seats: seats, Replace: replace })
    } catch (err) {
      fail(String(err))
    }
  }
  return (
    <div className="cup-stack">
      <select
        aria-label="Стадия"
        value={stage}
        onChange={(ev) => set(+ev.target.value)}
      >
        {c.Stages.map((s, i) => (
          <option value={i} key={i}>
            {s.Name}
          </option>
        ))}
      </select>
      <div className="cup-line">
        <b>
          Туры {start}–{start + x.Rounds - 1}
        </b>
        <span>
          {quantity(x.Count / 10, 'стол', 'стола', 'столов')}, {x.Count} игроков
        </span>
      </div>
      <p>
        Создано {games.length} из {(x.Rounds * x.Count) / 10} игр, с рассадкой{' '}
        {n}
      </p>
      {create ? (
        <div>
          <CreateButton
            disabled={games.length === (x.Rounds * x.Count) / 10}
            onClick={() => save('create', { Stage: stage })}
          >
            Создать игры
          </CreateButton>
        </div>
      ) : (
        <>
          <label>
            <input
              type="checkbox"
              checked={replace}
              onChange={(ev) => toggle(ev.target.checked)}
            />
            Перезаписать рассадку неначатых игр
          </label>
          <div className="cup-tools">
            <CreateButton
              disabled={!games.length}
              onClick={() => save('seat', { Stage: stage, Replace: replace })}
            >
              Создать рассадку
            </CreateButton>
            <InfoHint label="Как формируется рассадка">
              {x.Swiss
                ? 'Следующий тур формируется по текущим местам после завершения предыдущего.'
                : 'Игроки распределяются с учётом прошлых встреч и занятых ранее номеров.'}
            </InfoHint>
            <label className="dir-edit">
              Загрузить CSV
              <input
                type="file"
                hidden
                accept=".csv"
                onChange={(ev) => {
                  const file = ev.target.files?.[0]
                  ev.target.value = ''
                  if (file) void upload(file)
                }}
              />
            </label>
            <a href={adminPrefix + '/tournaments/' + e.id + '/games'}>
              Открыть игры
            </a>
          </div>
          <p>
            CSV без заголовка, полный тур. Порядок полей — тур, стол, место, ник
            или @алиас. Пример строки — {start},1,1,@player
          </p>
          {!!games.length && (
            <Manual
              key={stage + '-' + c.Version}
              c={c}
              d={d}
              stage={stage}
              start={start}
              save={save}
            />
          )}
          {meetings(c).map(([v, count]) => (
            <div key={v} className="cup-line">
              <span>Встреч {v}</span>
              <b>Пар {count}</b>
            </div>
          ))}
        </>
      )}
    </div>
  )
}

function Manual({
  c,
  d,
  start,
  stage,
  save,
}: Pick<Props, 'c' | 'd' | 'save'> & { stage: number; start: number }) {
  const x = c.Stages[stage]
  const [round, setRound] = useState(start)
  const [draft, setDraft] = useState<string[]>()
  const fixtures = c.Fixtures.filter((f) => f.Round === round)
  const eligible = c.Members.filter((m) => m.Confirmed && !m.DQ).map(
    (m) => m.ID,
  )
  const ids =
    draft ??
    fixtures.flatMap((f) =>
      f.Players.length ? f.Players : Array<string>(10).fill(''),
    )
  const profiles = new Map(d.players.map((p) => [p.id, p]))
  const choices = [...new Set([...eligible, ...ids.filter(Boolean)])]
  return (
    <details>
      <summary className="cursor-pointer">Ручная рассадка</summary>
      <div className="cup-tools">
        <select
          value={round}
          aria-label="Тур для ручной рассадки"
          onChange={(ev) => {
            setRound(+ev.target.value)
            setDraft(undefined)
          }}
        >
          {Array.from({ length: x.Rounds }, (_, i) => (
            <option key={i} value={start + i}>
              Тур {start + i}
            </option>
          ))}
        </select>
        <button
          className="dir-edit"
          disabled={eligible.length < x.Count || fixtures.some((f) => f.Locked)}
          onClick={() => setDraft(eligible.slice(0, x.Count))}
        >
          По списку участников
        </button>
      </div>
      <p>
        Если игрок уже сидит за столом, он поменяется местами с выбранным
        игроком. Начатые игры защищены.
      </p>
      <div className="cup-grid">
        {fixtures.map((f, j) => (
          <section key={f.ID}>
            <h2>Стол {f.Table}</h2>
            {ids.slice(j * 10, j * 10 + 10).map((id, i) => {
              const pos = j * 10 + i
              const player = profiles.get(id)
              return (
                <label className="cup-seat" key={pos}>
                  <small>{i + 1}</small>
                  {player && (
                    <span className="player-compact">
                      <PlayerAvatar player={player} />
                    </span>
                  )}
                  <select
                    data-nick={player?.appearance.nicknameColor}
                    disabled={f.Locked}
                    value={id}
                    onChange={(ev) => {
                      const next = ids.slice()
                      const other = ids.indexOf(ev.target.value)
                      if (other >= 0 && ev.target.value) next[other] = id
                      next[pos] = ev.target.value
                      setDraft(next)
                    }}
                  >
                    <option value="">Выберите игрока</option>
                    {choices.map((pid) => (
                      <option
                        key={pid}
                        value={pid}
                        disabled={
                          !eligible.includes(pid) ||
                          fixtures[Math.floor(ids.indexOf(pid) / 10)]?.Locked
                        }
                      >
                        {profiles.get(pid)?.name} @{profiles.get(pid)?.alias}
                      </option>
                    ))}
                  </select>
                </label>
              )
            })}
          </section>
        ))}
      </div>
      <button
        className="app-primary"
        disabled={ids.length !== x.Count || ids.includes('') || !draft}
        onClick={() =>
          save('import', {
            Stage: stage,
            Replace: true,
            Seats: { [round]: ids },
          })
        }
      >
        Сохранить рассадку тура
      </button>
    </details>
  )
}
