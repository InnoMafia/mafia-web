import { Avatar, useManagement, useAccount } from '../access/account'
import {
  useDirectory,
  personalClub,
  useGames,
  eventLink,
  fmt,
  type Directory,
} from '../directory/api'
import { useQueryClient } from '@tanstack/react-query'
import { AppNav } from '@/components/app-nav'
import { Popover } from '@base-ui/react/popover'
import {
  ArrowUpRight,
  Search,
  Trophy,
  Building2,
  Users,
  ChartColumn,
} from 'lucide-react'
import { useState } from 'react'
import { RoleIcon } from '../judge/role-icon'
import { outcomeLabels, roleLabels } from '../judge/game-state'
import { DeleteGameButton } from './delete-game-button'
import { judgePath, type GameSummary } from './game-api'
import './home-page.css'

const pointsFormat = new Intl.NumberFormat('ru-RU', {
  maximumFractionDigits: 2,
})

type PlayerResult = GameSummary['players'][number]
const signedFormat = new Intl.NumberFormat('ru-RU', {
  maximumFractionDigits: 2,
  signDisplay: 'exceptZero',
})

function ScoreDetails({ player }: { player: PlayerResult }) {
  const { details, bonus, totalPoints } = player
  if (!details) return null
  const lines: [string, number][] = [
    ['Победа', details.victory],
    ['Лучший ход', details.bestMove],
    ['Доп. баллы', bonus],
    ['Минус судьи', -details.penalty],
    ['Тех. штраф', -details.technical],
  ]

  return (
    <Popover.Portal>
      <Popover.Positioner
        side="left"
        sideOffset={8}
        collisionPadding={8}
        className="z-20"
      >
        <Popover.Popup className="score-details">
          <Popover.Title className="mb-2 font-semibold break-words">
            {player.name}
          </Popover.Title>
          <dl>
            {lines.map(([label, amount]) => (
              <div key={label}>
                <dt>{label}</dt>
                <dd
                  className={
                    amount > 0
                      ? 'text-green-300'
                      : amount < 0
                        ? 'text-red-300'
                        : 'text-muted-foreground'
                  }
                >
                  {signedFormat.format(amount)}
                </dd>
              </div>
            ))}
            <div className="border-border mt-2 border-t pt-2 font-semibold">
              <dt>Итого</dt>
              <dd>{pointsFormat.format(totalPoints)}</dd>
            </div>
          </dl>
        </Popover.Popup>
      </Popover.Positioner>
    </Popover.Portal>
  )
}

export function GamePreview({ players }: { players: PlayerResult[] }) {
  const { data } = useDirectory()
  if (players.length === 0) {
    return <p className="text-muted-foreground text-sm">Игроки не указаны.</p>
  }

  return (
    <Popover.Root<PlayerResult>>
      {({ payload }) => (
        <>
          <table
            className="game-results w-full text-left text-sm"
            aria-label="Результаты игроков"
          >
            <thead className="text-muted-foreground text-xs">
              <tr>
                <th scope="col" className="w-8">
                  №
                </th>
                <th scope="col">Игрок</th>
                <th scope="col" className="w-14 text-center">
                  Роль
                </th>
                <th scope="col" className="w-16 text-right">
                  Баллы
                </th>
              </tr>
            </thead>
            <tbody>
              {players.map((player) => {
                const alias = player.playerId
                  ? data?.players.find((p) => p.id === player.playerId)?.alias
                  : player.alias
                const points = pointsFormat.format(player.totalPoints)
                return (
                  <tr key={player.place} className="border-border border-t">
                    <td className="text-muted-foreground text-xs">
                      {player.place}
                    </td>
                    <th scope="row" className="pr-1 font-medium break-all">
                      {alias ? (
                        <a
                          className="hover:underline"
                          href={'/players/' + alias}
                          title={'@' + alias}
                        >
                          {player.name}
                          {players.some(
                            (p) =>
                              p.place !== player.place &&
                              p.name === player.name,
                          ) && ' @' + alias}
                        </a>
                      ) : (
                        player.name
                      )}
                    </th>
                    <td className="text-center">
                      <RoleIcon role={player.role} />
                    </td>
                    <td
                      className={
                        player.totalPoints < 0
                          ? 'text-right font-semibold text-red-300'
                          : 'text-right font-semibold'
                      }
                    >
                      {player.details ? (
                        <Popover.Trigger
                          payload={player}
                          openOnHover
                          delay={140}
                          aria-label={
                            'Баллы игрока ' +
                            player.name +
                            ', ' +
                            points +
                            '. Подробнее'
                          }
                          className="game-points"
                        >
                          {points}
                        </Popover.Trigger>
                      ) : (
                        points
                      )}
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
          {payload && <ScoreDetails player={payload} />}
        </>
      )}
    </Popover.Root>
  )
}

const sections = [
  ['clubs', 'Клубы', 'Найти сообщество или создать свой клуб', Building2],
  ['players', 'Игроки', 'Профили, статистика и история участия', Users],
  ['ratings', 'Рейтинги', 'Клубные партии и зачёт игроков', ChartColumn],
  [
    'tournaments',
    'Турниры',
    'Участники, рассадка по турам и трансляции',
    Trophy,
  ],
] as const

export function HomePage() {
  const account = useAccount()
  const { data, isError } = useDirectory()
  return (
    <div className="app-shell home-page">
      <AppNav />
      {account.id ? (
        data ? (
          <Dashboard d={data} user={account} />
        ) : (
          <p className="dir-empty">
            {isError ? 'Не удалось загрузить данные' : 'Загрузка…'}
          </p>
        )
      ) : (
        <main className="home-content">
          <h1>Спортивная мафия</h1>
          <nav className="home-sections" aria-label="Разделы">
            {sections.map(([key, title, description, Icon]) => {
              const count =
                data &&
                (key === 'clubs' || key === 'players'
                  ? data[key].length
                  : data.events.filter((e) => e.kind === key).length)
              return (
                <a
                  key={key}
                  href={'/' + key}
                  className="app-panel home-section"
                  data-section={key}
                >
                  <span className="home-icon">
                    <Icon aria-hidden="true" />
                  </span>
                  <ArrowUpRight className="home-arrow" aria-hidden="true" />
                  <h2>
                    {title}
                    {count !== undefined && <small>{count}</small>}
                  </h2>
                  <p>{description}</p>
                </a>
              )
            })}
          </nav>
        </main>
      )}
    </div>
  )
}

function Dashboard({
  d,
  user,
}: {
  d: Directory
  user: ReturnType<typeof useAccount>
}) {
  const { data: games = [], isLoading, isError } = useGames()
  const club = personalClub(d, user)
  const history = games.flatMap((g) => {
    const player = g.players.find((p) => p.playerId === user.id)
    return g.outcome && player && !g.excluded ? [{ g, player }] : []
  })
  const ids = new Set(history.map(({ g }) => g.eventId))
  const mine = d.events.filter(
    (e) =>
      ids.has(e.id) ||
      e.roster.includes(user.id) ||
      e.standings.some((row) => row.playerId === user.id),
  )
  const profile = '/players/' + user.alias
  return (
    <main className="dashboard">
      <a className="dash-club" href={club ? '/clubs/' + club.alias : '/clubs'}>
        <span className="dash-emblem">
          {club ? (
            <Avatar scope="club" id={club.id} fallback={<Building2 />} />
          ) : (
            <Search />
          )}
        </span>
        <div>
          <small>{club ? 'Мой клуб' : 'Клубы'}</small>
          <h1>{club?.name || 'Найти клуб'}</h1>
          <p>
            {club
              ? '@' + club.alias + (club.city ? ' · ' + club.city : '')
              : 'Выберите сообщество, чтобы играть вместе'}
          </p>
        </div>
        <span className="dash-open">
          {club ? 'Перейти в клуб' : 'Открыть каталог'}
          <ArrowUpRight />
        </span>
      </a>
      <div className="dash-columns">
        {(['tournaments', 'ratings'] as const).map((kind) => {
          const cup = kind === 'tournaments'
          const events = mine.filter((e) => e.kind === kind)
          const Icon = cup ? Trophy : ChartColumn
          return (
            <section key={kind}>
              <header>
                <h2>
                  <Icon />
                  {cup ? 'Мои турниры' : 'Мои рейтинги'}
                </h2>
              </header>
              <div className="app-panel">
                {events.slice(0, 4).map((e) => {
                  const row = e.standings.find((r) => r.playerId === user.id)
                  const details = [
                    d.clubs.find((a) => a.id === e.clubId)?.name,
                    cup
                      ? 'Туров · ' + e.rounds
                      : row
                        ? 'Игр · ' + row.games
                        : '',
                  ]
                    .filter(Boolean)
                    .join(' · ')
                  return (
                    <a className="dash-row" href={eventLink(e)} key={e.id}>
                      <span className="dash-badge">
                        <Avatar
                          scope={cup ? 'tournament' : 'rating'}
                          id={e.id}
                          fallback={<Icon />}
                        />
                      </span>
                      <span>
                        <b>{e.name}</b>
                        <small>{details}</small>
                      </span>
                      {row && (
                        <span className="dash-value">
                          <b>{row.rank} место</b>
                          <small>{fmt(row.score)} балл.</small>
                        </span>
                      )}
                    </a>
                  )
                })}
                {!events.length && (
                  <p>
                    {isLoading
                      ? 'Загрузка…'
                      : isError
                        ? 'Не удалось загрузить участие'
                        : cup
                          ? 'Здесь появятся турниры, в которых вы участвуете.'
                          : 'После первой рейтинговой игры здесь появится ваше место.'}
                  </p>
                )}
                {events.length > 4 && (
                  <a className="dash-row" href={profile + '/' + kind}>
                    Ещё {events.length - 4} в профиле →
                  </a>
                )}
              </div>
            </section>
          )
        })}
      </div>
      <section>
        <header>
          <h2>Последние игры</h2>
        </header>
        <div className="app-panel">
          {history.slice(0, 5).map(({ g, player }) => (
            <a
              href={'/games/' + g.id}
              key={g.id}
              className="dash-row dash-game"
            >
              <span>
                <b>
                  {d.events.find((e) => e.id === g.eventId)?.name || 'Игра'}
                </b>
                <small>
                  Игра №{g.number}
                  {g.round ? ' · Тур ' + g.round + ' · Стол ' + g.table : ''}
                </small>
              </span>
              <span>{roleLabels[player.role]}</span>
              <span>{g.outcome && outcomeLabels[g.outcome]}</span>
              <b className="dash-value">
                {signedFormat.format(player.totalPoints)}
              </b>
            </a>
          ))}
          {!history.length && (
            <p>
              {isLoading
                ? 'Загрузка…'
                : isError
                  ? 'Не удалось загрузить игры'
                  : 'У вас пока нет завершённых игр.'}
            </p>
          )}
        </div>
      </section>
    </main>
  )
}

export function EventGames({ games }: { games: GameSummary[] }) {
  const user = useManagement()
  const cache = useQueryClient()
  const [query, setQuery] = useState('')
  function removeFromList() {
    void cache.invalidateQueries({ queryKey: ['games'] })
    void cache.invalidateQueries({ queryKey: ['directory'] })
  }
  const search = query.trim().toLowerCase()
  const visible = games.filter(
    (game) =>
      ('игра ' + game.number).includes(search) ||
      game.players.some((player) => player.name.toLowerCase().includes(search)),
  )
  return (
    <section aria-label="Игры">
      <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
        <label className="games-search">
          <Search size={16} />
          <input
            aria-label="Поиск по играм"
            type="search"
            placeholder="Номер игры или ник"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
          />
        </label>
      </div>
      {games.length === 0 ? (
        <p className="text-muted-foreground text-sm">Пока нет игр.</p>
      ) : (
        <ul className="games-list">
          {visible?.length === 0 && (
            <li className="text-muted-foreground text-sm">
              Ничего не найдено.
            </li>
          )}
          {visible.map(
            ({
              id,
              outcome,
              players,
              number,
              eventId,
              round,
              table,
              excluded,
            }) => {
              return (
                <li key={id}>
                  <article className="app-panel game-card overflow-hidden">
                    <header
                      className="game-card-header flex flex-wrap items-center justify-between gap-x-3 gap-y-1 px-4 py-3"
                      data-outcome={outcome}
                    >
                      <h2 className="font-semibold">
                        <a
                          className="rounded-sm hover:underline focus-visible:outline-2 focus-visible:outline-offset-2"
                          href={
                            outcome || !user.judge[eventId]
                              ? '/games/' + id
                              : judgePath(id)
                          }
                        >
                          Игра {number}
                        </a>
                        {!!round && (
                          <span className="block text-xs font-normal">
                            Тур {round} · Стол {table}
                          </span>
                        )}
                      </h2>
                      <div className="flex items-center gap-2">
                        <span
                          className={
                            outcome ? 'game-winner' : 'text-primary text-xs'
                          }
                        >
                          {outcome && outcome !== 'draw' && (
                            <Trophy aria-hidden="true" size={16} />
                          )}
                          {excluded && 'Вне зачёта · '}
                          {outcome ? outcomeLabels[outcome] : 'В процессе'}
                        </span>
                        {user.judge[eventId] && (
                          <a
                            className="text-xs hover:underline"
                            href={judgePath(id)}
                          >
                            Судить
                          </a>
                        )}
                        {!round && user.judge[eventId] && (
                          <DeleteGameButton
                            id={id}
                            number={number}
                            onDeleted={removeFromList}
                          />
                        )}
                      </div>
                    </header>
                    {outcome && (
                      <div className="px-4 pb-2">
                        <GamePreview players={players} />
                      </div>
                    )}
                  </article>
                </li>
              )
            },
          )}
        </ul>
      )}
    </section>
  )
}
