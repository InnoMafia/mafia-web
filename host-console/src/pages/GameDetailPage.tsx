import { useMemo, useState } from 'react';
import { ArrowLeft, Trash2 } from 'lucide-react';
import { useDb } from '../db/context';
import { computeTable, filterGames, gameScore } from '../db/stats';
import type { GamePlayerRecord, Winner } from '../db/types';
import type { Role } from '../state/types';
import { ROLE_COLORS, ROLE_LABELS, SELECTABLE_ROLES } from '../state/roles';
import { votingResultText } from '../state/votingText';
import { navigate } from '../hooks/useHashRoute';
import { GlassCard } from '../components/ui/GlassCard';
import { Button } from '../components/ui/Button';
import { Modal } from '../components/ui/Modal';
import { NumberInput } from '../components/ui/NumberInput';
import { Select } from '../components/ui/Select';
import { formatDate, formatScore } from '../components/GameCard';
import s from './pages.module.css';

const WINNERS: { value: Winner; label: string }[] = [
  { value: 'red', label: 'Красные' },
  { value: 'black', label: 'Чёрные' },
  { value: 'draw', label: 'Ничья' },
];

const ROLE_OPTIONS = [{ value: 'none', label: '—' }, ...SELECTABLE_ROLES.map((r) => ({ value: r, label: ROLE_LABELS[r] }))];

/** Одна игра: итог, правка баллов и ролей, голосования и ночи. */
export function GameDetailPage({ id }: { id: string }) {
  const { db, dbDispatch } = useDb();
  const [confirmDelete, setConfirmDelete] = useState(false);
  const game = db.games.find((g) => g.id === id);
  const tournament = db.tournaments.find((t) => t.id === game?.tournamentId);

  const { ciByGame } = useMemo(
    () => computeTable(game ? filterGames(db.games, game.tournamentId) : []),
    [db.games, game],
  );

  if (!game) {
    return (
      <GlassCard>
        <p className={s.empty}>Игра не найдена — возможно, она удалена.</p>
        <a className={s.back} href="#/games">
          ← Ко всем играм
        </a>
      </GlassCard>
    );
  }

  const updatePlayer = (seat: number, patch: Partial<GamePlayerRecord>) =>
    dbDispatch({
      type: 'UPDATE_GAME',
      id: game.id,
      patch: { players: game.players.map((p) => (p.seat === seat ? { ...p, ...patch } : p)) },
    });

  const rounds = Object.entries(game.rounds)
    .map(([k, r]) => ({ n: Number(k), r }))
    .sort((a, b) => a.n - b.n)
    .filter(({ r }) => r.voting.result || r.nights.length || r.candidates.length);

  return (
    <div className={s.page}>
      <GlassCard>
        <a className={s.back} href="#/games">
          <ArrowLeft size={14} style={{ verticalAlign: -2 }} /> Все игры
        </a>
        <div className={s.gameHead}>
          <div>
            <h1 className={s.gameTitle}>
              Игра {game.number} · Тур {game.tour}
            </h1>
            <p className={s.hint}>
              {tournament?.name} · {formatDate(game.date)}
            </p>
          </div>
          <label className={s.field}>
            <span>Судья</span>
            <input
              className={s.input}
              value={game.judge}
              list="player-names"
              onChange={(e) => dbDispatch({ type: 'UPDATE_GAME', id: game.id, patch: { judge: e.target.value } })}
            />
          </label>
          <label className={s.field}>
            <span>Тур</span>
            <NumberInput
              value={game.tour}
              min={1}
              max={99}
              steppers
              onChange={(v) => dbDispatch({ type: 'UPDATE_GAME', id: game.id, patch: { tour: v } })}
              aria-label="Тур"
              className={s.small}
            />
          </label>
          <div className={s.field}>
            <span>Победа</span>
            <div className={s.winSeg} role="radiogroup" aria-label="Победитель">
              {WINNERS.map((w) => (
                <button
                  key={w.value}
                  type="button"
                  role="radio"
                  aria-checked={game.winner === w.value}
                  className={`${s.winBtn} ${game.winner === w.value ? s[`win_${w.value}`] : ''}`}
                  onClick={() => dbDispatch({ type: 'UPDATE_GAME', id: game.id, patch: { winner: w.value } })}
                >
                  {w.label}
                </button>
              ))}
            </div>
          </div>
          <div style={{ marginLeft: 'auto' }}>
            <Button variant="danger" icon={<Trash2 size={16} />} onClick={() => setConfirmDelete(true)}>
              Удалить игру
            </Button>
          </div>
        </div>
      </GlassCard>

      <GlassCard title="Игроки и баллы">
        <div className={s.tableWrap}>
          <table className={s.table}>
            <thead>
              <tr>
                <th className={s.rank}>№</th>
                <th className={s.left}>Ник</th>
                <th>Роль</th>
                <th title="Допы судьи">Допы</th>
                <th title="Баллы за лучший ход">ЛХ</th>
                <th title="Минусы: технические фолы, удаления, штрафы">Минус</th>
                <th title="Первый убитый">ПУ</th>
                <th title="Компенсация первому убитому">Ci</th>
                <th>Итог</th>
              </tr>
            </thead>
            <tbody>
              {game.players.map((p) => {
                const ci = ciByGame.get(`${game.id}:${p.seat}`) ?? 0;
                return (
                  <tr key={p.seat}>
                    <td className={s.rank}>{p.seat}</td>
                    <td className={s.left}>
                      <input
                        className={`${s.input} ${s.cellInput}`}
                        value={p.nick}
                        list="player-names"
                        aria-label={`Ник, место ${p.seat}`}
                        onChange={(e) => updatePlayer(p.seat, { nick: e.target.value })}
                      />
                    </td>
                    <td style={{ minWidth: 140 }}>
                      <Select
                        value={p.role}
                        options={ROLE_OPTIONS}
                        dotColor={ROLE_COLORS[p.role]}
                        onChange={(v) => updatePlayer(p.seat, { role: v as Role })}
                        aria-label={`Роль, место ${p.seat}`}
                      />
                    </td>
                    <td className={s.numCell}>
                      <NumberInput value={p.extra} min={-2} max={2} step={0.1} onChange={(v) => updatePlayer(p.seat, { extra: v })} aria-label={`Допы, место ${p.seat}`} />
                    </td>
                    <td className={s.numCell}>
                      <NumberInput value={p.lh} min={0} max={0.6} step={0.1} onChange={(v) => updatePlayer(p.seat, { lh: v })} aria-label={`ЛХ, место ${p.seat}`} />
                    </td>
                    <td className={s.numCell}>
                      <NumberInput value={p.minus} min={0} max={3} step={0.1} onChange={(v) => updatePlayer(p.seat, { minus: v })} aria-label={`Минус, место ${p.seat}`} />
                    </td>
                    <td>
                      <input
                        type="checkbox"
                        checked={p.isFirstKilled}
                        aria-label={`Первый убитый, место ${p.seat}`}
                        style={{ width: 18, height: 18, accentColor: 'var(--a2)' }}
                        onChange={(e) =>
                          dbDispatch({
                            type: 'UPDATE_GAME',
                            id: game.id,
                            // ПУ в игре один.
                            patch: { players: game.players.map((x) => ({ ...x, isFirstKilled: x.seat === p.seat ? e.target.checked : false })) },
                          })
                        }
                      />
                    </td>
                    <td className={s.num}>{formatScore(ci) || '—'}</td>
                    <td className={`${s.num} ${s.strong}`}>{formatScore(gameScore(game, p, ci)) || '0'}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
        <p className={s.hint}>Изменения сохраняются сразу и пересчитывают турнирную таблицу.</p>
      </GlassCard>

      {rounds.length > 0 && (
        <GlassCard title="Ход игры">
          <ul className={s.rounds}>
            {rounds.map(({ n, r }) => (
              <li key={n} className={s.roundItem}>
                <b>День {n}</b>
                <div>
                  {r.voting.result
                    ? votingResultText(r.voting.result)
                    : r.candidates.length
                      ? `Выставлены: ${r.candidates.map((c) => `Игрок ${c}`).join(', ')}`
                      : 'Голосования не было'}
                  {r.nights.map((night) => (
                    <div key={night.id}>
                      Ночь {night.number}: {night.shotId ? `убит Игрок ${night.shotId}` : 'промах'}
                      {night.donCheckId && ` · Дон проверил ${night.donCheckId}`}
                      {night.sheriffCheckId && ` · Шериф проверил ${night.sheriffCheckId}`}
                    </div>
                  ))}
                </div>
              </li>
            ))}
          </ul>
        </GlassCard>
      )}

      <Modal
        open={confirmDelete}
        title={`Удалить игру ${game.number}?`}
        onClose={() => setConfirmDelete(false)}
        footer={
          <>
            <Button onClick={() => setConfirmDelete(false)}>Отмена</Button>
            <Button
              variant="danger"
              onClick={() => {
                dbDispatch({ type: 'DELETE_GAME', id: game.id });
                setConfirmDelete(false);
                navigate('/games');
              }}
            >
              Удалить
            </Button>
          </>
        }
      >
        Игра пропадёт из списка и из турнирной таблицы. Отменить это нельзя.
      </Modal>
    </div>
  );
}
