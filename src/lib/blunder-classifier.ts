import { Chess } from 'chess.js';
import type { BlunderType } from './analysis-types';

/**
 * Classify a blunder by examining the position and moves.
 *
 * @param fen - Position BEFORE the move was played
 * @param movePlayed - The SAN move the user played (e.g., "Nxe5")
 * @param bestMove - The UCI move Stockfish recommended (e.g., "e2e4")
 * @param evalSwing - How much the evaluation changed (in centipawns)
 * @param timeSpent - Seconds spent on this move (null if no clock data)
 */
export function classifyBlunder(
  fen: string,
  movePlayed: string,
  bestMove: string,
  evalSwing: number,
  timeSpent: number | null
): BlunderType {
  // If the move was made very quickly (<5 seconds), likely time pressure
  if (timeSpent !== null && timeSpent < 5) {
    return 'time_pressure';
  }

  const chess = new Chess(fen);

  try {
    // Check if bestMove is a capture or check (signs of a missed tactic)
    const bestMoveSan = uciToSan(chess, bestMove);
    if (bestMoveSan) {
      const isBestCapture = bestMoveSan.includes('x');
      const isBestCheck = bestMoveSan.includes('+') || bestMoveSan.includes('#');

      if (isBestCheck || (isBestCapture && evalSwing > 200)) {
        return 'missed_tactic';
      }
    }

    // Check if the move played is a capture (potential bad trade)
    const isCapture = movePlayed.includes('x');
    if (isCapture && evalSwing > 150) {
      return 'bad_trade';
    }

    // Check if the move NEWLY creates hanging pieces
    // Compare pieces hanging before vs after the move
    const userColor = chess.turn(); // user's color (it's their turn before the move)
    const enemyColor = userColor === 'w' ? 'b' : 'w';
    const hangingBefore = findHangingPieces(chess, userColor, enemyColor);

    const afterMove = new Chess(fen);
    const moveResult = afterMove.move(movePlayed);
    if (moveResult) {
      // Check if the piece that moved is now attacked and undefended
      const destSquare = moveResult.to;
      if (isSquareAttacked(afterMove, destSquare, enemyColor) &&
          !isSquareDefended(afterMove, destSquare, userColor)) {
        return 'hung_piece';
      }

      // Check if the move exposed any NEW hanging pieces
      const hangingAfter = findHangingPieces(afterMove, userColor, enemyColor);
      const newlyHanging = hangingAfter.filter(sq => !hangingBefore.includes(sq));
      if (newlyHanging.length > 0) {
        return 'hung_piece';
      }
    }
  } catch {
    // If chess.js can't parse the move, fall through to positional
  }

  return 'positional';
}

/**
 * Convert UCI notation (e.g., "e2e4") to SAN notation (e.g., "e4").
 * Returns null if the move is invalid.
 */
function uciToSan(chess: Chess, uci: string): string | null {
  try {
    const from = uci.slice(0, 2);
    const to = uci.slice(2, 4);
    const promotion = uci.length > 4 ? uci[4] : undefined;

    const tempChess = new Chess(chess.fen());
    const move = tempChess.move({ from, to, promotion });
    return move ? move.san : null;
  } catch {
    return null;
  }
}

/**
 * Check if a square is attacked by the given color.
 */
function isSquareAttacked(chess: Chess, square: string, byColor: string): boolean {
  try {
    return chess.isAttacked(square as any, byColor as any);
  } catch {
    return false;
  }
}

/**
 * Check if a square is defended by the given color.
 * Uses isAttacked() which works regardless of whose turn it is,
 * unlike chess.moves() which only returns the side-to-move's moves.
 */
function isSquareDefended(chess: Chess, square: string, byColor: string): boolean {
  try {
    return chess.isAttacked(square as any, byColor as any);
  } catch {
    return false;
  }
}

/**
 * Find all hanging pieces (attacked by enemy, not defended by friendly) for a given color.
 * Returns an array of square names (e.g., ['e4', 'g7']).
 */
function findHangingPieces(chess: Chess, friendlyColor: string, enemyColor: string): string[] {
  const hanging: string[] = [];
  const board = chess.board();

  for (let row = 0; row < 8; row++) {
    for (let col = 0; col < 8; col++) {
      const piece = board[row][col];
      if (piece && piece.color === friendlyColor && piece.type !== 'k') {
        const square = String.fromCharCode(97 + col) + (8 - row);
        if (isSquareAttacked(chess, square, enemyColor) &&
            !isSquareDefended(chess, square, friendlyColor)) {
          hanging.push(square);
        }
      }
    }
  }
  return hanging;
}

/**
 * Get a human-readable description of a blunder type.
 */
export function describeBlunderType(type: BlunderType): string {
  switch (type) {
    case 'hung_piece': return 'left a piece undefended';
    case 'missed_tactic': return 'missed a winning tactic';
    case 'bad_trade': return 'made an unfavorable exchange';
    case 'positional': return 'weakened the position';
    case 'time_pressure': return 'rushed under time pressure';
  }
}
