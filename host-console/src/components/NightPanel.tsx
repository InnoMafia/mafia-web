import { useEffect, useState, type ReactNode } from 'react';
import { Award, Crosshair, Crown, Moon, Save, Shield, Trash2, Undo2 } from 'lucide-react';
import { useGame } from '../state/context';
import type { BestMove, NightDraft, Player } from '../state/types';
import { isBlack } from '../state/roles';
import { BEST_MOVE_BONUS, bestMoveCandidates, firstShotId, isPlayerOut, puBestMoveBlocked } from '../state/voting';
import { GlassCard } from './ui/GlassCard';
import { Button } from './ui/Button';
import { Select, type SelectOption } from './ui/Select';
import s from './NightPanel.module.css';

const FIELDS: { field: keyof NightDraft; label: string; icon: ReactNode; tone: string }[] = [
  { field: 'shotId', label: 'Отстрел', icon: <Crosshair size={16} />, tone: s.toneShot },
  { field: 'donCheckId', label: 'Проверка Дона', icon: <Crown size={16} />, tone: s.toneDon },
  { field: 'sheriffCheckId', label: 'Проверка Шерифа', icon: <Shield size={16} />, tone: s.toneSheriff },
];

const playerName = (p?: Player) => (p ? `Игрок ${p.id}${p.nick ? ` · ${p.nick}` : ''}` : '—');

/** Ночь после текущего дня, история ночей круга и ЛХ. */
export function NightPanel() {
  const { state, dispatch } = useGame();
  const { players, nightDraft, nightCounter, rolesHidden } = state;
  const nights = state.rounds[state.currentRound]?.nights ?? [];
  const byId = (id: number | null) => (id == null ? undefined : players.find((p) => p.id === id));
  const firstShotNight = firstShotId(state.rounds) == null;

  const options = (field: keyof NightDraft): SelectOption[] => [
    { value: '', label: field === 'shotId' ? '— промах —' : '— не выбран —' },
    ...players.map((p) => ({
      value: String(p.id),
      label: `${playerName(p)}${p.isKilled ? ' (убит)' : p.isVotedOut ? ' (заголосован)' : p.isRemoved ? ' (удалён)' : ''}`,
      disabled:
        // Стрелять в уже выбывших бессмысленно.
        (field === 'shotId' && isPlayerOut(p)) ||
        // В ночь первого отстрела Дон не проверяет того, в кого стрелял (п. 4.6.9).
        (field === 'donCheckId' && firstShotNight && nightDraft.shotId === p.id),
    })),
  ];

  const donResult = (id: number | null) => {
    const p = byId(id);
    if (!p) return null;
    if (rolesHidden) return 'скрыто';
    return p.role === 'sheriff' ? 'шериф' : 'не шериф';
  };
  const sheriffResult = (id: number | null) => {
    const p = byId(id);
    if (!p) return null;
    if (rolesHidden) return 'скрыто';
    if (p.role === 'none') return 'роль не назначена';
    return isBlack(p.role) ? 'чёрный' : 'красный';
  };

  const candidates = bestMoveCandidates(state);

  return (
    <GlassCard
      title={
        <span className={s.title}>
          <Moon size={18} aria-hidden="true" />
          <span className="shimmer">Ночь {nightCounter}</span>
        </span>
      }
      delay={210}
      actions={<span className={s.counter}>после дня {state.currentRound}</span>}
    >
      <div className={s.fields}>
        {FIELDS.map(({ field, label, icon, tone }) => (
          <div key={field} className={s.field}>
            <span className={`${s.icon} ${tone}`} aria-hidden="true">
              {icon}
            </span>
            <span className={s.label}>{label}</span>
            <Select
              value={nightDraft[field] == null ? '' : String(nightDraft[field])}
              options={options(field)}
              onChange={(v) => dispatch({ type: 'SET_NIGHT_DRAFT', field, value: v === '' ? null : Number(v) })}
              aria-label={label}
            />
          </div>
        ))}
      </div>

      <Button variant="primary" size="lg" block icon={<Save size={16} />} onClick={() => dispatch({ type: 'SAVE_NIGHT', now: Date.now() })}>
        Сохранить ночь
      </Button>
      <p className={s.hint}>
        Отстрелянный будет помечен «Убит». Начнётся день {state.currentRound + 1}: его откроет следующий по очереди игрок.
      </p>

      {nights.length > 0 && (
        <ol className={s.history} aria-label="Ночи этого круга">
          {nights.map((n) => (
            <li key={n.id} className={s.night}>
              <b className={s.nightNum}>Ночь {n.number}</b>
              <div className={s.nightBody}>
                <span>
                  <Crosshair size={13} className={s.toneShotText} aria-hidden="true" /> {n.shotId ? `Игрок ${n.shotId}` : 'промах'}
                </span>
                {n.donCheckId && (
                  <span>
                    <Crown size={13} className={s.toneDonText} aria-hidden="true" /> Игрок {n.donCheckId} — {donResult(n.donCheckId)}
                  </span>
                )}
                {n.sheriffCheckId && (
                  <span>
                    <Shield size={13} className={s.toneSheriffText} aria-hidden="true" /> Игрок {n.sheriffCheckId} — {sheriffResult(n.sheriffCheckId)}
                  </span>
                )}
              </div>
              <button
                type="button"
                className={s.del}
                aria-label={`Удалить ночь ${n.number}`}
                title="Удалить из истории"
                onClick={() => dispatch({ type: 'DELETE_NIGHT', nightId: n.id })}
              >
                <Trash2 size={14} />
              </button>
            </li>
          ))}
        </ol>
      )}

      {puBestMoveBlocked(state.rounds) && (
        <p className={s.hint}>В первый день по голосованию ушли двое или больше — у первого убитого нет права на ЛХ (п. 7.10).</p>
      )}
      {candidates.map((c) => (
        <BestMoveSection key={c.playerId} playerId={c.playerId} reason={c.reason} saved={state.bestMoves[c.playerId]} />
      ))}
    </GlassCard>
  );
}

/**
 * ЛХ: игрок называет трёх игроков. За 1 чёрного +0.1, за 2 — +0.3, за 3 — +0.6.
 * Право на ЛХ: первый убитый или игрок, заголосованный при 10 игроках («слом»).
 */
function BestMoveSection({ playerId, reason, saved }: { playerId: number; reason: 'pu' | 'slom'; saved?: BestMove }) {
  const { state, dispatch } = useGame();
  const [picks, setPicks] = useState<string[]>(['', '', '']);

  // Подставляем уже записанный ЛХ в поля.
  useEffect(() => {
    setPicks(saved ? [0, 1, 2].map((i) => (saved.picks[i] ? String(saved.picks[i]) : '')) : ['', '', '']);
  }, [saved]);

  const shooter = state.players.find((p) => p.id === playerId);
  const chosen = picks.filter(Boolean);
  const complete = chosen.length === 3 && new Set(chosen).size === 3;
  const rolesMissing = state.players.some((p) => p.role === 'none');

  const options = (i: number): SelectOption[] => [
    { value: '', label: '—' },
    ...state.players
      .filter((p) => p.id !== playerId)
      .map((p) => ({
        value: String(p.id),
        label: `Игрок ${p.id}`,
        // Один и тот же игрок не может быть назван дважды.
        disabled: picks.some((v, j) => j !== i && v === String(p.id)),
      })),
  ];

  return (
    <div className={s.bestMove}>
      <div className={s.bmHead}>
        <span className={s.bmTitle}>
          <Award size={16} aria-hidden="true" /> ЛХ · {playerName(shooter)}
          {reason === 'slom' && <span className={s.bmTag}>слом при 10</span>}
        </span>
        <span className={s.bmHint}>1 чёрный +{BEST_MOVE_BONUS[1]} · 2 — +{BEST_MOVE_BONUS[2]} · 3 — +{BEST_MOVE_BONUS[3]}</span>
      </div>
      <div className={s.bmPicks}>
        {[0, 1, 2].map((i) => (
          <Select
            key={i}
            value={picks[i]}
            options={options(i)}
            onChange={(v) => setPicks((prev) => prev.map((x, j) => (j === i ? v : x)))}
            aria-label={`ЛХ игрока ${playerId}: номер ${i + 1} из 3`}
          />
        ))}
        <Button
          variant="soft"
          disabled={!complete}
          onClick={() => dispatch({ type: 'SET_BEST_MOVE', playerId, picks: chosen.map(Number) })}
        >
          {saved ? 'Обновить ЛХ' : 'Записать ЛХ'}
        </Button>
      </div>
      {saved && (
        <div className={s.bmResult}>
          <span>
            {state.rolesHidden
              ? `ЛХ записан: ${saved.picks.join(', ')}`
              : `Чёрных: ${saved.blackCount} → +${saved.bonus} за ЛХ`}
          </span>
          <Button size="sm" variant="ghost" icon={<Undo2 size={14} />} onClick={() => dispatch({ type: 'CLEAR_BEST_MOVE', playerId })}>
            Отменить
          </Button>
        </div>
      )}
      {!saved && rolesMissing && <p className={s.hint}>Роли назначены не всем — чёрные считаются по текущим ролям.</p>}
    </div>
  );
}
