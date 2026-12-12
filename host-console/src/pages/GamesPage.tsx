import { useMemo, useRef, useState, type ChangeEvent } from 'react';
import { Download, Search, Upload } from 'lucide-react';
import { useDb } from '../db/context';
import { hydrateDb } from '../db/dbReducer';
import { computeTable, filterGames } from '../db/stats';
import type { DbState, GameRecord } from '../db/types';
import { GlassCard } from '../components/ui/GlassCard';
import { Button } from '../components/ui/Button';
import { Modal } from '../components/ui/Modal';
import { GameCard } from '../components/GameCard';
import { TournamentPicker } from '../components/TournamentPicker';
import s from './pages.module.css';

/** Все игры турнира карточками, с поиском игрока и группировкой по турам. */
export function GamesPage() {
  const { db, dbDispatch } = useDb();
  const [query, setQuery] = useState('');
  const [flat, setFlat] = useState(false);
  const [pendingImport, setPendingImport] = useState<DbState | null>(null);
  const [importError, setImportError] = useState('');
  const fileRef = useRef<HTMLInputElement>(null);

  const tournamentGames = useMemo(() => filterGames(db.games, db.activeTournamentId), [db.games, db.activeTournamentId]);
  // Ci зависит от всей дистанции турнира, поэтому считаем по всем его играм.
  const { ciByGame } = useMemo(() => computeTable(tournamentGames), [tournamentGames]);

  const visible = useMemo(() => {
    const q = query.trim().toLowerCase();
    return tournamentGames
      .filter((g) => !q || g.players.some((p) => p.nick.toLowerCase().includes(q)))
      .sort((a, b) => b.date - a.date);
  }, [tournamentGames, query]);

  const groups = useMemo(() => {
    if (flat) return [{ tour: null as number | null, games: visible }];
    const map = new Map<number, GameRecord[]>();
    visible.forEach((g) => map.set(g.tour, [...(map.get(g.tour) ?? []), g]));
    return [...map.entries()].sort((a, b) => b[0] - a[0]).map(([tour, games]) => ({ tour, games }));
  }, [visible, flat]);

  const exportDb = () => {
    const blob = new Blob([JSON.stringify(db, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `mafia-games-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const onFile = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    try {
      const parsed = hydrateDb(JSON.parse(await file.text()));
      if (!parsed) throw new Error('bad');
      setImportError('');
      setPendingImport(parsed);
    } catch {
      setImportError('Не удалось прочитать файл: это не экспорт игр пульта.');
    }
  };

  return (
    <div className={s.page}>
      <GlassCard className={s.toolbar}>
        <TournamentPicker />
        <label className={s.search}>
          <Search size={16} aria-hidden="true" />
          <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Поиск игрока" aria-label="Поиск игрока" list="player-names" />
        </label>
        <label className={s.check}>
          <input type="checkbox" checked={flat} onChange={(e) => setFlat(e.target.checked)} />
          Без группировки по турам
        </label>
        <div className={s.toolbarEnd}>
          <Button icon={<Download size={16} />} onClick={exportDb} title="Сохранить все игры и турниры в файл">
            Экспорт
          </Button>
          <Button icon={<Upload size={16} />} onClick={() => fileRef.current?.click()} title="Загрузить игры из файла">
            Импорт
          </Button>
          <input ref={fileRef} type="file" accept="application/json,.json" hidden onChange={onFile} />
        </div>
      </GlassCard>
      {importError && <p className={s.error}>{importError}</p>}

      {visible.length === 0 ? (
        <GlassCard>
          <p className={s.empty}>
            {tournamentGames.length === 0
              ? 'В этом турнире пока нет игр. Проведите игру в пульте и нажмите «Завершить игру».'
              : 'Игр с таким игроком не найдено.'}
          </p>
        </GlassCard>
      ) : (
        groups.map((group) => (
          <section key={group.tour ?? 'all'} className={s.group}>
            {group.tour !== null && <h2 className={s.groupTitle}>Тур {group.tour}</h2>}
            <div className={s.grid}>
              {group.games.map((g) => (
                <GameCard key={g.id} game={g} ciByGame={ciByGame} highlight={query} />
              ))}
            </div>
          </section>
        ))
      )}

      <Modal
        open={pendingImport !== null}
        title="Загрузить игры из файла?"
        onClose={() => setPendingImport(null)}
        footer={
          <>
            <Button onClick={() => setPendingImport(null)}>Отмена</Button>
            <Button
              variant="danger"
              onClick={() => {
                if (pendingImport) dbDispatch({ type: 'IMPORT', state: pendingImport });
                setPendingImport(null);
              }}
            >
              Заменить
            </Button>
          </>
        }
      >
        В файле {pendingImport?.games.length ?? 0} игр и {pendingImport?.tournaments.length ?? 0} турниров. Текущие игры в
        этом браузере будут заменены — если нужно, сначала сделайте экспорт.
      </Modal>
    </div>
  );
}
