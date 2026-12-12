import { memo } from 'react';
import type { GameRecord } from '../db/types';
import { gameScore } from '../db/stats';
import { RoleIcon } from './RoleIcon';
import s from './GameCard.module.css';

export const formatDate = (ms: number) => {
  const d = new Date(ms);
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${pad(d.getDate())}-${pad(d.getMonth() + 1)}-${d.getFullYear()} ${pad(d.getHours())}:${pad(d.getMinutes())}`;
};

export const formatScore = (v: number) => (v === 0 ? '' : String(Math.round(v * 1000) / 1000).replace('.', ','));

/**
 * Карточка игры: шапка в цвет победителя (красная — красные, чёрная — чёрные),
 * 10 строк с ролью и итоговым баллом. Первый убитый подсвечен.
 */
export const GameCard = memo(function GameCard({
  game, ciByGame, highlight,
}: {
  game: GameRecord;
  ciByGame: Map<string, number>;
  /** Ник, который ищут, — подсвечивается в строках. */
  highlight?: string;
}) {
  const q = highlight?.trim().toLowerCase();
  return (
    <a href={`#/games/${encodeURIComponent(game.id)}`} className={s.card} aria-label={`Игра ${game.number}`}>
      <div className={`${s.head} ${s[game.winner]}`}>
        <b className={s.title}>Игра {game.number}</b>
        <span>{game.judge || 'Судья не указан'}</span>
        <span className={s.date}>{formatDate(game.date)}</span>
      </div>
      <table className={s.table}>
        <tbody>
          {game.players.map((p) => {
            const ci = ciByGame.get(`${game.id}:${p.seat}`) ?? 0;
            const match = q && p.nick.toLowerCase().includes(q);
            return (
              <tr key={p.seat} className={[p.isFirstKilled && s.pu, match && s.match].filter(Boolean).join(' ')}>
                <td className={s.seat}>{p.seat}</td>
                <td className={s.nick}>{p.nick}</td>
                <td className={s.role}>
                  <RoleIcon role={p.role} />
                </td>
                <td className={s.score}>{formatScore(gameScore(game, p, ci))}</td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </a>
  );
});
