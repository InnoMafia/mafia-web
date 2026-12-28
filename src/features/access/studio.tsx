import { useQuery, useQueryClient } from '@tanstack/react-query'
import { useEffect, useRef, useState } from 'react'
import { Radio, SlidersHorizontal, EyeOff } from 'lucide-react'
import { z } from 'zod'
import { Button } from '@/components/ui/button'
import { client, type GameSummary } from '../games/game-api'
import type { Competition } from '../directory/api'
import type { Fixture } from '../directory/tournament-api'
import { HudSettings, hudSchema, type HUD } from './hud-settings'

const scenes = {
  table: 'Игра',
  victory: 'Победа',
  result: 'Итоги',
  standings: 'Турнирная таблица',
}
type Scene = keyof typeof scenes
const schema = z.looseObject({
  token: z.string(),
  scene: z.enum(['off', 'table', 'victory', 'result', 'standings']),
  gameId: z.string(),
  hidden: z.boolean(),
  settings: hudSchema,
  standings: z.array(z.unknown()).optional(),
  table: z.number(),
  round: z.number(),
  number: z.number(),
})
type Frame = z.infer<typeof schema>
type Match = {
  id: string
  round: number
  table: number
  number?: number
  finished: boolean
}

function Monitor({ data, title }: { data: Frame; title: string }) {
  const ref = useRef<HTMLIFrameElement>(null)
  function refresh(frame: Frame) {
    const safe = { ...frame, token: undefined }
    ref.current?.contentWindow?.postMessage(
      { type: 'frame', frame: safe },
      location.origin,
    )
  }
  useEffect(() => refresh(data), [data])
  return (
    <iframe
      ref={ref}
      title={title}
      src="/hud/index.html"
      onLoad={() => refresh(data)}
    />
  )
}

export function Studio({
  event,
  games,
  fixtures,
}: {
  event: Competition
  games: GameSummary[]
  fixtures?: Fixture[]
}) {
  const [slot, setSlot] = useState(0)
  const index = new Map(games.map((g) => [g.id, g]))
  const matches: Match[] = fixtures
    ? fixtures
        .filter((f) => !index.get(f.ID)?.excluded)
        .map((f) => ({
          id: f.ID,
          round: f.Round,
          table: f.Table,
          number: index.get(f.ID)?.number,
          finished: f.Finished,
        }))
        .sort((a, b) => a.round - b.round || a.table - b.table)
    : games
        .filter((g) => !g.excluded)
        .map((g) => ({ ...g, finished: !!g.outcome }))
  const tables = [...new Set(matches.map((g) => g.table).filter(Boolean))].sort(
    (a, b) => a - b,
  )
  const channel = tables.includes(slot) ? slot : 0
  return (
    <section className="studio">
      {fixtures && (
        <div className="studio-controls app-panel">
          <b className="hud-title">
            <Radio size={18} />
            Источник OBS
          </b>
          <select
            aria-label="Источник OBS"
            value={channel}
            onChange={(ev) => setSlot(Number(ev.target.value))}
          >
            <option value={0}>Общий эфир</option>
            {tables.map((t) => (
              <option key={t} value={t}>
                Стол {t}
              </option>
            ))}
          </select>
        </div>
      )}
      <Channel
        key={event.id + ':' + channel}
        event={event}
        slot={channel}
        games={matches.filter((g) => !channel || g.table === channel)}
      />
    </section>
  )
}

function Channel({
  event,
  slot,
  games,
}: {
  event: Competition
  slot: number
  games: Match[]
}) {
  const [selectedId, setId] = useState('')
  const [scene, setScene] = useState<Scene>('table')
  const [message, setMessage] = useState('')
  const [busy, setBusy] = useState(false)
  const [draft, setDraft] = useState<HUD>()
  const cache = useQueryClient()
  const key = ['live', event.id, slot]
  async function request(
    action: string,
    signal?: AbortSignal,
    settings?: HUD,
    gameId = '',
    stage: Scene | 'off' = 'off',
  ) {
    const res = await client.POST('/api/v1/studio', {
      body: {
        eventId: event.id,
        action,
        channel: slot,
        gameId,
        scene: stage,
        settings: settings as Record<string, never> | undefined,
      },
      signal,
    })
    if (!res.response.ok) throw Error('Сцена недоступна')
    return schema.parse(res.data?.data)
  }
  const live = useQuery({
    queryKey: key,
    queryFn: ({ signal }) => request('read', signal),
    retry: false,
    refetchInterval: 2000,
    staleTime: 0,
  })
  const state = live.data
  const selected =
    games.find((g) => g.id === (selectedId || state?.gameId)) ??
    games.find((g) => !g.finished) ??
    games[0]
  const id = scene === 'standings' ? '' : (selected?.id ?? '')
  const blocked = !!state?.hidden && scene !== 'table'
  const ready =
    !!state &&
    !blocked &&
    (scene === 'standings' ||
      (!!selected && (scene === 'table' || selected.finished)))
  const preview = useQuery<Frame>({
    queryKey: ['preview', event.id, slot, id, scene, state?.settings, draft],
    placeholderData: (previous, query) =>
      query?.queryKey[3] === id && query.queryKey[4] === scene
        ? previous
        : undefined,
    queryFn: ({ signal }) => request('preview', signal, draft, id, scene),
    enabled: ready,
    retry: false,
    refetchInterval: 1500,
    gcTime: 1000,
  })
  if (live.isError)
    return <p role="alert">Нет доступа к эфиру или сервер недоступен.</p>
  if (!state) return <p role="status">Загрузка…</p>
  const url = location.origin + '/obs#' + state.token
  async function action(
    kind: 'take' | 'rotate' | 'settings' | 'hide',
    settings?: HUD,
  ) {
    if (
      kind === 'rotate' &&
      !confirm('Заменить ссылку? Старый источник OBS перестанет работать.')
    )
      return
    setBusy(true)
    setMessage('')
    try {
      await cache.cancelQueries({ queryKey: key })
      const next = await request(
        kind === 'hide' ? 'take' : kind,
        undefined,
        settings,
        id,
        kind === 'take' ? scene : 'off',
      )
      cache.setQueryData(key, next)
      if (kind === 'settings') setDraft(undefined)
      setMessage(
        next.token !== state?.token
          ? 'Ссылка изменена. Обновите источник в OBS.'
          : kind === 'settings'
            ? 'Настройки сохранены'
            : kind === 'hide'
              ? 'Эфир скрыт'
              : 'Сцена в эфире',
      )
    } catch {
      setMessage('Не удалось изменить эфир')
    } finally {
      setBusy(false)
    }
  }
  const pages = Math.ceil((preview.data?.standings?.length ?? 0) / 12)
  const page = Math.min(state.settings.page, pages)
  return (
    <>
      <div className="studio-panels">
        <div>
          <h3>Предпросмотр</h3>
          <div className="studio-screen">
            {ready && preview.data && !preview.isError ? (
              <Monitor title="Предпросмотр HUD" data={preview.data} />
            ) : (
              <span>
                {blocked
                  ? 'Результаты скрыты'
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
            {state.scene !== 'off' && <i />}Эфир{' '}
            <small>
              {state.settings.mode === 'hall' ? 'Зал' : 'Зрительский'}
              {state.scene !== 'off' && ' · ' + scenes[state.scene]}
              {state.table > 0 && ' · Стол ' + state.table}
            </small>
          </h3>
          <div className="studio-screen">
            {state.scene === 'off' ? (
              <span>HUD скрыт</span>
            ) : (
              <Monitor title="Эфир HUD" data={state} />
            )}
          </div>
        </div>
      </div>
      <div className="studio-controls app-panel">
        {scene !== 'standings' && (
          <select
            aria-label="Игра для эфира"
            disabled={!games.length}
            value={id}
            onChange={(ev) => {
              setId(ev.target.value)
              setMessage('')
            }}
          >
            {games.map((g) => (
              <option key={g.id} value={g.id}>
                {[
                  g.round && 'Тур ' + g.round,
                  g.table && 'Стол ' + g.table,
                  g.number && 'Игра ' + g.number,
                ]
                  .filter(Boolean)
                  .join(' · ')}
              </option>
            ))}
          </select>
        )}
        {(Object.keys(scenes) as Scene[])
          .filter((s) => s !== 'standings' || event.kind === 'tournaments')
          .map((s) => (
            <button
              type="button"
              className="dir-edit"
              aria-pressed={scene === s}
              key={s}
              onClick={() => {
                setScene(s)
                setMessage('')
              }}
            >
              {scenes[s]}
            </button>
          ))}
        <Button
          className="app-primary"
          disabled={
            busy || !!draft || !ready || !preview.data || preview.isError
          }
          onClick={() => action('take')}
        >
          В эфир
        </Button>
        <button
          className="dir-edit"
          disabled={busy || state.scene === 'off'}
          onClick={() => action('hide')}
        >
          <EyeOff size={16} />
          Скрыть HUD
        </button>
        {scene === 'standings' && pages > 1 && (
          <select
            aria-label="Страница таблицы"
            disabled={busy || !!draft}
            value={page}
            onChange={(ev) =>
              action('settings', {
                ...state.settings,
                page: Number(ev.target.value),
              })
            }
          >
            {Array.from({ length: pages }, (_, i) => (
              <option key={i} value={i + 1}>
                Страница {i + 1} из {pages}
              </option>
            ))}
          </select>
        )}
      </div>
      <div className="studio-controls">
        <button
          className="dir-edit"
          aria-expanded={!!draft}
          disabled={busy}
          onClick={() => setDraft(draft ? undefined : state.settings)}
        >
          <SlidersHorizontal size={16} />
          Настройки HUD
        </button>
        <b>OBS · 1920 × 1080</b>
        <input
          aria-label="Адрес OBS"
          readOnly
          value={url}
          onFocus={(ev) => ev.currentTarget.select()}
        />
        <button
          className="dir-edit"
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
      </div>
      <p role="status">{message}</p>
      {draft && (
        <HudSettings
          id={event.id}
          slot={slot}
          draft={draft}
          update={setDraft}
          busy={busy}
          cancel={() => setDraft(undefined)}
          changedMode={state.settings.mode !== draft.mode}
          save={() => action('settings', draft)}
        />
      )}
    </>
  )
}
