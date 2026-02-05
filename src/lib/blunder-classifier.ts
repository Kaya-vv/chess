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

    // Check if the move leaves a piece hanging
    // Play the move and see if any of our pieces are now attacked and undefended
    const afterMove = new Chess(fen);
    const moveResult = afterMove.move(movePlayed);
    if (moveResult) {
      // Check if the piece that moved is now attacked
      const destSquare = moveResult.to;
      if (isSquareAttacked(afterMove, destSquare, moveResult.color === 'w' ? 'b' : 'w')) {
        if (!isSquareDefended(afterMove, destSquare, moveResult.color)) {
          return 'hung_piece';
        }
      }

      // Check all our pieces for hanging
      const board = afterMove.board();
      for (let row = 0; row < 8; row++) {
        for (let col = 0; col < 8; col++) {
          const piece = board[row][col];
          if (piece && piece.color === moveResult.color && piece.type !== 'k') {
            const square = String.fromCharCode(97 + col) + (8 - row) as any;
            const enemyColor = piece.color === 'w' ? 'b' : 'w';
            if (isSquareAttacked(afterMove, square, enemyColor) &&
                !isSquareDefended(afterMove, square, piece.color)) {
              return 'hung_piece';
            }
          }
        }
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
 * We do this by temporarily removing the piece and seeing if the square is still attacked by friendly pieces.
 */
function isSquareDefended(chess: Chess, square: string, byColor: string): boolean {
  // A simple heuristic: check if any friendly piece can move to this square
  // Using chess.js moves to see if the defender can recapture
  try {
    // Get all moves for the side that just moved
    const tempChess = new Chess(chess.fen());
    const moves = tempChess.moves({ verbose: true });
    return moves.some(m => m.to === square && m.color === byColor);
  } catch {
    return false;
  }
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
