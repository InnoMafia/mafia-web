import { useEffect, useMemo, useState } from 'react';
import { Save } from 'lucide-react';
import { useGame } from '../state/context';
import { detectWinner } from '../state/voting';
import { useDb, newId } from '../db/context';
import { buildGameRecord } from '../db/record';
import type { Winner } from '../db/types';
import { navigate } from '../hooks/useHashRoute';
import { Modal } from './ui/Modal';
import { Button } from './ui/Button';
import { Select } from './ui/Select';
import { NumberInput } from './ui/NumberInput';
import { cardLabelClass } from './ui/GlassCard';
import s from './FinishGameModal.module.css';

const WINNERS: { value: Winner; label: string }[] = [
  { value: 'red', label: 'Красные' },
  { value: 'black', label: 'Чёрные' },
  { value: 'draw', label: 'Ничья' },
];

/** Лимиты допов за игру (п. 8.4.1). */
const MAX_POSITIVE_SUM = 4;
const MAX_POSITIVE_PLAYERS = 7;

/** Завершение игры: победитель, турнир, тур, судья → запись в список игр. */
export function FinishGameModal({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { state, dispatch } = useGame();
  const { db, dbDispatch } = useDb();

  const detected = detectWinner(state.players);
  const [winner, setWinner] = useState<Winner>('red');
  const [tournamentId, setTournamentId] = useState(db.activeTournamentId);
  const [tour, setTour] = useState(1);
  const [judge, setJudge] = useState(db.judge);
  const [startNew, setStartNew] = useState(true);

  // Значения по умолчанию при каждом открытии.
  useEffect(() => {
    if (!open) return;
    setWinner(detected ?? 'red');
    setTournamentId(db.activeTournamentId);
    setJudge(db.judge);
    const tours = db.games.filter((g) => g.tournamentId === db.activeTournamentId).map((g) => g.tour);
    setTour(tours.length ? Math.max(...tours) : 1);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  const warnings = useMemo(() => {
    const list: string[] = [];
    if (state.players.some((p) => p.role === 'none')) list.push('Роли назначены не всем — победы и номинации у таких игроков не посчитаются.');
    const positive = state.players.filter((p) => p.points > 0);
    const sum = positive.reduce((acc, p) => acc + p.points, 0);
    if (sum > MAX_POSITIVE_SUM) list.push(`Сумма положительных допов ${sum.toFixed(1)} — больше ${MAX_POSITIVE_SUM} (п. 8.4.1).`);
    if (positive.length > MAX_POSITIVE_PLAYERS) list.push(`Положительные допы у ${positive.length} игроков — больше ${MAX_POSITIVE_PLAYERS} (п. 8.4.1).`);
    if (winner === 'draw' && positive.length) list.push('При ничьей положительные допы не начисляются (п. 8.4.8) — в таблице они не учтутся.');
    if (detected && detected !== winner) list.push(`По раскладу ролей за столом победили ${detected === 'red' ? 'красные' : 'чёрные'}.`);
    return list;
  }, [state.players, winner, detected]);

  const save = () => {
    const id = newId();
    dbDispatch({
      type: 'ADD_GAME',
      game: buildGameRecord(state, { id, tournamentId, tour, judge: judge.trim(), date: Date.now(), winner }),
    });
    if (tournamentId !== db.activeTournamentId) dbDispatch({ type: 'SET_ACTIVE_TOURNAMENT', id: tournamentId });
    if (startNew) dispatch({ type: 'RESET_GAME' });
    onClose();
    navigate(`/games/${id}`);
  };

  return (
    <Modal
      open={open}
      title="Завершить игру"
      onClose={onClose}
      width={520}
      footer={
        <>
          <Button onClick={onClose}>Отмена</Button>
          <Button variant="primary" icon={<Save size={16} />} onClick={save}>
            Сохранить игру
          </Button>
        </>
      }
    >
      <div className={s.form}>
        <div className={s.item}>
          <span className={cardLabelClass}>Победа</span>
          <div className={s.segmented} role="radiogroup" aria-label="Победитель">
            {WINNERS.map((w) => (
              <button
                key={w.value}
                type="button"
                role="radio"
                aria-checked={winner === w.value}
                className={winner === w.value ? `${s.seg} ${s[`on_${w.value}`]}` : s.seg}
                onClick={() => setWinner(w.value)}
              >
                {w.label}
              </button>
            ))}
          </div>
        </div>

        <label className={s.item}>
          <span className={cardLabelClass}>Турнир</span>
          <Select
            value={tournamentId}
            options={db.tournaments.map((t) => ({ value: t.id, label: t.name }))}
            onChange={setTournamentId}
            aria-label="Турнир"
          />
        </label>

        <div className={s.row}>
          <label className={s.item}>
            <span className={cardLabelClass}>Тур</span>
            <NumberInput value={tour} min={1} max={99} steppers onChange={setTour} aria-label="Номер тура" />
          </label>
          <label className={s.item}>
            <span className={cardLabelClass}>Судья</span>
            <input className={s.input} value={judge} onChange={(e) => setJudge(e.target.value)} placeholder="Ник судьи" list="player-names" />
          </label>
        </div>

        <label className={s.check}>
          <input type="checkbox" checked={startNew} onChange={(e) => setStartNew(e.target.checked)} />
          Начать новую игру после сохранения
        </label>

        {warnings.length > 0 && (
          <ul className={s.warnings}>
            {warnings.map((w) => (
              <li key={w}>{w}</li>
            ))}
          </ul>
        )}
      </div>
    </Modal>
  );
}
