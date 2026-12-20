import type { Night, Outcome, Player } from './game-state'

export type GameAction =
  | { type: 'rename'; id: number; name: string; playerId?: string }
  | { type: 'role'; id: number; role: Player['role'] }
  | { type: 'toggleRemoval'; id: number }
  | { type: 'foul'; id: number; delta: -1 | 1 }
  | { type: 'techFoul' | 'undoTechFoul'; id: number; value: 0.3 | 0.6 }
  | {
      type: 'score'
      id: number
      field: 'bonus' | 'penalty' | 'technical'
      value: number
    }
  | { type: 'bestMove'; id: number; picks: number[] }
  | {
      type: 'speechStarted' | 'extraSpeechPenalty'
      id: number
      speechId: string
    }
  | { type: 'night'; index: number; field: keyof Night; id: number | null }
  | { type: 'addReport' | 'deleteReport'; id: number }
  | { type: 'reportNotes'; id: number; notes: string }
  | {
      type: 'reportPicks'
      id: number
      field: 'red' | 'black' | 'sheriff'
      picks: number[]
    }
  | { type: 'nominate'; id: number; confirmed?: boolean; speechId?: string }
  | { type: 'voteCount'; id: number; value: number }
  | { type: 'voteVoter'; id: number; voter: number | null }
  | { type: 'endVote' | 'cancelReview' }
  | { type: 'lift'; eliminate: boolean }
  | { type: 'review'; index: number; round: 'main' | 'runoff' }
  | { type: 'copySeating'; confirmed?: boolean }
  | { type: 'shuffleSeating'; confirmed?: boolean }
  | { type: 'notes'; notes: string }
  | { type: 'outcome'; value: Outcome }
  | { type: 'setting'; key: 'hideRoles' | 'namedVoting'; value: boolean }

export const countdownDurations = [15, 30, 40, 60] as const

export type TimerAction =
  | { type: 'speech'; id: number; duration: 30 | 60 }
  | { type: 'countdown'; duration: (typeof countdownDurations)[number] }
  | { type: 'extraSpeech'; id: number }
  | { type: 'start' | 'pause' | 'restart' | 'stop' }

export type SendAction = (action: GameAction | TimerAction) => void
