import { useState } from 'react';
import { Flag } from 'lucide-react';
import { useGame } from '../state/context';
import { detectWinner } from '../state/voting';
import { Button } from './ui/Button';
import { FinishGameModal } from './FinishGameModal';
import s from './GameResultBanner.module.css';

/** Появляется, когда по раскладу ролей игра закончилась (п. 1.4). */
export function GameResultBanner() {
  const { state } = useGame();
  const [open, setOpen] = useState(false);
  const winner = detectWinner(state.players);
  if (!winner) return null;

  return (
    <div className={`${s.banner} ${winner === 'red' ? s.red : s.black}`} role="status">
      <div>
        <b>{winner === 'red' ? 'Победа красных' : 'Победа чёрных'}</b>
        <span>
          {winner === 'red'
            ? ' — все чёрные игроки выведены из игры.'
            : ' — чёрных за столом столько же, сколько красных, или больше.'}
        </span>
      </div>
      <Button variant="primary" icon={<Flag size={16} />} onClick={() => setOpen(true)}>
        Завершить игру
      </Button>
      <FinishGameModal open={open} onClose={() => setOpen(false)} />
    </div>
  );
}
