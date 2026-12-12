import { useMemo } from 'react';
import { useGame } from '../state/context';
import { countRoles } from '../state/roles';
import { GlassCard } from './ui/GlassCard';
import { PlayerRow } from './PlayerRow';
import s from './PlayerTable.module.css';

/** Таблица из 10 игроков. */
export function PlayerTable() {
  const { state, dispatch } = useGame();
  const roleCounts = useMemo(() => countRoles(state.players), [state.players]);
  const round = state.rounds[state.currentRound];
  const candidates = round?.candidates ?? [];
  const votingLocked = (round?.voting.stage ?? 'main') !== 'main';

  return (
    <GlassCard className={s.table} delay={90} aria-label="Игроки">
      <div className={s.head} aria-hidden="true">
        <span>№</span>
        <span>Ник</span>
        <span>Роль</span>
        <span className={s.c}>Фолы</span>
        <span className={s.c}>Баллы</span>
        <span className={s.c} title="Дисциплинарный минус">ДМ</span>
        <span className={s.c}>Статус</span>
        <span />
      </div>
      <div className={s.rows}>
        {state.players.map((p, i) => (
          <PlayerRow
            key={p.id}
            player={p}
            index={i}
            isCurrent={i === state.currentPlayerIndex}
            rolesHidden={state.rolesHidden}
            roleCounts={roleCounts}
            isCandidate={candidates.includes(p.id)}
            votingLocked={votingLocked}
            dispatch={dispatch}
          />
        ))}
      </div>
    </GlassCard>
  );
}
