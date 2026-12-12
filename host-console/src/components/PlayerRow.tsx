import { memo, type Dispatch } from 'react';
import { Check, Crosshair, Vote } from 'lucide-react';
import type { Action } from '../state/actions';
import type { Player, Role } from '../state/types';
import { DM_MAX, POINTS_MAX, POINTS_MIN } from '../state/reducer';
import { ROLE_COLORS, ROLE_LABELS, ROLE_LIMITS, SELECTABLE_ROLES } from '../state/roles';
import { Badge } from './ui/Badge';
import { Button } from './ui/Button';
import { NumberInput } from './ui/NumberInput';
import { Select, type SelectOption } from './ui/Select';
import s from './PlayerRow.module.css';

interface PlayerRowProps {
  player: Player;
  index: number;
  isCurrent: boolean;
  rolesHidden: boolean;
  roleCounts: Record<Role, number>;
  isCandidate: boolean;
  /** Итог голосования подведён — состав кандидатов менять нельзя. */
  votingLocked: boolean;
  dispatch: Dispatch<Action>;
}

/** Опции роли: ключевые роли сверх лимита недоступны (кроме уже выбранной у этого игрока). */
function roleOptions(current: Role, counts: Record<Role, number>): SelectOption[] {
  const base: SelectOption[] = [{ value: 'none', label: '— роль —' }];
  return base.concat(
    SELECTABLE_ROLES.map((role) => {
      const limit = ROLE_LIMITS[role];
      const full = limit !== undefined && counts[role] >= limit && current !== role;
      return { value: role, label: ROLE_LABELS[role], disabled: full };
    }),
  );
}

const HIDDEN_OPTIONS: SelectOption[] = [{ value: 'hidden', label: '—' }];

export const PlayerRow = memo(function PlayerRow({
  player: p, index, isCurrent, rolesHidden, roleCounts, isCandidate, votingLocked, dispatch,
}: PlayerRowProps) {
  const out = p.isKilled || p.isVotedOut || p.isRemoved;
  const label = `Игрок ${p.id}`;

  const cls = [s.row, isCurrent && s.current, out && s.out].filter(Boolean).join(' ');

  return (
    <div className={cls} role="group" aria-label={`${label}${p.nick ? `, ${p.nick}` : ''}`} aria-current={isCurrent || undefined}>
      <Badge
        number={p.id}
        current={isCurrent}
        onClick={() => dispatch({ type: 'SET_CURRENT_PLAYER', index })}
        label={`Передать ход: ${label}`}
      />

      <input
        className={s.nick}
        placeholder="Ник игрока"
        value={p.nick}
        maxLength={24}
        list="player-names"
        aria-label={`Ник: ${label}`}
        onChange={(e) => dispatch({ type: 'SET_NICK', id: p.id, nick: e.target.value })}
      />

      {rolesHidden ? (
        <Select
          value="hidden"
          options={HIDDEN_OPTIONS}
          onChange={() => undefined}
          disabled
          aria-label={`Роль: ${label} (скрыта)`}
          title="Роли скрыты"
        />
      ) : (
        <Select
          value={p.role}
          options={roleOptions(p.role, roleCounts)}
          dotColor={ROLE_COLORS[p.role]}
          onChange={(v) => dispatch({ type: 'SET_ROLE', id: p.id, role: v as Role })}
          aria-label={`Роль: ${label}`}
          title={p.roleAuto ? 'Назначено автоматически' : undefined}
          className={p.roleAuto ? s.autoRole : undefined}
        />
      )}

      <NumberInput
        steppers
        value={p.fouls}
        min={0}
        max={4}
        onChange={(v) => dispatch({ type: 'SET_FOULS', id: p.id, value: v })}
        aria-label={`Фолы: ${label}`}
        className={p.fouls >= 4 ? s.foulsMax : p.fouls === 3 ? s.foulsWarn : undefined}
      />

      <NumberInput
        value={p.points}
        min={POINTS_MIN}
        max={POINTS_MAX}
        step={0.1}
        onChange={(v) => dispatch({ type: 'SET_POINTS', id: p.id, value: v })}
        aria-label={`Баллы: ${label}`}
      />

      <NumberInput
        value={p.dm}
        min={0}
        max={DM_MAX}
        step={0.1}
        title="Минус: технический фол −0.3, большой −0.6, удаление −0.6/−1, ППК −1.5, штраф за деление −0.3"
        onChange={(v) => dispatch({ type: 'SET_DM', id: p.id, value: v })}
        aria-label={`Дисциплинарный минус: ${label}`}
      />

      <div className={s.status}>
        {p.isRemoved && (
          <span className={s.removed} title="Удалён: 4 фола">
            удалён
          </span>
        )}
        <button
          type="button"
          className={[s.toggle, p.isKilled && s.killedOn].filter(Boolean).join(' ')}
          aria-pressed={p.isKilled}
          aria-label={`Убит: ${label}`}
          title="Убит"
          onClick={() => dispatch({ type: 'TOGGLE_KILLED', id: p.id })}
        >
          <Crosshair size={17} />
        </button>
        <button
          type="button"
          className={[s.toggle, p.isVotedOut && s.votedOn].filter(Boolean).join(' ')}
          aria-pressed={p.isVotedOut}
          aria-label={`Заголосован: ${label}`}
          title="Заголосован"
          onClick={() => dispatch({ type: 'TOGGLE_VOTED_OUT', id: p.id })}
        >
          <Check size={17} />
        </button>
      </div>

      <Button
        size="sm"
        variant={isCandidate ? 'soft' : 'default'}
        aria-pressed={isCandidate}
        icon={isCandidate ? <Check size={14} /> : <Vote size={14} />}
        disabled={votingLocked || (out && !isCandidate)}
        onClick={() => dispatch({ type: 'TOGGLE_NOMINATION', id: p.id })}
        className={s.nominate}
        title={votingLocked ? 'Голосование этого круга уже идёт или подведено' : isCandidate ? 'Убрать из голосования' : 'Выставить на голосование текущего круга'}
      >
        {isCandidate ? 'Выставлен' : 'В голосование'}
      </Button>
    </div>
  );
});
