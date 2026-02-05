import type { ClockData, MoveTime, GamePhase } from './analysis-types';

/**
 * Parse clock annotations from Chess.com PGN format.
 * Chess.com PGNs include {[%clk H:MM:SS]} after each move.
 *
 * Example PGN move text:
 * 1. e4 {[%clk 0:14:58]} e5 {[%clk 0:14:56]} 2. Nf3 {[%clk 0:14:45]} ...
 */
export function extractClockData(pgn: string, userIsWhite: boolean): ClockData | null {
  // Match all clock annotations in order
  const clockRegex = /\{\[%clk (\d+):(\d+):(\d+(?:\.\d+)?)\]\}/g;
  const clocks: number[] = [];
  let match;

  while ((match = clockRegex.exec(pgn)) !== null) {
    const hours = parseInt(match[1]);
    const minutes = parseInt(match[2]);
    const seconds = parseFloat(match[3]);
    clocks.push(hours * 3600 + minutes * 60 + seconds);
  }

  if (clocks.length < 4) return null; // Not enough data

  // Clocks alternate: white move 1, black move 1, white move 2, black move 2...
  const moveTimes: MoveTime[] = [];
  let prevWhiteTime: number | null = null;
  let prevBlackTime: number | null = null;

  for (let i = 0; i < clocks.length; i++) {
    const isWhiteMove = i % 2 === 0;
    const moveNumber = Math.floor(i / 2) + 1;
    const timeRemaining = clocks[i];

    let timeSpent: number;
    if (isWhiteMove) {
      timeSpent = prevWhiteTime !== null ? prevWhiteTime - timeRemaining : 0;
      prevWhiteTime = timeRemaining;
    } else {
      timeSpent = prevBlackTime !== null ? prevBlackTime - timeRemaining : 0;
      prevBlackTime = timeRemaining;
    }

    // Chess.com sometimes has increment that can make time go up
    timeSpent = Math.max(0, timeSpent);

    const isUserMove = userIsWhite ? isWhiteMove : !isWhiteMove;

    moveTimes.push({
      moveNumber,
      timeSpent,
      timeRemaining,
      isUserMove,
    });
  }

  const userMoves = moveTimes.filter(m => m.isUserMove);
  if (userMoves.length === 0) return null;

  const totalTimeSpent = userMoves.reduce((sum, m) => sum + m.timeSpent, 0);
  const avgTimePerMove = totalTimeSpent / userMoves.length;

  // First move where remaining time drops below 60 seconds
  const timeTroubleMove = userMoves.find(m => m.timeRemaining < 60);
  const timeTroubleStartMove = timeTroubleMove?.moveNumber ?? null;

  // Time spent in opening phase (first 15 user moves)
  const openingMoves = userMoves.filter(m => m.moveNumber <= 15);
  const openingTime = openingMoves.reduce((sum, m) => sum + m.timeSpent, 0);
  const openingTimePercent = totalTimeSpent > 0
    ? Math.round((openingTime / totalTimeSpent) * 100)
    : 0;

  // Fast moves (<5 seconds)
  const fastMoves = userMoves.filter(m => m.timeSpent < 5).length;

  return {
    moveTimes,
    avgTimePerMove: Math.round(avgTimePerMove * 10) / 10,
    timeTroubleStartMove,
    timeSpentOnBlunders: 0, // Will be populated by the analysis flow
    openingTimePercent,
    fastMoves,
  };
}

/**
 * Determine game phase based on move number.
 * Simple heuristic: opening (1-15), middlegame (16-40), endgame (41+)
 */
export function getMovePhase(moveNumber: number): GamePhase {
  if (moveNumber <= 15) return 'opening';
  if (moveNumber <= 40) return 'middlegame';
  return 'endgame';
}

/**
 * Generate a human-readable time management summary from clock data.
 */
export function describeTimeManagement(clockData: ClockData, moveCount: number): string {
  const parts: string[] = [];

  if (clockData.timeTroubleStartMove !== null) {
    if (clockData.timeTroubleStartMove <= 25) {
      parts.push(`Time trouble from move ${clockData.timeTroubleStartMove} (early crisis)`);
    } else {
      parts.push(`Time trouble from move ${clockData.timeTroubleStartMove}`);
    }
  }

  if (clockData.openingTimePercent > 50) {
    parts.push(`${clockData.openingTimePercent}% of time spent in the opening (too slow)`);
  } else if (clockData.openingTimePercent < 15 && moveCount > 30) {
    parts.push(`Only ${clockData.openingTimePercent}% of time on opening (speed blitz through prep)`);
  }

  if (clockData.fastMoves > moveCount / 4) {
    parts.push(`${clockData.fastMoves} moves made in under 5 seconds`);
  }

  if (parts.length === 0) {
    if (clockData.avgTimePerMove < 10) return 'Fast-paced game throughout';
    if (clockData.avgTimePerMove > 60) return 'Careful, deliberate play';
    return 'Balanced time management';
  }

  return parts.join('. ') + '.';
}
