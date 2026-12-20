import { useAccount } from '../access/account'
import { useState } from 'react'
import { Button } from '@/components/ui/button'
import {
  eventLink,
  matchPlayer,
  publish,
  type Competition,
  type Profile,
} from './api'
export function Seating({
  event,
  players,
}: {
  event: Competition
  players: Profile[]
}) {
  const u = useAccount()
  const approved = u.entries
    .filter(
      (a) =>
        a.scope === 'tournament' &&
        a.target === event.id &&
        a.status === 'accepted',
    )
    .map((a) => a.playerId)
  const [ids, setIds] = useState(event.roster.length ? event.roster : approved)
  const [filter, setFilter] = useState('')
  const [issue, setIssue] = useState('')
  const [busy, setBusy] = useState(false)
  const ready = ids.length >= 10 && ids.length % 10 === 0
  function swap(i: number, j: number) {
    const next = [...ids]
    ;[next[i], next[j]] = [next[j], next[i]]
    setIds(next)
  }
  return (
    <section>
      <div className="dir-line dir-toolbar">
        <h2>
          Тур {event.rounds + 1} · {ids.length} мест
        </h2>
        <Button
          className="dir-edit"
          disabled={ids.length < 2 || busy}
          onClick={() => {
            const next = ids.slice()
            for (let i = next.length - 1; i > 0; i--) {
              const j = Math.floor(Math.random() * (i + 1))
              ;[next[i], next[j]] = [next[j], next[i]]
            }
            setIds(next)
          }}
        >
          Перемешать
        </Button>
        <Button
          className="app-primary"
          disabled={!ready || busy}
          onClick={async () => {
            setIssue('')
            setBusy(true)
            try {
              await publish(event, ids)
              window.location.assign(eventLink(event) + '/games')
            } catch (err) {
              setIssue(err instanceof Error ? err.message : 'Ошибка публикации')
              setBusy(false)
            }
          }}
        >
          Опубликовать тур
        </Button>
      </div>
      {issue && <p role="alert">{issue}</p>}
      {approved.length > 0 && (
        <Button
          className="dir-edit mb-3"
          disabled={busy}
          onClick={() => setIds([...new Set([...ids, ...approved])])}
        >
          Добавить одобренных · {approved.length}
        </Button>
      )}
      <div className="dir-seats">
        <div className="dir-form app-panel">
          <label>
            Участники
            <input
              value={filter}
              placeholder="Ник или @alias"
              onChange={(ev) => setFilter(ev.target.value)}
            />
          </label>
          <div className="dir-pick">
            {players
              .filter((p) => matchPlayer(p, filter))
              .map((p) => (
                <label key={p.id}>
                  <input
                    type="checkbox"
                    checked={ids.includes(p.id)}
                    disabled={busy}
                    onChange={(ev) =>
                      setIds(
                        ev.target.checked
                          ? [...ids, p.id]
                          : ids.filter((id) => id !== p.id),
                      )
                    }
                  />
                  {p.name} <small>@{p.alias}</small>
                </label>
              ))}
          </div>
          <a href="/players" target="_blank" rel="noreferrer">
            Каталог игроков ↗
          </a>
        </div>
        <div>
          {!ready && (
            <p className="text-muted-foreground mb-4">
              Добавьте ещё {10 - (ids.length % 10)} игроков для полного стола.
              После публикации места закрепятся за игроками.
            </p>
          )}
          <div className="dir-grid">
            {Array.from({ length: Math.ceil(ids.length / 10) }, (_, t) => (
              <div className="dir-form app-panel" key={t}>
                <h3>Стол {t + 1}</h3>
                {ids.slice(t * 10, t * 10 + 10).map((id, k) => {
                  const p = players.find((p) => p.id === id)
                  const i = t * 10 + k
                  return (
                    <div key={id} className="dir-line">
                      <span>{k + 1}</span>
                      <b>
                        {p?.name} <small>@{p?.alias}</small>
                      </b>
                      <button
                        aria-label={'Выше ' + p?.name}
                        disabled={!i || busy}
                        onClick={() => swap(i, i - 1)}
                      >
                        ↑
                      </button>
                      <button
                        aria-label={'Ниже ' + p?.name}
                        disabled={i === ids.length - 1 || busy}
                        onClick={() => swap(i, i + 1)}
                      >
                        ↓
                      </button>
                    </div>
                  )
                })}
              </div>
            ))}
          </div>
        </div>
      </div>
    </section>
  )
}
