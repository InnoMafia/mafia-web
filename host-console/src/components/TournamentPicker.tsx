import { useState } from 'react';
import { Pencil, Plus } from 'lucide-react';
import { useDb, newId } from '../db/context';
import { Select } from './ui/Select';
import { Button } from './ui/Button';
import { Modal } from './ui/Modal';
import s from '../pages/pages.module.css';

/** Выбор активного турнира, создание и переименование. */
export function TournamentPicker() {
  const { db, dbDispatch } = useDb();
  const [mode, setMode] = useState<'new' | 'rename' | null>(null);
  const [name, setName] = useState('');
  const active = db.tournaments.find((t) => t.id === db.activeTournamentId);
  const hasGames = db.games.some((g) => g.tournamentId === db.activeTournamentId);

  const submit = () => {
    if (mode === 'new') dbDispatch({ type: 'ADD_TOURNAMENT', id: newId(), name, now: Date.now() });
    if (mode === 'rename' && active) dbDispatch({ type: 'RENAME_TOURNAMENT', id: active.id, name });
    setMode(null);
  };

  return (
    <div className={s.picker}>
      <Select
        value={db.activeTournamentId}
        options={db.tournaments.map((t) => ({ value: t.id, label: t.name }))}
        onChange={(id) => dbDispatch({ type: 'SET_ACTIVE_TOURNAMENT', id })}
        aria-label="Турнир"
        className={s.pickerSelect}
      />
      <Button
        iconOnly
        icon={<Pencil size={15} />}
        aria-label="Переименовать турнир"
        title="Переименовать турнир"
        onClick={() => {
          setName(active?.name ?? '');
          setMode('rename');
        }}
      />
      <Button
        icon={<Plus size={16} />}
        onClick={() => {
          setName('');
          setMode('new');
        }}
      >
        Новый турнир
      </Button>

      <Modal
        open={mode !== null}
        title={mode === 'new' ? 'Новый турнир' : 'Переименовать турнир'}
        onClose={() => setMode(null)}
        footer={
          <>
            {mode === 'rename' && !hasGames && db.tournaments.length > 1 && (
              <Button
                variant="danger"
                onClick={() => {
                  if (active) dbDispatch({ type: 'DELETE_TOURNAMENT', id: active.id });
                  setMode(null);
                }}
              >
                Удалить пустой турнир
              </Button>
            )}
            <Button onClick={() => setMode(null)}>Отмена</Button>
            <Button variant="primary" onClick={submit} disabled={!name.trim()}>
              {mode === 'new' ? 'Создать' : 'Сохранить'}
            </Button>
          </>
        }
      >
        <input
          className={s.input}
          value={name}
          placeholder="Название турнира"
          aria-label="Название турнира"
          onChange={(e) => setName(e.target.value)}
          onKeyDown={(e) => e.key === 'Enter' && name.trim() && submit()}
        />
      </Modal>
    </div>
  );
}
