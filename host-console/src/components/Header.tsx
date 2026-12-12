import { useState } from 'react';
import { ChevronLeft, ChevronRight, Eye, EyeOff, Flag, RotateCcw, SkipForward } from 'lucide-react';
import { useGame } from '../state/context';
import { Button } from './ui/Button';
import { Modal } from './ui/Modal';
import { FinishGameModal } from './FinishGameModal';
import s from './Header.module.css';

export function Header() {
  const { state, dispatch } = useGame();
  const [confirmReset, setConfirmReset] = useState(false);
  const [finishOpen, setFinishOpen] = useState(false);
  const current = state.players[state.currentPlayerIndex];

  return (
    <header className={s.header}>
      <div className={s.left}>
        <Button variant="soft" icon={<Flag size={16} />} onClick={() => setFinishOpen(true)}>
          Завершить игру
        </Button>
      </div>

      <nav className={s.round} aria-label="Круг">
        <Button
          size="sm"
          iconOnly
          icon={<ChevronLeft size={18} />}
          aria-label="Предыдущий круг"
          disabled={state.currentRound <= 1}
          onClick={() => dispatch({ type: 'SET_ROUND', round: state.currentRound - 1 })}
        />
        <span className={`shimmer ${s.roundTitle}`} aria-live="polite">
          Круг {state.currentRound}
        </span>
        <Button
          size="sm"
          iconOnly
          icon={<ChevronRight size={18} />}
          aria-label="Следующий круг"
          onClick={() => dispatch({ type: 'SET_ROUND', round: state.currentRound + 1 })}
        />
      </nav>

      <div className={s.right}>
        <div className={s.turn} aria-live="polite">
          <span className={s.turnDot} aria-hidden="true" />
          <span className={s.turnLabel}>Ход:</span>
          <b>Игрок {current.id}</b>
        </div>
        <Button icon={<SkipForward size={16} />} onClick={() => dispatch({ type: 'NEXT_PLAYER' })}>
          Следующий игрок
        </Button>
        <Button
          active={state.rolesHidden}
          aria-pressed={state.rolesHidden}
          icon={state.rolesHidden ? <Eye size={17} /> : <EyeOff size={17} />}
          onClick={() => dispatch({ type: 'TOGGLE_ROLES_HIDDEN' })}
        >
          {state.rolesHidden ? 'Показать роли' : 'Скрыть роли'}
        </Button>
        <Button
          variant="ghost"
          iconOnly
          icon={<RotateCcw size={17} />}
          aria-label="Сбросить игру без сохранения"
          title="Сбросить игру без сохранения"
          onClick={() => setConfirmReset(true)}
        />
      </div>

      <FinishGameModal open={finishOpen} onClose={() => setFinishOpen(false)} />

      <Modal
        open={confirmReset}
        title="Сбросить текущую игру?"
        onClose={() => setConfirmReset(false)}
        footer={
          <>
            <Button onClick={() => setConfirmReset(false)}>Отмена</Button>
            <Button
              variant="danger"
              onClick={() => {
                dispatch({ type: 'RESET_GAME' });
                setConfirmReset(false);
              }}
            >
              Сбросить всё
            </Button>
          </>
        }
      >
        Ники, роли, фолы, баллы, голосования, ночи и протокол текущей игры будут удалены без сохранения. Сохранённые игры и таблица не пострадают.
      </Modal>
    </header>
  );
}
