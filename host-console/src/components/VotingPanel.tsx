import { ArrowUp, Hand, RotateCcw, Save, Undo2, X } from 'lucide-react';
import { useGame } from '../state/context';
import type { Player } from '../state/types';
import { listPlayers as list, votingResultText } from '../state/votingText';
import { createVoting } from '../state/initialState';
import { aliveCount, fillVotes, isForbiddenSplit, maxVotesFor, raiseAllowed } from '../state/voting';
import { GlassCard } from './ui/GlassCard';
import { Badge } from './ui/Badge';
import { Button } from './ui/Button';
import { NumberInput } from './ui/NumberInput';
import s from './VotingPanel.module.css';

const name = (p?: Player) => (p ? `Игрок ${p.id}${p.nick ? ` · ${p.nick}` : ''}` : '');

/**
 * Голосование текущего круга.
 * У последнего кандидата голоса считаются автоматически: все, кто в игре, минус голоса за остальных.
 * «Сохранить голосование» подводит итог по правилам: заголосован / деление → переголосование → остаются
 * или (в разрешённых делениях п. 7.11.5) «Подняли» / «Оставили».
 */
export function VotingPanel() {
  const { state, dispatch } = useGame();
  const round = state.rounds[state.currentRound];
  const voting = round?.voting ?? createVoting();
  const stage = voting.stage;
  const alive = aliveCount(state.players);
  const byId = (id: number) => state.players.find((p) => p.id === id);

  // Какой список показываем: основной или переголосование.
  const isRevote = stage === 'revote' || stage === 'raise';
  const candidates = isRevote ? voting.revoteCandidates : round?.candidates ?? [];
  const rawVotes = isRevote ? voting.revoteVotes : round?.votes ?? {};
  // После подведения итога голоса уже сохранены целиком; до — считаем последнего автоматически.
  const editable = stage === 'main' || stage === 'revote';
  const filled = editable ? fillVotes(candidates, rawVotes, alive) : rawVotes;

  const setVotes = (id: number, value: number) =>
    dispatch({ type: isRevote ? 'SET_REVOTE_VOTES' : 'SET_VOTES', id, value });

  return (
    <GlassCard
      title={`Голосование · Круг ${state.currentRound}`}
      shimmer
      delay={150}
      actions={<span className={s.total}>в игре: {alive}</span>}
    >
      {stage === 'revote' && (
        <div className={`${s.banner} ${s.bannerWarn}`} role="status">
          <b>Деление.</b> Поровну голосов у: {list(voting.revoteCandidates)}. У каждого 30 секунд, затем повторное
          голосование между ними.
          {isForbiddenSplit(voting.revoteCandidates.length, voting.aliveAtTie ?? alive) && (
            <> Деление троих при 9 игроках запрещено (п. 4.5.14): если стол поделится снова, игроки останутся, а красные получат −0.3.</>
          )}
          {!raiseAllowed(voting.revoteCandidates.length, alive) && !isForbiddenSplit(voting.revoteCandidates.length, alive) && (
            <> Если голоса снова поделятся между теми же игроками — они остаются.</>
          )}
        </div>
      )}

      {stage === 'raise' && (
        <div className={`${s.banner} ${s.bannerWarn}`} role="status">
          <b>Повторное деление</b> {voting.revoteCandidates.length}/{alive} между: {list(voting.revoteCandidates)}. Проводится
          голосование за подъём всех (п. 7.11.5).
        </div>
      )}

      {stage === 'done' && voting.result && (
        <div className={`${s.banner} ${s.bannerDone}`} role="status">
          {votingResultText(voting.result)}
        </div>
      )}

      {candidates.length === 0 ? (
        <p className={s.empty}>
          Кандидатов пока нет. Нажмите «В голосование» в строке игрока — можно выдвинуть нескольких подряд.
        </p>
      ) : (
        <ul className={s.list}>
          {candidates.map((id, i) => {
            const p = byId(id);
            if (!p) return null;
            const n = filled[id] ?? 0;
            const isLast = i === candidates.length - 1;
            return (
              <li key={id} className={[s.item, p.isVotedOut && s.out].filter(Boolean).join(' ')}>
                <Badge number={p.id} small />
                <div className={s.info}>
                  <div className={s.name}>
                    <b>{name(p)}</b>
                    {p.isVotedOut && <span className={s.tag}>заголосован</span>}
                  </div>
                  <div className={s.bar} aria-hidden="true">
                    <div className={s.fill} style={{ width: `${alive ? Math.min(100, (n / alive) * 100) : 0}%` }} />
                  </div>
                </div>
                {editable && !isLast ? (
                  <NumberInput
                    steppers
                    value={n}
                    min={0}
                    max={maxVotesFor(candidates, rawVotes, alive, id)}
                    onChange={(v) => setVotes(id, v)}
                    aria-label={`Голоса за игрока ${p.id}`}
                    className={s.counter}
                  />
                ) : (
                  <div
                    className={s.auto}
                    title={editable ? 'Считается автоматически: в игре минус голоса за остальных' : undefined}
                    aria-label={`Голоса за игрока ${p.id}: ${n}`}
                  >
                    <b className="mono">{n}</b>
                    {editable && <span>авто</span>}
                  </div>
                )}
                {stage === 'main' ? (
                  <button
                    type="button"
                    className={s.iconBtn}
                    aria-label={`Убрать игрока ${p.id} из голосования`}
                    title="Убрать из голосования"
                    onClick={() => dispatch({ type: 'REMOVE_CANDIDATE', id })}
                  >
                    <X size={16} />
                  </button>
                ) : (
                  <span />
                )}
              </li>
            );
          })}
        </ul>
      )}

      {editable && candidates.length > 0 && (
        <Button
          variant="primary"
          size="lg"
          block
          icon={<Save size={16} />}
          onClick={() => dispatch({ type: 'SAVE_VOTING' })}
        >
          {stage === 'revote' ? 'Сохранить переголосование' : 'Сохранить голосование'}
        </Button>
      )}

      {stage === 'raise' && (
        <div className={s.raise}>
          <Button variant="danger" size="lg" icon={<ArrowUp size={16} />} onClick={() => dispatch({ type: 'RESOLVE_RAISE', raise: true })}>
            Подняли
          </Button>
          <Button size="lg" icon={<Hand size={16} />} onClick={() => dispatch({ type: 'RESOLVE_RAISE', raise: false })}>
            Оставили
          </Button>
        </div>
      )}

      {stage !== 'main' && (
        <Button
          variant="ghost"
          size="sm"
          icon={stage === 'done' ? <Undo2 size={14} /> : <RotateCcw size={14} />}
          onClick={() => dispatch({ type: 'UNDO_VOTING' })}
          className={s.undo}
        >
          {stage === 'done' ? 'Отменить итог' : 'Начать голосование заново'}
        </Button>
      )}
    </GlassCard>
  );
}
