import { GameProvider } from './state/context';
import { DbProvider, useDb } from './db/context';
import { useTimerEngine } from './hooks/useTimerEngine';
import { useHashRoute } from './hooks/useHashRoute';
import { NavBar } from './components/NavBar';
import { ConsolePage } from './pages/ConsolePage';
import { GamesPage } from './pages/GamesPage';
import { GameDetailPage } from './pages/GameDetailPage';
import { TablePage } from './pages/TablePage';
import s from './App.module.css';

function Shell() {
  // Таймер продолжает идти, даже если открыта другая страница.
  useTimerEngine();
  const path = useHashRoute();
  const { db } = useDb();
  const gameMatch = path.match(/^\/games\/([^/]+)$/);

  return (
    <div className={s.app}>
      <NavBar path={path} />
      {gameMatch ? (
        <GameDetailPage id={decodeURIComponent(gameMatch[1])} />
      ) : path.startsWith('/games') ? (
        <GamesPage />
      ) : path.startsWith('/table') ? (
        <TablePage />
      ) : (
        <ConsolePage />
      )}
      {/* Подсказки ников из общего списка игроков. */}
      <datalist id="player-names">
        {db.playerNames.map((n) => (
          <option key={n} value={n} />
        ))}
      </datalist>
    </div>
  );
}

export default function App() {
  return (
    <DbProvider>
      <GameProvider>
        <Shell />
      </GameProvider>
    </DbProvider>
  );
}
