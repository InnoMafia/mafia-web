import { ClubShop, offer } from './club-shop'
import { useQuery } from '@tanstack/react-query'
import { ChevronRight, Coins, History, Vault } from '@/components/icons'
import { z } from 'zod'
import { InfoHint } from '@/components/info-hint'
import { client } from '../games/game-api'
import { type Club, fmt } from './api'
import { Panel } from './cards'
import './club-treasury.css'

const plurals = new Intl.PluralRules('ru')
function pointsLabel(points: number) {
  const form = plurals.select(points)
  return form === 'one' ? 'поинт' : form === 'few' ? 'поинта' : 'поинтов'
}
const labels = {
  games: 'Игры клуба',
  wins: 'Победы участников',
  tournaments: 'Завершённые турниры',
  milestones: 'Серии игр',
  anniversaries: 'Годовщины клуба',
}
const treasury = z.object({
  balance: z.int().nonnegative(),
  spent: z.int().nonnegative(),
  shortfall: z.int().nonnegative(),
  styles: z.array(offer),
  gamesPerMilestone: z.int().positive(),
  rewards: z.array(
    z.object({
      kind: z.enum(Object.keys(labels) as (keyof typeof labels)[]),
      count: z.int().nonnegative(),
      pointsEach: z.int().positive(),
    }),
  ),
  recent: z
    .array(
      z.object({
        gameId: z.string(),
        number: z.int(),
        eventName: z.string(),
        date: z.string(),
        wins: z.int(),
        hosted: z.boolean(),
        points: z.int().positive(),
      }),
    )
    .default([]),
})
const dates = new Intl.DateTimeFormat('ru-RU', {
  day: 'numeric',
  month: 'short',
  year: 'numeric',
})
export function ClubTreasury({ club }: { club: Club }) {
  const query = useQuery({
    queryKey: ['treasury', club.id],
    queryFn: async ({ signal }) => {
      const result = await client.GET('/api/v1/clubs/{id}/treasury', {
        params: { path: { id: club.id } },
        signal,
      })
      if (!result.data) throw Error('Казна недоступна')
      return treasury.parse(result.data)
    },
    retry: false,
  })
  if (query.isPending) return <p className="dir-empty">Загрузка казны…</p>
  if (query.isError)
    return (
      <div className="dir-empty" role="alert">
        Не удалось загрузить казну.{' '}
        <button
          className="catalog-reset"
          type="button"
          onClick={() => query.refetch()}
        >
          Повторить
        </button>
      </div>
    )
  const {
    balance,
    rewards,
    recent,
    spent,
    shortfall,
    styles,
    gamesPerMilestone: step,
  } = query.data
  const games = rewards.find((r) => r.kind === 'games')?.count ?? 0
  const bonus = rewards.find((r) => r.kind === 'milestones')?.pointsEach
  return (
    <div className="deck-stack">
      <div className="treasury">
        <Panel
          title="Казна клуба"
          icon={Vault}
          action={
            <InfoHint label="Как пополняется казна">
              Учитываются зачётные игры Elo. За проведение игры поинты получает
              клуб-организатор, за победу игрока — его клуб на момент первого
              результата. Турнир приносит бонус один раз после завершения, если
              есть зачётная игра. При исправлении результатов баланс
              пересчитывается.
            </InfoHint>
          }
        >
          <div className="treasury-balance">
            <div>
              <strong>{fmt(balance)}</strong> {pointsLabel(balance)}
            </div>
            {spent > 0 && <p>Потрачено на оформление · {fmt(spent)}</p>}
            {shortfall > 0 && (
              <p>
                После пересчёта следующие {fmt(shortfall)}{' '}
                {pointsLabel(shortfall)} покроют разницу.
              </p>
            )}
            <div className="treasury-progress">
              <span>
                {fmt(games % step)} из {fmt(step)} игр до бонуса
              </span>
              <b>+{fmt(bonus ?? 0)}</b>
            </div>
            <progress
              value={games % step}
              max={step}
              aria-label="Прогресс до следующего бонуса"
            />
          </div>
        </Panel>
        <Panel title="Начисления" icon={Coins}>
          <dl className="treasury-rewards">
            {rewards.map((r) => (
              <div key={r.kind}>
                <dt>
                  {r.kind === 'milestones'
                    ? 'Каждые ' + step + ' игр'
                    : labels[r.kind]}
                </dt>
                <dd>
                  {fmt(r.count)} × {fmt(r.pointsEach)}
                </dd>
                <dd>
                  {r.count > 0 ? '+' : ''}
                  {fmt(r.count * r.pointsEach)}
                </dd>
              </div>
            ))}
          </dl>
        </Panel>
      </div>
      <ClubShop club={club} balance={balance} items={styles} />
      <Panel title="Последние игры" icon={History}>
        {recent.length === 0 ? (
          <p className="dir-empty">
            {club.eloVerified
              ? 'Пока нет игр с начислениями'
              : 'Для начислений за проведение игр нужно подтверждение клуба для Elo.'}
          </p>
        ) : (
          recent.map((game) => (
            <a
              key={game.gameId}
              className="treasury-game"
              href={'/games/' + game.gameId}
            >
              <div>
                <strong>
                  {game.eventName} · № {game.number}
                </strong>
                <span>
                  {dates.format(new Date(game.date))}
                  {game.hosted ? ' · Игра клуба' : ''}
                  {game.wins > 0 ? ' · Побед ' + game.wins : ''}
                </span>
              </div>
              <b>+{game.points}</b>
              <ChevronRight size={16} aria-hidden />
            </a>
          ))
        )}
      </Panel>
    </div>
  )
}
