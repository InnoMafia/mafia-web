import { Button } from '@/components/ui/button'
import type { SendAction } from './game'
import { outcomes, type Game } from './game-state'

export function GameActions({ game, send }: { game: Game; send: SendAction }) {
  const results = { civilian: 'Мирные', mafia: 'Мафия', draw: 'Ничья' }
  return (
    <section className="judge-panel" id="game-result" tabIndex={-1}>
      <div className="judge-panel-header">
        <h2>Итог игры</h2>
      </div>
      <div className="judge-section judge-controls">
        <div className="judge-controls" role="group" aria-label="Победитель">
          {outcomes.map((value) => (
            <Button
              className="judge-compact judge-secondary"
              key={value}
              aria-pressed={game.outcome === value}
              onClick={() =>
                send({
                  type: 'outcome',
                  value: game.outcome === value ? null : value,
                })
              }
            >
              {results[value]}
            </Button>
          ))}
        </div>
      </div>
    </section>
  )
}
