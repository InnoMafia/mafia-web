import { useState } from 'react';
import { FileText, Plus, Trash2 } from 'lucide-react';
import { useGame } from '../state/context';
import type { Role } from '../state/types';
import { ROLE_COLORS, ROLE_LABELS, SELECTABLE_ROLES } from '../state/roles';
import { GlassCard, cardLabelClass } from './ui/GlassCard';
import { Button } from './ui/Button';
import { Select, type SelectOption } from './ui/Select';
import s from './ProtocolPanel.module.css';

const ROLE_OPTIONS: SelectOption[] = SELECTABLE_ROLES.map((r) => ({ value: r, label: ROLE_LABELS[r] }));

/** Протокол: кто записывает, записи «Игрок N — Роль» по кругам, поле «Мнение». */
export function ProtocolPanel() {
  const { state, dispatch } = useGame();
  const { players, protocolRecorderId, currentRound } = state;
  const entries = state.protocol.filter((e) => e.round === currentRound);

  const [recordedId, setRecordedId] = useState('');
  const [role, setRole] = useState<Role>('mafia');

  const playerOptions = (placeholder: string): SelectOption[] => [
    { value: '', label: placeholder },
    ...players.map((p) => ({ value: String(p.id), label: `Игрок ${p.id}${p.nick ? ` · ${p.nick}` : ''}` })),
  ];

  const canAdd = protocolRecorderId != null && recordedId !== '';
  const add = () => {
    if (!canAdd) return;
    dispatch({ type: 'ADD_PROTOCOL_ENTRY', recordedId: Number(recordedId), role });
    setRecordedId('');
  };

  return (
    <GlassCard
      className={s.card}
      delay={260}
      title={
        <span className={s.title}>
          <FileText size={18} aria-hidden="true" /> Протокол · Круг {currentRound}
        </span>
      }
      actions={<span className={s.count}>записей в круге: {entries.length}</span>}
    >
      <div className={s.grid}>
        <div className={s.left}>
          <div className={s.form}>
            <label className={s.formItem}>
              <span className={cardLabelClass}>Записывает</span>
              <Select
                value={protocolRecorderId == null ? '' : String(protocolRecorderId)}
                options={playerOptions('— выберите игрока —')}
                onChange={(v) => dispatch({ type: 'SET_PROTOCOL_RECORDER', id: v === '' ? null : Number(v) })}
                aria-label="Игрок, который записывает протокол"
              />
            </label>
            <label className={s.formItem}>
              <span className={cardLabelClass}>Игрок</span>
              <Select
                value={recordedId}
                options={playerOptions('— кого —')}
                onChange={setRecordedId}
                aria-label="Игрок в записи протокола"
              />
            </label>
            <label className={s.formItem}>
              <span className={cardLabelClass}>Роль</span>
              <Select
                value={role}
                options={ROLE_OPTIONS}
                dotColor={ROLE_COLORS[role]}
                onChange={(v) => setRole(v as Role)}
                aria-label="Роль в записи протокола"
              />
            </label>
            <Button
              variant="primary"
              icon={<Plus size={16} />}
              disabled={!canAdd}
              onClick={add}
              title={protocolRecorderId == null ? 'Сначала выберите, кто записывает' : undefined}
            >
              Добавить
            </Button>
          </div>

          {entries.length === 0 ? (
            <p className={s.empty}>Записей в этом круге нет.</p>
          ) : (
            <ul className={s.list}>
              {entries.map((e) => {
                const target = players.find((p) => p.id === e.recordedId);
                return (
                  <li key={e.id} className={s.entry}>
                    <div className={s.entryText}>
                      <b>Игрок {e.recordedId}</b>
                      {target?.nick && <span className={s.nick}> · {target.nick}</span>}
                      <span className={s.dash}>—</span>
                    </div>
                    <Select
                      value={e.role}
                      options={ROLE_OPTIONS}
                      dotColor={ROLE_COLORS[e.role]}
                      onChange={(v) => dispatch({ type: 'UPDATE_PROTOCOL_ENTRY', entryId: e.id, role: v as Role })}
                      aria-label={`Роль игрока ${e.recordedId} в протоколе`}
                      className={s.entryRole}
                    />
                    <span className={s.by} title="Кто записал">
                      от №{e.recorderId}
                    </span>
                    <button
                      type="button"
                      className={s.del}
                      aria-label={`Удалить запись об игроке ${e.recordedId}`}
                      onClick={() => dispatch({ type: 'REMOVE_PROTOCOL_ENTRY', entryId: e.id })}
                    >
                      <Trash2 size={14} />
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
        </div>

        <label className={s.opinion}>
          <span className={cardLabelClass}>Мнение</span>
          <textarea
            className={s.textarea}
            rows={5}
            placeholder="Мнение: почему так считаю…"
            value={state.opinion}
            onChange={(e) => dispatch({ type: 'SET_OPINION', text: e.target.value })}
          />
        </label>
      </div>
    </GlassCard>
  );
}
