import { Button } from '@/components/ui/button'
import { X, Vote as BallotIcon, History, Save } from '@/components/icons'
import type { SendAction } from './game'
import {
  placeOf,
  playerLabel,
  type Day,
  type Game,
  type Vote,
} from './game-state'

const roundLabels = { main: 'Основное голосование', runoff: 'Переголосование' }

function VoteShare({
  game,
  vote,
  total,
}: {
  game: Game
  vote: Vote
  total: number
}) {
  const count = vote.count ?? 0
  const place = placeOf(game, vote.candidate)
  return (
    <>
      <span className="judge-vote-seat">
        <span className="sr-only">Игрок </span>
        {place}
      </span>
      <div className="judge-vote-info">
        <strong>{game.players[place - 1]?.name || 'Без ника'}</strong>
        <div className="judge-vote-track" aria-hidden="true">
          <div
            style={{
              width: total ? Math.min(100, (count / total) * 100) + '%' : '0%',
            }}
          />
        </div>
      </div>
    </>
  )
}

function VotesSummary({ game, votes }: { game: Game; votes: Vote[] }) {
  const total = votes.reduce((sum, vote) => sum + (vote.count ?? 0), 0)
  return (
    <ul className="judge-vote-summary">
      {votes.map((vote) => (
        <li key={vote.candidate}>
          <div className="judge-ballot-heading">
            <VoteShare game={game} vote={vote} total={total} />
            <b>{vote.count ?? '—'}</b>
          </div>
          {game.namedVoting && (
            <span className="judge-muted">
              {vote.voters?.length
                ? 'Голосовали: ' +
                  vote.voters.map((id) => placeOf(game, id)).join(', ')
                : vote.count
                  ? 'Введено числом'
                  : '—'}
            </span>
          )}
        </li>
      ))}
    </ul>
  )
}

function VoteInput({
  vote,
  label,
  max,
  send,
}: {
  vote: Vote
  label: string
  max: number
  send: SendAction
}) {
  const count = vote.count ?? 0
  const id = vote.candidate
  return (
    <input
      className="judge-vote-input"
      key={count}
      type="text"
      inputMode="numeric"
      role="spinbutton"
      aria-label={'Голоса за ' + label}
      aria-valuemin={0}
      aria-valuemax={max}
      aria-valuenow={count}
      defaultValue={count}
      maxLength={2}
      onFocus={(event) => event.currentTarget.select()}
      onBlur={(event) => {
        const input = event.currentTarget
        const value = /^\d{1,2}$/.test(input.value)
          ? Math.min(max, Number(input.value))
          : count
        input.value = String(value)
        if (value !== count) send({ type: 'voteCount', id, value })
      }}
      onKeyDown={(event) => {
        const input = event.currentTarget
        if (event.key === 'Escape') input.value = String(count)
        if (event.key === 'Escape' || event.key === 'Enter') input.blur()
        if (event.key === 'ArrowUp' || event.key === 'ArrowDown') {
          event.preventDefault()
          const value = Number(input.value)
          input.value = String(
            Math.max(
              0,
              Math.min(
                max,
                (Number.isInteger(value) ? value : count) +
                  (event.key === 'ArrowUp' ? 1 : -1),
              ),
            ),
          )
          input.select()
        }
      }}
    />
  )
}

function Candidate({
  game,
  vote,
  last,
  remaining,
  electorate,
  canRemove,
  send,
}: {
  game: Game
  vote: Vote
  last: boolean
  remaining: number
  electorate: number[]
  canRemove: boolean
  send: SendAction
}) {
  const id = vote.candidate
  const label = playerLabel(game, id)
  const max = (vote.count ?? 0) + remaining
  return (
    <div className="judge-inset judge-ballot-row">
      <div className="judge-ballot-heading">
        <VoteShare game={game} vote={vote} total={electorate.length} />
        {last || game.namedVoting ? (
          <output
            className="judge-vote-count"
            aria-label={(last ? 'Остаток голосов ' : 'Голоса ') + label}
          >
            <b>{vote.count ?? '—'}</b>
            {last && <span>авто</span>}
          </output>
        ) : (
          <VoteInput vote={vote} max={max} label={label} send={send} />
        )}
        {canRemove && (
          <Button
            className="judge-icon-button judge-ballot-remove"
            aria-label={'Снять с голосования ' + label}
            onClick={() => send({ type: 'nominate', id })}
          >
            <X aria-hidden="true" />
          </Button>
        )}
      </div>
      {last ? (
        game.namedVoting && (
          <p className="judge-muted">
            {vote.voters?.length
              ? 'Голосовали: ' +
                vote.voters.map((voter) => placeOf(game, voter)).join(', ')
              : vote.count && !vote.voters
                ? 'Номера появятся после поимённого ввода остальных голосов.'
                : ''}
          </p>
        )
      ) : game.namedVoting ? (
        <>
          <div
            className="judge-controls"
            role="group"
            aria-label={'Кто голосовал за ' + label}
          >
            {electorate.map((voter) => (
              <Button
                key={voter}
                className="judge-icon-button"
                aria-label={playerLabel(game, voter) + ' голосует за ' + label}
                aria-pressed={Boolean(vote.voters?.includes(voter))}
                onClick={() => send({ type: 'voteVoter', id, voter })}
              >
                {placeOf(game, voter)}
              </Button>
            ))}
            <Button
              className="judge-compact judge-secondary"
              aria-label={'Ноль голосов за ' + label}
              aria-pressed={vote.count === 0}
              onClick={() => send({ type: 'voteVoter', id, voter: null })}
            >
              0 голосов
            </Button>
          </div>
          {Boolean(vote.count) && vote.voters === null && (
            <p className="judge-muted">
              Введено числом. Выбор игроков заменит это число.
            </p>
          )}
        </>
      ) : (
        <div
          className="judge-vote-choices"
          role="group"
          aria-label={'Количество голосов за ' + label}
        >
          {Array.from({ length: max + 1 }, (_, value) => (
            <Button
              className="judge-icon-button"
              key={value}
              aria-label={'Голосов за ' + label + ': ' + value}
              aria-pressed={value === vote.count}
              onClick={() => send({ type: 'voteCount', id, value })}
            >
              {value}
            </Button>
          ))}
        </div>
      )}
    </div>
  )
}

function EditRoundButtons({
  day,
  index,
  send,
}: {
  day: Day
  index: number
  send: SendAction
}) {
  return (
    <div className="judge-controls">
      {(['main', 'runoff'] as const)
        .filter(
          (round) =>
            day[round].length && (day.stage !== 'runoff' || round === 'main'),
        )
        .map((round) => (
          <Button
            key={round}
            className="judge-compact judge-secondary"
            onClick={() => send({ type: 'review', index, round })}
          >
            {round === 'main'
              ? 'Исправить основное голосование'
              : 'Исправить переголосование'}
          </Button>
        ))}
    </div>
  )
}

function Ballot({ game, send }: { game: Game; send: SendAction }) {
  const { day, round, votes, electorate } = game.election
  const review = game.review
  if (!votes.length && day.stage === 'main' && !review) return null
  const remaining = votes.at(-1)?.count
  return (
    <div className="judge-section">
      {day.stage === 'lift' ? (
        <>
          <strong>Подъём стола</strong>
          <VotesSummary game={game} votes={votes} />
          <p>
            После переголосования снова поровну.{' '}
            {day.tied.map((id) => playerLabel(game, id)).join(', ')}
          </p>
          <div
            className="judge-lift-actions"
            role="group"
            aria-label="Решение по подъёму стола"
          >
            <Button
              className="judge-lift-choice"
              data-choice="lift"
              onClick={() => send({ type: 'lift', eliminate: true })}
            >
              Подняли
            </Button>
            <Button
              className="judge-lift-choice"
              data-choice="stay"
              onClick={() => send({ type: 'lift', eliminate: false })}
            >
              Оставили
            </Button>
          </div>
        </>
      ) : (
        <>
          {round === 'runoff' && (
            <strong className="judge-runoff">Переголосование</strong>
          )}
          {votes.map((vote, index) => (
            <Candidate
              key={vote.candidate}
              game={game}
              vote={vote}
              last={index === votes.length - 1}
              remaining={remaining ?? 0}
              electorate={electorate}
              canRemove={!review && round === 'main'}
              send={send}
            />
          ))}
          {votes.length > 0 && (
            <div className="judge-controls">
              {remaining === null && (
                <p className="judge-muted" role="status">
                  Голосов больше, чем голосующих. Уменьшите число голосов.
                </p>
              )}
              <Button
                className="judge-compact judge-primary judge-save-vote"
                disabled={votes.some((vote) => vote.count === null)}
                onClick={() => send({ type: 'endVote' })}
              >
                <Save aria-hidden="true" />
                {round === 'runoff'
                  ? 'Завершить переголосование'
                  : 'Завершить голосование'}
              </Button>
            </div>
          )}
        </>
      )}
      {review ? (
        <div className="judge-controls">
          <Button
            className="judge-compact judge-secondary"
            onClick={() => send({ type: 'cancelReview' })}
          >
            Отменить исправление
          </Button>
        </div>
      ) : (
        day.stage !== 'main' && (
          <EditRoundButtons
            day={day}
            index={game.days.length - 1}
            send={send}
          />
        )
      )}
    </div>
  )
}

export function Voting({ game, send }: { game: Game; send: SendAction }) {
  const history = game.days
    .flatMap((day, index) => (day.stage !== 'main' ? [{ day, index }] : []))
    .reverse()
  const currentIndex = game.days.length - 1
  return (
    <>
      <section className="judge-panel" aria-labelledby="judge-vote-title">
        <div className="judge-panel-header">
          <h2 id="judge-vote-title">
            <BallotIcon />
            Голосование · день {game.days.length}
          </h2>
          <label>
            <input
              type="checkbox"
              checked={game.namedVoting}
              onChange={(event) =>
                send({
                  type: 'setting',
                  key: 'namedVoting',
                  value: event.currentTarget.checked,
                })
              }
            />
            Поимённые голоса
          </label>
        </div>
        {!game.review || game.review.index === currentIndex ? (
          <Ballot game={game} send={send} />
        ) : (
          <p className="judge-section judge-muted">
            Сейчас открыто исправление предыдущего голосования.
          </p>
        )}
      </section>
      {history.length > 0 && (
        <section className="judge-panel" aria-labelledby="judge-history-title">
          <div className="judge-panel-header">
            <h2 id="judge-history-title">
              <History />
              Предыдущие голосования
            </h2>
          </div>
          <div className="judge-section judge-history">
            {history.map(({ day, index }) => (
              <details
                key={index}
                className="judge-inset"
                open={
                  (game.review?.index === index && index !== currentIndex) ||
                  undefined
                }
              >
                <summary>
                  День {index + 1} ·{' '}
                  {day.stage === 'done'
                    ? day.out.length
                      ? (day.out.length === 1 ? 'Выбыл ' : 'Выбыли ') +
                        day.out.map((id) => '№' + placeOf(game, id)).join(', ')
                      : 'Оставили всех'
                    : roundLabels.main}
                </summary>
                {game.review?.index === index && index !== currentIndex ? (
                  <Ballot game={game} send={send} />
                ) : (
                  <div className="judge-section">
                    {(['main', 'runoff'] as const)
                      .filter(
                        (round) =>
                          day[round].length &&
                          (round !== 'runoff' || day.stage !== 'runoff'),
                      )
                      .map((round) => (
                        <div key={round} className="judge-archived-round">
                          <strong>{roundLabels[round]}</strong>
                          <VotesSummary game={game} votes={day[round]} />
                        </div>
                      ))}
                    {day.stage === 'done' && !game.review && (
                      <EditRoundButtons day={day} index={index} send={send} />
                    )}
                  </div>
                )}
              </details>
            ))}
          </div>
        </section>
      )}
    </>
  )
}
