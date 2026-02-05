// Types for the deep game analysis system

export type GamePhase = 'opening' | 'middlegame' | 'endgame';

export type BlunderType = 'hung_piece' | 'missed_tactic' | 'bad_trade' | 'positional' | 'time_pressure';

export interface CriticalMoment {
  moveNumber: number;
  movePlayed: string;       // SAN notation of the user's move (e.g., "Nxe5")
  bestMove: string;         // UCI notation from Stockfish (e.g., "e2e4")
  evalBefore: number;       // centipawns / 100 (e.g., 1.5 means +150cp)
  evalAfter: number;        // centipawns / 100
  evalSwing: number;        // absolute swing in pawns
  isUserMove: boolean;
  phase: GamePhase;
  classification: BlunderType;
}

export interface MoveTime {
  moveNumber: number;
  timeSpent: number;        // seconds spent on this move
  timeRemaining: number;    // seconds remaining after this move
  isUserMove: boolean;
}

export interface ClockData {
  moveTimes: MoveTime[];
  avgTimePerMove: number;
  timeTroubleStartMove: number | null;   // first move with <60s remaining
  timeSpentOnBlunders: number;           // total seconds on blunder moves
  openingTimePercent: number;            // % of total time used in opening (first 15 moves)
  fastMoves: number;                     // moves made in <5 seconds
}

export interface PhaseAccuracy {
  opening: number;        // moves 1-15
  middlegame: number;     // moves 16-40
  endgame: number;        // moves 41+
}

export interface GameAnalysisResult {
  result: 'win' | 'loss' | 'draw';
  accuracy: number;
  phaseAccuracy: PhaseAccuracy;
  blunders: number;
  mistakes: number;
  inaccuracies: number;
  criticalMoments: CriticalMoment[];
  clockData: ClockData | null;
  opening: string;
  opponentRating: number | null;
  userColor: 'White' | 'Black';
  moveCount: number;
  blunderTypes: Record<BlunderType, number>;
  termination: string;
}

export interface PatternContext {
  openingWinRate: number;
  openingGamesPlayed: number;
  openingAvgAccuracy: number;
  recentAccuracyTrend: 'improving' | 'declining' | 'stable';
  recurringWeakness: string | null;
  timeLossRate: number;
  blunderPhase: GamePhase | null;
  similarLossCount: number;        // losses in same opening recently
  overallAvgAccuracy: number;
  weakestPhase: GamePhase;
}

export interface GeneratedReflection {
  headline: string;
  criticalMomentNarrative: string;
  patternAlert: string | null;
  strengths: string[];
  weaknesses: string[];
  advice: string[];
  timeNote: string | null;
  fullReflection: string;
}
