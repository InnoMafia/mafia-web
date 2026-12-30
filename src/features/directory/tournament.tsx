import { awardLeaders, playerTotals } from './competition-totals'
import { Nominations } from './nominations'
import { InfoHint } from '@/components/info-hint'
import { searchPlaceholder } from '@/lib/search'
import { EventHeader } from './page-header'
import { Controls, hasSection } from './controls'
import { Team } from '../access/team'
import { useState } from 'react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import {
  Panel,
  History,
  Person,
  SeatNumbers,
  nextSeat,
  tableURL,
} from './cards'
import { Armchair, ArrowRight, X } from '@/components/icons'
import { useManagement } from '../access/account'
import { eventRight, gameControl } from '../access/management'
import { Studio } from '../access/studio'
import {
  eventLink,
  fmt,
  matchPlayer,
  tieBreakRules,
  type Directory,
  type Competition,
} from './api'
import { judgePath, type GameSummary } from '../games/game-api'
import { outcomeLabels, isCivilian, roleLabels } from '../judge/game-state'
import { tournament, type Props, type Result } from './tournament-api'
import { Manage, SettingsForm, Participants } from './tournament-management'
import { TournamentOverview } from './tournament-overview'
import './tournament.css'

type Page = {
  e: Competition
  d: Directory
  games: GameSummary[]
  tab: string
}
export function TournamentPage({ e, d, games, tab: route }: Page) {
  const u = useManagement()
  const can = (k: string) => eventRight(u, e.id, k)
  const org = can('settings')
  const manager = can('members')
  const showResults = can('play') || can('edit') || can('publish')
  const tools =
    can('finish') ||
    can('publish') ||
    (!e.closed && ['stages', 'officials', 'seat', 'generate'].some(can))
  const tab = route === 'team' && !can('staff') && tools ? 'manage' : route
  const cache = useQueryClient()
  const key = ['tournament', e.id, u.id, manager]
  const { data: c, error } = useQuery({
    queryKey: key,
    queryFn: () => tournament(e.id),
    refetchOnWindowFocus: false,
    refetchInterval:
      tab === 'operator'
        ? 5000
        : ['', 'games', 'results'].includes(tab)
          ? 30000
          : false,
  })
  const [message, setMessage] = useState('')
  const [issue, fail] = useState('')
  const [busy, setBusy] = useState(false)
  if (error) return <p role="alert">{error.message}</p>
  if (!c) return <p className="dir-empty">Загрузка турнира…</p>
  const name = (id: string) => d.players.find((p) => p.id === id)?.name || '—'
  const x = c.Settings
  const actions = {
    team: can('staff'),
    manage: tools,
    operator: can('broadcast'),
    settings: org || can('delete'),
  }
  if (!hasSection('tournaments', tab, actions))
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
  const hidden = x.Hidden && !showResults
  return (
    <>
      {tab !== 'settings' && (
        <>
          <EventHeader event={e} d={d}>
            {x.Test && <span>Тестовый</span>}
          </EventHeader>
          <Controls
            kind="tournaments"
            base={eventLink(e)}
            active={tab}
            actions={actions}
          />
        </>
      )}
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
              <X size={18} />
            </button>
          </div>
        )}
        <fieldset disabled={busy} className="min-w-0">
          {tab === '' ? (
            <TournamentOverview c={c} d={d} e={e} hidden={hidden}>
              <MySeat c={c} e={e} />
            </TournamentOverview>
          ) : tab === 'players' ? (
            <Participants {...props} />
          ) : tab === 'settings' ? (
            <SettingsForm {...props} />
          ) : tab === 'team' ? (
            <Team scope="tournament" target={e.id} d={d} />
          ) : tab === 'manage' ? (
            <Manage {...props} />
          ) : tab === 'operator' ? (
            <Studio event={e} games={games} fixtures={c.Fixtures} />
          ) : tab === 'games' ? (
            <div className="deck-layout">
              <Schedule {...props} />
              <div className="deck-stack cup-aside">
                <MySeat c={c} e={e} schedule />
                <TournamentHistory c={c} d={d} games={games} />
              </div>
            </div>
          ) : hidden ? (
            <p className="dir-empty">Организатор скрыл результаты</p>
          ) : (
            <>
              <p>
                {c.Closed ? 'Итоговые места' : 'Предварительные результаты'}
                {x.Hidden ? ' · Скрыты от зрителей' : ''}
                <InfoHint label="Как распределяются места">
                  {tieBreakRules}
                </InfoHint>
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

function MySeat({
  c,
  e,
  schedule = false,
}: Pick<Props, 'c' | 'e'> & { schedule?: boolean }) {
  const { id } = useManagement()
  const seat = nextSeat(c, id)
  if (!seat) return null
  return (
    <Panel
      title="Моя рассадка"
      icon={Armchair}
      action={
        <span className={'deck-status ' + (seat.Started ? 'is-live' : '')}>
          Тур {seat.Round}
        </span>
      }
    >
      <SeatNumbers seat={seat} id={id} />
      {!schedule && (
        <div className="deck-actions">
          <a className="app-primary" href={tableURL(e, seat)}>
            Открыть стол <ArrowRight size={16} />
          </a>
        </div>
      )}
    </Panel>
  )
}

function TournamentHistory({ c, d, games }: Pick<Props, 'c' | 'd' | 'games'>) {
  const { id } = useManagement()
  if (c.Settings.Hidden && !games.some((g) => g.outcome)) return null
  const personal =
    id &&
    games.some(
      (g) =>
        g.outcome && !g.excluded && g.players.some((p) => p.playerId === id),
    )
  return <History games={games} d={d} id={personal ? id : undefined} />
}

function Schedule({ c, games, name, e, d }: Props) {
  const u = useManagement()
  const params = new URLSearchParams(location.search)
  const initial = c.Fixtures.find(
    (f) =>
      f.Round === Number(params.get('round')) &&
      f.Table === Number(params.get('table')),
  )
  const mine = nextSeat(c, u.id)
  const [round, setRound] = useState(initial?.Round ?? 0)
  const [table, setTable] = useState(initial?.Table ?? 0)
  const tables = Array.from(
    new Set(
      c.Fixtures.filter((f) => !round || f.Round === round).map((f) => f.Table),
    ),
  ).sort((a, b) => a - b)
  const [query, setQuery] = useState('')
  const [group, groupBy] = useState(true)
  const term = query.trim().toLowerCase()
  const hits = new Set(
    term ? d.players.filter((p) => matchPlayer(p, term)).map((p) => p.id) : [],
  )
  const fixtures = c.Fixtures.filter(
    (f) =>
      (!round || f.Round === round) &&
      (!table || f.Table === table) &&
      (!term || f.Players.some((pid) => hits.has(pid))),
  )
  const titles = c.Stages.flatMap((s) =>
    Array.from({ length: s.Rounds }, () => s.Name),
  )
  return (
    <div className="cup-schedule">
      <Panel title="Рассадка" icon={Armchair}>
        <div className="cup-tools">
          <select
            value={round}
            aria-label="Тур"
            onChange={(ev) => {
              setRound(+ev.target.value)
              setTable(0)
            }}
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
            placeholder={searchPlaceholder}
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
        {tables.length > 0 && (
          <div className="cup-tables">
            {mine && (
              <button
                type="button"
                onClick={() => {
                  setRound(mine.Round)
                  setTable(mine.Table)
                  setQuery('')
                }}
              >
                Мой стол
              </button>
            )}
            {[0, ...tables].map((n) => (
              <button
                type="button"
                key={n}
                aria-pressed={n === table}
                onClick={() => setTable(n)}
              >
                {n ? 'Стол ' + n : 'Все столы'}
              </button>
            ))}
          </div>
        )}
      </Panel>
      {!fixtures.length && <p className="dir-empty">Нет игр для показа</p>}
      {Array.from(new Set(fixtures.map((f) => (group ? f.Round : 0)))).map(
        (r) => (
          <section key={r}>
            {!!r && (
              <h2>
                {titles[r - 1]} · Тур {r}
              </h2>
            )}
            <div
              className="cup-grid"
              data-single={
                !!table ||
                fixtures.filter((f) => !r || f.Round === r).length === 1
              }
            >
              {fixtures
                .filter((f) => !r || f.Round === r)
                .map((f) => {
                  const g = games.find((v) => v.id === f.ID)
                  const canJudge =
                    !c.Closed &&
                    f.Players.length > 0 &&
                    (g
                      ? gameControl(u, e.id, g.canEdit, f.Table)
                      : !f.Finished &&
                        (eventRight(u, e.id, 'play') ||
                          u.referee[e.id] === f.Table))
                  const ref = Object.keys(c.Judges).find(
                    (k) => c.Judges[k] === f.Table,
                  )
                  return (
                    <article className="app-panel" key={f.ID}>
                      <div className="cup-line" data-outcome={g?.outcome}>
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
                        const player = d.players.find((p) => p.id === pid)
                        const result = g?.outcome
                          ? g.players.find((p) => p.playerId === pid)
                          : undefined
                        return (
                          <div
                            key={i}
                            className="cup-seat"
                            data-match={hits.has(pid)}
                            data-self={pid === u.id}
                          >
                            <small>{String(i + 1).padStart(2, '0')}</small>
                            {player ? (
                              <Person p={player} />
                            ) : (
                              <span>{name(pid)}</span>
                            )}
                            {!result && player && (
                              <span className="cup-location">
                                <span>
                                  {
                                    d.clubs.find((c) => c.id === player.clubId)
                                      ?.name
                                  }
                                </span>
                                <span>{player.city}</span>
                              </span>
                            )}
                            {result && (
                              <>
                                <span className="cup-role">
                                  {!isCivilian(result.role) &&
                                    roleLabels[result.role]}
                                </span>
                                <b>
                                  {fmt(result.totalPoints)}
                                  {g?.ciEnabled && !!result.details?.ci && (
                                    <span className="block text-xs font-normal whitespace-nowrap">
                                      Ci +{fmt(result.details.ci)}
                                    </span>
                                  )}
                                </b>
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
    </div>
  )
}
function Ranking({
  rows,
  team,
  name,
  games,
  c,
  d,
}: Props & { rows: Result[]; team?: boolean }) {
  const [sort, set] = useState(0)
  const fixtures = team ? [] : c.Fixtures.filter((f) => f.Finished)
  const byID = new Map(
    games.filter((g) => g.outcome && !g.excluded).map((g) => [g.id, g]),
  )
  const finished = fixtures.map((f) => byID.get(f.ID))
  const totals = playerTotals(finished.filter((g) => g !== undefined))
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
          ...(c.Settings.CiEnabled ? ['Ci'] : []),
          'Допы',
          'Штрафы',
          ...fixtures.map((f) => 'Т' + f.Round + ' · С' + f.Table),
        ]
      : []),
  ]
  const players = new Map(d.players.map((p) => [p.id, p]))
  const values = rows.map((r) => {
    const total = totals.get(r.PlayerID)
    return {
      id: r.PlayerID,
      player: team ? undefined : players.get(r.PlayerID),
      cells: [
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
              total?.bestMove ?? 0,
              ...(c.Settings.CiEnabled ? [total?.ci ?? 0] : []),
              total?.bonus ?? 0,
              total?.penalties ?? 0,
              ...finished.map(
                (g) =>
                  g?.players.find((p) => p.playerId === r.PlayerID)
                    ?.totalPoints ?? '—',
              ),
            ]),
      ],
    }
  })
  const k = Math.abs(sort)
  values.sort(
    ({ cells: a }, { cells: b }) =>
      (sort < 0 ? -1 : 1) *
      (k === 1
        ? String(a[k]).localeCompare(String(b[k]))
        : (Number(a[k]) || 0) - (Number(b[k]) || 0)),
  )
  return rows.length ? (
    <>
      {!team && (
        <Nominations
          profiles={players}
          leaders={awardLeaders(
            rows.map((r) => ({ playerId: r.PlayerID, rank: r.Rank })),
            totals,
          )}
        />
      )}
      <div className="dir-table standings-table" data-wide="true">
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
            {values.map(({ id, player, cells }) => (
              <tr key={id}>
                {cells.map((v, j) =>
                  j === 1 && player ? (
                    <td
                      key={j}
                      className="player-strip"
                      data-background={player.appearance.background}
                    >
                      <Person p={player} />
                    </td>
                  ) : (
                    <td key={j}>{typeof v === 'number' ? fmt(v) : v}</td>
                  ),
                )}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </>
  ) : (
    <p className="dir-empty">Нет участников в зачёте</p>
  )
}
