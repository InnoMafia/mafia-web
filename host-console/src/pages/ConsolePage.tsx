import { Header } from '../components/Header';
import { GameResultBanner } from '../components/GameResultBanner';
import { Timer } from '../components/Timer';
import { PlayerTable } from '../components/PlayerTable';
import { VotingPanel } from '../components/VotingPanel';
import { NightPanel } from '../components/NightPanel';
import { ProtocolPanel } from '../components/ProtocolPanel';
import s from '../App.module.css';

/** Пульт ведущего: текущая игра. */
export function ConsolePage() {
  return (
    <>
      <Header />
      <GameResultBanner />
      <main className={s.layout}>
        <aside className={s.left} aria-label="Таймер">
          <Timer />
        </aside>
        <div className={s.center}>
          <PlayerTable />
        </div>
        <aside className={s.right} aria-label="Голосование и ночь">
          <VotingPanel />
          <NightPanel />
        </aside>
      </main>
      <ProtocolPanel />
    </>
  );
}
