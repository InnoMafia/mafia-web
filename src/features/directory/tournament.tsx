import { useState, type ComponentType, type ReactNode } from 'react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { Trophy } from 'lucide-react'
import { Avatar, useManagement } from '../access/account'
import { adminPrefix } from '../access/management'
import { Studio } from '../access/studio'
import {
  eventLink,
  fmt,
  matchPlayer,
  type Directory,
  type Competition,
} from './api'
import { judgePath, type GameSummary } from '../games/game-api'
import { outcomeLabels, roleLabels } from '../judge/game-state'
import { tournament, type Props, type Result } from './tournament-api'
import { Manage, SettingsForm, Participants } from './tournament-management'
import './tournament.css'

type Page = {
  e: Competition
  d: Directory
  games: GameSummary[]
  tab: string
  Hero: ComponentType<{
    title: string
    icon: ReactNode
    info?: ReactNode
    action?: ReactNode
  }>
  Tabs: ComponentType<{ base: string; items: Record<string, string> }>
}
export function TournamentPage({ e, d, games, tab, Hero, Tabs }: Page) {
  const u = useManagement()
  const org = !!(u.manage[e.id] || u.organizer[e.id])
  const manager = org || !!u.judge[e.id]
  const cache = useQueryClient()
  const key = ['tournament', e.id, u.id, manager]
  const { data: c, error } = useQuery({
    queryKey: key,
    queryFn: () => tournament(e.id),
    refetchOnWindowFocus: false,
    refetchInterval: ['games', 'results'].includes(tab) ? 30000 : false,
  })
  const [message, setMessage] = useState('')
  const [issue, fail] = useState('')
  const [busy, setBusy] = useState(false)
  if (error) return <p role="alert">{error.message}</p>
  if (!c) return <p className="dir-empty">Загрузка турнира…</p>
  const name = (id: string) => d.players.find((p) => p.id === id)?.name || '—'
  const club = d.clubs.find((a) => a.id === e.clubId)
  const x = c.Settings
  const items = {
    '': 'Общая информация',
    players: 'Участники',
    games: 'Игры',
    results: 'Турнирная таблица',
    ...(org ? { settings: 'Настройки' } : {}),
    ...(manager ? { team: 'Управление турниром' } : {}),
    ...(u.operator[e.id] ? { operator: 'Оператор' } : {}),
  }
  if (!Object.hasOwn(items, tab))
    return <p className="dir-empty">Раздел недоступен</p>
  const save: Props['save'] = async (action, data = {}) => {
    if (busy) return false
    fail('')
    setMessage('')
    setBusy(true)
    try {
      await tournament(e.id, action, c.Version, data)
      await Promise.all(
        ['tournament', 'directory', 'games', 'account'].map((k) =>
          cache.invalidateQueries({ queryKey: [k] }),
        ),
      )
      setMessage(
        action === 'read' ? 'Результаты пересчитаны' : 'Изменения сохранены',
      )
      return true
    } catch (err) {
      fail(err instanceof Error ? err.message : 'Ошибка сохранения')
      return false
    } finally {
      setBusy(false)
    }
  }
  const props = { e, d, c, games, manager, org, save, name, fail }
  const done = c.Fixtures.filter((f) => f.Finished).length
  const count = c.Members.filter((m) => m.Confirmed && !m.DQ).length
  const hidden = x.Hidden && !manager
  const data = [
    ['Организатор', name(club?.ownerId || '')],
    ['Главный судья', name(x.Head)],
    ['Формат', x.Teams ? 'Командный' : 'Личный'],
    ['Участники', count + (x.Capacity ? ' из ' + x.Capacity : '')],
    [
      'Место',
      [x.Region, x.Country, x.City, x.Address].filter(Boolean).join(', '),
    ],
    ['Начало', x.Date],
    ['Дней', x.Days],
    ['Взнос', x.Cost ? fmt(x.Cost) + ' ' + x.Currency : 'Бесплатно'],
    ['Серия', [x.Series, x.SeriesStage].filter(Boolean).join(' · ')],
  ]
  return (
    <>
      <Hero
        title={e.name}
        icon={<Avatar scope="tournament" id={e.id} fallback={<Trophy />} />}
        info={
          <>
            {club && <a href={'/clubs/' + club.alias}>{club.name}</a>}
            <span>{x.Private ? 'Внутриклубный' : 'Открытый'}</span>
            {x.Test && <span>Тестовый</span>}
            <span>
              {c.Closed ? 'Завершён' : done ? 'Идёт турнир' : 'Подготовка'}
            </span>
          </>
        }
      />
      <Tabs base={adminPrefix + eventLink(e)} items={items} />
      <div className="cup">
        {(issue || message || busy) && (
          <div
            className="cup-status app-panel"
            role={issue ? 'alert' : 'status'}
          >
            {busy ? 'Сохраняем…' : issue || message}
            <button
              type="button"
              aria-label="Закрыть"
              onClick={() => {
                fail('')
                setMessage('')
              }}
            >
              ×
            </button>
          </div>
        )}
        <fieldset disabled={busy} className="min-w-0">
          {tab === '' ? (
            <div className="cup-summary">
              <section className="app-panel">
                <h2>О турнире</h2>
                {data.map(
                  ([label, value]) =>
                    value !== '' &&
                    value !== '—' && (
                      <div className="cup-line" key={label}>
                        <span>{label}</span>
                        <b>{value}</b>
                      </div>
                    ),
                )}
                {x.Social && <a href={x.Social}>Страница турнира ↗</a>}
              </section>
              <div className="cup-stack">
                <section className="app-panel">
                  <h2>Стадии</h2>
                  {!c.Stages.length && <p>Программа ещё не опубликована.</p>}
                  {c.Stages.map((s, i) => (
                    <div className="cup-line" key={i}>
                      <b>
                        {s.Name}
                        {s.Final ? ' · Финал' : ''}
                      </b>
                      <span>
                        {s.Count} игроков · {s.Rounds} тур. × {s.Factor}
                        {s.Swiss ? ' · Швейцарская' : ''}
                      </span>
                    </div>
                  ))}
                  {!hidden && (
                    <p>
                      Завершено игр · {done} из {c.Fixtures.length}
                    </p>
                  )}
                </section>
                {(x.Stream || x.Streams.length > 0) && (
                  <section className="app-panel">
                    <h2>Трансляции</h2>
                    {x.Stream && <a href={x.Stream}>Смотреть эфир ↗</a>}
                    {x.Streams.map((v, i) => (
                      <a key={i} href={v.URL}>
                        День {v.Day} · Стол {v.Table} ↗
                      </a>
                    ))}
                  </section>
                )}
              </div>
            </div>
          ) : tab === 'players' ? (
            <Participants {...props} />
          ) : tab === 'settings' ? (
            <SettingsForm {...props} />
          ) : tab === 'team' ? (
            <Manage {...props} />
          ) : tab === 'operator' ? (
            <Studio event={e} games={games} />
          ) : tab === 'games' ? (
            <Schedule {...props} />
          ) : hidden ? (
            <p className="dir-empty">Организатор скрыл результаты</p>
          ) : (
            <>
              <p>
                {c.Closed ? 'Итоговые места' : 'Предварительные результаты'}
                {x.Hidden ? ' · Скрыты от зрителей' : ''}
              </p>
              <Ranking {...props} rows={c.Results} />
              {x.Teams && (
                <>
                  <h2>Командный зачёт</h2>
                  <Ranking {...props} rows={c.TeamResults} team />
                </>
              )}
            </>
          )}
        </fieldset>
      </div>
    </>
  )
}

function Schedule({ c, games, name, e, manager, d }: Props) {
  const u = useManagement()
  const [round, setRound] = useState(0)
  const [query, setQuery] = useState('')
  const [group, groupBy] = useState(true)
  const term = query.trim().toLowerCase()
  const hits = new Set(
    term ? d.players.filter((p) => matchPlayer(p, term)).map((p) => p.id) : [],
  )
  const fixtures = c.Fixtures.filter(
    (f) =>
      (!round || f.Round === round) &&
      (!term || f.Players.some((pid) => hits.has(pid))),
  )
  const titles = c.Stages.flatMap((s) =>
    Array.from({ length: s.Rounds }, () => s.Name),
  )
  return (
    <>
      <div className="cup-tools">
        <select
          value={round}
          aria-label="Тур"
          onChange={(ev) => setRound(+ev.target.value)}
        >
          <option value={0}>Все туры</option>
          {titles.map((v, i) => (
            <option key={i} value={i + 1}>
              {v} · Тур {i + 1}
            </option>
          ))}
        </select>
        <input
          type="search"
          placeholder="Ник или @alias"
          aria-label="Найти игрока"
          value={query}
          onChange={(ev) => setQuery(ev.target.value)}
        />
        <label>
          <input
            type="checkbox"
            checked={group}
            onChange={(ev) => groupBy(ev.target.checked)}
          />{' '}
          По турам
        </label>
      </div>
      {!fixtures.length && <p className="dir-empty">Нет игр для показа</p>}
      {Array.from(new Set(fixtures.map((f) => (group ? f.Round : 0)))).map(
        (r) => (
          <section key={r}>
            {!!r && (
              <h2>
                {titles[r - 1]} · Тур {r}
              </h2>
            )}
            <div className="cup-grid">
              {fixtures
                .filter((f) => !r || f.Round === r)
                .map((f) => {
                  const g = games.find((v) => v.id === f.ID)
                  const canJudge =
                    !c.Closed &&
                    f.Players.length > 0 &&
                    (manager || u.referee[e.id] === f.Table)
                  const ref = Object.keys(c.Judges).find(
                    (k) => c.Judges[k] === f.Table,
                  )
                  return (
                    <article className="app-panel" key={f.ID}>
                      <div className="cup-line">
                        <b>
                          {!r && 'Тур ' + f.Round + ' · '}Стол {f.Table}
                        </b>
                        <span>
                          {g?.outcome
                            ? outcomeLabels[g.outcome]
                            : f.Finished
                              ? 'Завершена'
                              : f.Started
                                ? 'Идёт игра'
                                : f.Players.length
                                  ? 'Рассадка готова'
                                  : 'Ожидает рассадки'}
                        </span>
                      </div>
                      {ref && <p>Судья · {name(ref)}</p>}
                      {f.Players.map((pid, i) => {
                        const result = g?.outcome
                          ? g.players.find((p) => p.playerId === pid)
                          : undefined
                        return (
                          <div
                            key={i}
                            className="cup-seat"
                            data-match={hits.has(pid)}
                          >
                            <small>{i + 1}</small>
                            <span className="min-w-0">{name(pid)}</span>
                            {result && (
                              <>
                                <span className="cup-role">
                                  {roleLabels[result.role]}
                                </span>
                                <b>{fmt(result.totalPoints)}</b>
                              </>
                            )}
                          </div>
                        )
                      })}
                      {(g?.outcome || canJudge) && (
                        <div className="cup-tools">
                          {g?.outcome && (
                            <a href={'/games/' + f.ID}>Протокол</a>
                          )}
                          {canJudge && (
                            <a className="app-primary" href={judgePath(f.ID)}>
                              {f.Finished ? 'Открыть пульт' : 'Судить'}
                            </a>
                          )}
                        </div>
                      )}
                    </article>
                  )
                })}
            </div>
          </section>
        ),
      )}
    </>
  )
}
function Ranking({
  rows,
  team,
  name,
  games,
  c,
}: Props & { rows: Result[]; team?: boolean }) {
  const [sort, set] = useState(0)
  const labels = [
    'Место',
    team ? 'Команда' : 'Игрок',
    'Игры',
    'Победы',
    '% побед',
    'Среднее',
    'Баллы',
    ...(!team
      ? [
          'ЛХ',
          'Допы',
          'Штрафы',
          ...c.Fixtures.filter((f) => f.Finished).map(
            (f) => 'Т' + f.Round + ' · С' + f.Table,
          ),
        ]
      : []),
  ]
  const values = rows.map((r) => {
    const results = c.Fixtures.filter((f) => f.Finished).map((f) =>
      games
        .find((g) => g.id === f.ID && !g.excluded)
        ?.players.find((p) => p.playerId === r.PlayerID),
    )
    return [
      r.Rank,
      team ? r.PlayerID : name(r.PlayerID),
      r.Games,
      r.Wins,
      100 * r.Rate,
      r.Average,
      r.Score,
      ...(team
        ? []
        : [
            results.reduce((a, p) => a + (p?.details?.bestMove || 0), 0),
            results.reduce((a, p) => a + (p?.bonus || 0), 0),
            results.reduce(
              (a, p) =>
                a + (p?.details?.technical || 0) + (p?.details?.penalty || 0),
              0,
            ),
            ...results.map((p) => p?.totalPoints ?? '—'),
          ]),
    ]
  })
  const k = Math.abs(sort)
  values.sort(
    (a, b) =>
      (sort < 0 ? -1 : 1) *
      (k === 1
        ? String(a[k]).localeCompare(String(b[k]))
        : (Number(a[k]) || 0) - (Number(b[k]) || 0)),
  )
  return rows.length ? (
    <div className="dir-table">
      <table>
        <thead>
          <tr>
            {labels.map((v, i) => (
              <th key={i}>
                <button onClick={() => set(k === i ? -sort : i > 1 ? -i : i)}>
                  {v}
                  {i === k ? (sort < 0 ? ' ↓' : ' ↑') : ''}
                </button>
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {values.map((row, i) => (
            <tr key={i}>
              {row.map((v, j) => (
                <td key={j}>{typeof v === 'number' ? fmt(v) : v}</td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  ) : (
    <p className="dir-empty">Нет участников в зачёте</p>
  )
}
