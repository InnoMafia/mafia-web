import { awardLeaders, playerTotals } from './competition-totals'
import { Nominations } from './nominations'
import type { GameSummary } from '../games/game-api'
import { fmt, type Competition, type Profile } from './api'
import { Person } from './cards'
import './rating-standings.css'

// Match Standing.finish: points in thousandths, win rate in ten-thousandths.
// Round half away from zero, including negative totals.
function weightedScore(points: number, rate: number) {
  const product = Math.round(points * 1000) * Math.round(rate * 10000)
  return (
    (Math.sign(product) * Math.round(Math.abs(product) / 100000)) / 100 || 0
  )
}

export function RatingStandings({
  event,
  players,
  games,
  self,
}: {
  event: Competition
  players: Profile[]
  games: GameSummary[]
  self: string
}) {
  const profiles = new Map(players.map((p) => [p.id, p]))
  const totals = playerTotals(games)
  const { method, standings, ciEnabled } = event
  return (
    <>
      <Nominations
        leaders={awardLeaders(standings, totals)}
        profiles={profiles}
      />
      <section className="app-panel deck-panel rating-standings">
        {standings.length === 0 ? (
          <p className="dir-empty">Пока нет результатов</p>
        ) : (
          <div className="dir-table standings-table" data-wide="true">
            <table aria-label="Итоговая таблица">
              <thead>
                <tr>
                  <th scope="col">№</th>
                  <th scope="col">Игрок</th>
                  <th scope="col">Игры</th>
                  <th scope="col">Победы</th>
                  <th scope="col" title="Доля побед">
                    WR
                  </th>
                  <th scope="col">Допы</th>
                  <th scope="col" title="Минусы судьи и технические штрафы">
                    Штрафы
                  </th>
                  <th scope="col" title="Лучший ход">
                    ЛХ
                  </th>
                  {ciEnabled && <th scope="col">Ci</th>}
                  <th scope="col" data-scored={method === 'average'}>
                    Среднее
                  </th>
                  <th scope="col" data-scored={method === 'sum'}>
                    Сумма
                  </th>
                  <th scope="col" data-scored={method === 'weighted'}>
                    Сумма × WR
                  </th>
                </tr>
              </thead>
              <tbody>
                {standings.map((row) => {
                  const player = profiles.get(row.playerId)
                  const total = totals.get(row.playerId)
                  const bonus = total?.bonus ?? 0
                  const penalties = total?.penalties ?? 0
                  return (
                    <tr key={row.playerId} data-self={row.playerId === self}>
                      <td data-rank={row.rank}>
                        {String(row.rank).padStart(2, '0')}
                      </td>
                      <td
                        className="player-strip"
                        data-background={player?.appearance.background}
                      >
                        {player ? <Person p={player} /> : '—'}
                      </td>
                      <td>{row.games}</td>
                      <td>{row.wins}</td>
                      <td>{fmt(row.rate * 100)}%</td>
                      <td className="rating-extra" data-bonus={bonus > 0}>
                        {bonus > 0 ? '+' : ''}
                        {fmt(bonus)}
                      </td>
                      <td className="rating-extra" data-penalty={penalties > 0}>
                        {penalties > 0 ? '−' + fmt(penalties) : '0'}
                      </td>
                      <td>{fmt(total?.bestMove ?? 0)}</td>
                      {ciEnabled && <td>{fmt(total?.ci ?? 0)}</td>}
                      <td data-scored={method === 'average'}>
                        {fmt(row.average)}
                      </td>
                      <td data-scored={method === 'sum'}>{fmt(row.points)}</td>
                      <td data-scored={method === 'weighted'}>
                        {fmt(
                          method === 'weighted'
                            ? row.score
                            : weightedScore(row.points, row.rate),
                        )}
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </>
  )
}
