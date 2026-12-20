import { useQuery, useQueryClient } from '@tanstack/react-query'
import { useState, useEffect } from 'react'
import { z } from 'zod'
import { Button } from '@/components/ui/button'
import { client, type GameSummary } from '../games/game-api'
import type { Competition } from '../directory/api'
import { outcomeLabels } from '../judge/game-state'

const frame = z.object({
  token: z.string().optional(),
  scene: z.enum(['off', 'table', 'result']),
  gameId: z.string(),
  logo: z.string(),
  title: z.string(),
  number: z.number(),
  day: z.number(),
  round: z.number(),
  table: z.number(),
  outcome: z.enum(['', 'mafia', 'civilian', 'draw']),
  players: z.array(
    z.object({
      name: z.string(),
      avatar: z.string(),
      place: z.number(),
      fouls: z.number(),
      points: z.number().optional(),
      status: z.string(),
    }),
  ),
})
const media = (v: string) => '/api/v1/images/' + v

function Overlay({ data }: { data?: z.infer<typeof frame> }) {
  if (!data || data.scene === 'off') return null
  const result = data.scene === 'result'
  return (
    <section className={'air-frame ' + (result ? 'is-result' : '')}>
      <header>
        {data.logo && <img src={media(data.logo)} alt="" />}
        <b>{data.title}</b>
        <span>
          Тур {data.round} · Стол {data.table} · Игра {data.number}
        </span>
      </header>
      <footer>
        <h2>
          {result && data.outcome
            ? outcomeLabels[data.outcome]
            : 'Круг ' + data.day}
        </h2>
        <div>
          {data.players.map((p) => (
            <article key={p.place} data-out={!result && p.status !== 'alive'}>
              <span>{p.place}</span>
              {p.avatar && <img src={media(p.avatar)} alt="" />}
              <b>{p.name}</b>
              {result ? (
                <strong>
                  {p.points?.toLocaleString('ru-RU', {
                    maximumFractionDigits: 3,
                  })}
                </strong>
              ) : (
                <small>
                  {p.status === 'alive'
                    ? '●'.repeat(p.fouls)
                    : p.status === 'killed'
                      ? 'Убит'
                      : p.status === 'voted'
                        ? 'Выбыл'
                        : 'Удалён'}
                </small>
              )}
            </article>
          ))}
        </div>
      </footer>
    </section>
  )
}
export function Obs() {
  const token = location.hash.slice(1)
  const q = useQuery({
    queryKey: ['broadcast', token],
    queryFn: async ({ signal }) => {
      const r = await client.POST('/api/v1/broadcast', {
        body: { token },
        signal,
      })
      return frame.parse(r.data?.data)
    },
    enabled: !!token,
    refetchInterval: 1000,
    refetchIntervalInBackground: true,
    retry: false,
  })
  useEffect(() => {
    document.body.classList.add('obs-body')
    return () => document.body.classList.remove('obs-body')
  }, [])
  return (
    <div className="obs-source">{!q.isError && <Overlay data={q.data} />}</div>
  )
}
async function request(
  eventId: string,
  action: string,
  gameId = '',
  scene = 'off',
  signal?: AbortSignal,
) {
  const r = await client.POST('/api/v1/studio', {
    body: { eventId, action, gameId, scene },
    signal,
  })
  if (!r.response.ok)
    throw Error('Не удалось получить сцену. Проверьте стол и права оператора.')
  return frame.parse(r.data?.data)
}
const scenes = { table: 'Игровой стол', result: 'Итог игры', off: 'Скрыть HUD' }
export function Studio({
  event,
  games,
}: {
  event: Competition
  games: GameSummary[]
}) {
  const [id, setId] = useState(games[0]?.id ?? '')
  const [scene, setScene] = useState('table')
  const [message, setMessage] = useState('')
  const [busy, setBusy] = useState(false)
  const cache = useQueryClient()
  const selected = games.find((g) => g.id === id)
  const ready =
    scene === 'off' ||
    Boolean(selected && (scene !== 'result' || selected.outcome))
  const key = ['live', event.id]
  const live = useQuery({
    queryKey: key,
    queryFn: ({ signal }) => request(event.id, 'read', '', 'off', signal),
    retry: false,
    refetchInterval: 2500,
  })
  const preview = useQuery({
    queryKey: ['preview', event.id, id, scene],
    queryFn: ({ signal }) => request(event.id, 'preview', id, scene, signal),
    enabled: ready,
    retry: false,
    refetchInterval: 1500,
  })
  const url = live.data?.token
    ? location.origin + '/obs#' + live.data.token
    : ''
  async function action(kind: string) {
    if (
      kind === 'rotate' &&
      !confirm('Заменить ссылку? Старый источник OBS перестанет работать.')
    )
      return
    setBusy(true)
    setMessage('')
    try {
      await cache.cancelQueries({ queryKey: key })
      const state = await request(event.id, kind, id, scene)
      cache.setQueryData(key, state)
      setMessage(
        kind === 'rotate'
          ? 'Ссылка заменена'
          : scene === 'off'
            ? 'HUD скрыт'
            : 'Сцена в эфире',
      )
    } catch {
      setMessage('Не удалось изменить эфир')
    } finally {
      setBusy(false)
    }
  }
  if (live.isError)
    return <p role="alert">Нет доступа к эфиру или сервер недоступен.</p>
  return (
    <section className="studio">
      <div className="studio-panels">
        <div>
          <h3>Предпросмотр</h3>
          <div className="studio-screen">
            {ready && preview.data && scene !== 'off' ? (
              <Overlay data={preview.data} />
            ) : (
              <span>
                {scene === 'off'
                  ? 'Прозрачный экран'
                  : !games.length
                    ? 'Опубликуйте рассадку'
                    : !ready
                      ? 'Игра ещё не завершена'
                      : preview.isError
                        ? 'Сцена недоступна'
                        : 'Загрузка…'}
              </span>
            )}
          </div>
        </div>
        <div>
          <h3>
            <i /> Эфир
          </h3>
          <div className="studio-screen">
            {live.data && live.data.scene !== 'off' ? (
              <Overlay data={live.data} />
            ) : (
              <span>HUD скрыт</span>
            )}
          </div>
        </div>
      </div>
      <div className="studio-controls app-panel">
        <select
          aria-label="Игра для эфира"
          value={id}
          onChange={(ev) => {
            setId(ev.target.value)
            setScene('table')
            setMessage('')
          }}
        >
          {games.map((g) => (
            <option key={g.id} value={g.id}>
              Тур {g.round} · Стол {g.table} · Игра {g.number}
            </option>
          ))}
        </select>
        {Object.entries(scenes).map(([v, label]) => (
          <button
            type="button"
            className="dir-edit"
            aria-pressed={v === scene}
            key={v}
            onClick={() => {
              setScene(v)
              setMessage('')
            }}
          >
            {label}
          </button>
        ))}
        <Button
          className="app-primary"
          disabled={busy || !ready || !preview.data || preview.isError}
          onClick={() => action('take')}
        >
          В эфир
        </Button>
      </div>
      <div className="studio-controls">
        <b>OBS · Браузер · 1920 × 1080</b>
        <button
          className="dir-edit"
          disabled={!url}
          onClick={async () => {
            try {
              await navigator.clipboard.writeText(url)
              setMessage('Ссылка скопирована')
            } catch {
              setMessage('Скопируйте адрес из поля вручную')
            }
          }}
        >
          Скопировать ссылку
        </button>
        <button
          className="dir-edit"
          disabled={busy}
          onClick={() => action('rotate')}
        >
          Заменить ссылку
        </button>
        <input
          aria-label="Адрес OBS"
          readOnly
          value={url}
          onFocus={(ev) => ev.currentTarget.select()}
        />
      </div>
      <p role="status">{message}</p>
    </section>
  )
}
