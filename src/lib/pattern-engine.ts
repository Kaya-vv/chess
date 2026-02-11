import type { BlunderType, GamePhase, PatternContext } from './analysis-types';
import { getOpeningName } from './opening-utils';
import { getBracket, type RatingBracket } from './rating-brackets';

interface GameRecord {
  id: string;
  result: string;
  opening: string | null;
  accuracy: number | null;
  blunders: number | null;
  mistakes: number | null;
  inaccuracies: number | null;
  lossReason: string | null;
  analyzed: boolean;
  opponentRating: number | null;
  openingAccuracy: number | null;
  middlegameAccuracy: number | null;
  endgameAccuracy: number | null;
  criticalMoments: string | null;
  clockData: string | null;
  blunderTypes: string | null;
  date: string;
  timeManagement: string | null;
}

export interface OpeningStat {
  name: string;
  games: number;
  wins: number;
  losses: number;
  draws: number;
  winRate: number;
  avgAccuracy: number | null;
  avgOpeningAccuracy: number | null;
  avgMiddlegameAccuracy: number | null;
  avgEndgameAccuracy: number | null;
}

export interface PlayerPatterns {
  openingStats: OpeningStat[];
  weakestPhase: GamePhase;
  phaseAccuracies: { opening: number; middlegame: number; endgame: number };
  blundersByPhase: { opening: number; middlegame: number; endgame: number };
  blundersByType: Record<string, number>;
  timeLossRate: number;
  avgTimeTroubleMove: number | null;
  performanceByRatingDiff: {
    vsHigher: { winRate: number; games: number };
    vsEqual: { winRate: number; games: number };
    vsLower: { winRate: number; games: number };
  };
  accuracyTrend: 'improving' | 'declining' | 'stable';
  overallAvgAccuracy: number;
  top3Weaknesses: { weakness: string; evidence: string; advice: string }[];
  totalAnalyzedGames: number;
  totalGames: number;
  ratingBracketLabel: string;
  userRating: number;
}

/**
 * Compute comprehensive player patterns from all historical games.
 */
export function computePatterns(games: GameRecord[], userRating?: number): PlayerPatterns {
  const analyzedGames = games.filter(g => g.analyzed && g.accuracy !== null);

  // --- Opening Stats ---
  const openingMap = new Map<string, { games: GameRecord[]; wins: number; losses: number; draws: number }>();
  for (const g of games) {
    if (!g.opening) continue;
    const name = getOpeningName(g.opening);
    if (!openingMap.has(name)) {
      openingMap.set(name, { games: [], wins: 0, losses: 0, draws: 0 });
    }
    const stat = openingMap.get(name)!;
    stat.games.push(g);
    if (g.result === 'win') stat.wins++;
    else if (g.result === 'loss') stat.losses++;
    else stat.draws++;
  }

  const openingStats: OpeningStat[] = Array.from(openingMap.entries())
    .map(([name, data]) => {
      const analyzed = data.games.filter(g => g.accuracy !== null);
      const withPhase = data.games.filter(g => g.openingAccuracy !== null);
      return {
        name,
        games: data.games.length,
        wins: data.wins,
        losses: data.losses,
        draws: data.draws,
        winRate: Math.round((data.wins / data.games.length) * 100),
        avgAccuracy: analyzed.length > 0
          ? Math.round(analyzed.reduce((s, g) => s + (g.accuracy || 0), 0) / analyzed.length)
          : null,
        avgOpeningAccuracy: withPhase.length > 0
          ? Math.round(withPhase.reduce((s, g) => s + (g.openingAccuracy || 0), 0) / withPhase.length)
          : null,
        avgMiddlegameAccuracy: withPhase.length > 0
          ? Math.round(withPhase.reduce((s, g) => s + (g.middlegameAccuracy || 0), 0) / withPhase.length)
          : null,
        avgEndgameAccuracy: withPhase.length > 0
          ? Math.round(withPhase.reduce((s, g) => s + (g.endgameAccuracy || 0), 0) / withPhase.length)
          : null,
      };
    })
    .sort((a, b) => b.games - a.games);

  // --- Phase Accuracies ---
  const gamesWithPhase = analyzedGames.filter(g => g.openingAccuracy !== null);
  const phaseAccuracies = {
    opening: avg(gamesWithPhase.map(g => g.openingAccuracy!)),
    middlegame: avg(gamesWithPhase.map(g => g.middlegameAccuracy!)),
    endgame: avg(gamesWithPhase.filter(g => g.endgameAccuracy !== null).map(g => g.endgameAccuracy!)),
  };

  const weakestPhase: GamePhase =
    phaseAccuracies.opening <= phaseAccuracies.middlegame && phaseAccuracies.opening <= phaseAccuracies.endgame
      ? 'opening'
      : phaseAccuracies.middlegame <= phaseAccuracies.endgame
        ? 'middlegame'
        : 'endgame';

  // --- Blunders by Phase and Type ---
  const blundersByPhase = { opening: 0, middlegame: 0, endgame: 0 };
  const blundersByType: Record<string, number> = {};

  for (const g of analyzedGames) {
    // Parse criticalMoments JSON
    if (g.criticalMoments) {
      try {
        const moments = JSON.parse(g.criticalMoments);
        for (const m of moments) {
          if (m.isUserMove && m.evalSwing > 1.5) {
            blundersByPhase[m.phase as GamePhase] = (blundersByPhase[m.phase as GamePhase] || 0) + 1;
          }
        }
      } catch { /* ignore parse errors */ }
    }

    // Parse blunderTypes JSON
    if (g.blunderTypes) {
      try {
        const types = JSON.parse(g.blunderTypes);
        for (const [type, count] of Object.entries(types)) {
          blundersByType[type] = (blundersByType[type] || 0) + (count as number);
        }
      } catch { /* ignore parse errors */ }
    }
  }

  // --- Time Loss Rate ---
  const totalLosses = games.filter(g => g.result === 'loss').length;
  const timeLosses = games.filter(g => g.result === 'loss' && g.lossReason === 'time').length;
  const timeLossRate = totalLosses > 0 ? Math.round((timeLosses / totalLosses) * 100) : 0;

  // --- Avg Time Trouble Move ---
  const timeTroubleMoves: number[] = [];
  for (const g of analyzedGames) {
    if (g.clockData) {
      try {
        const clock = JSON.parse(g.clockData);
        if (clock.timeTroubleStartMove) {
          timeTroubleMoves.push(clock.timeTroubleStartMove);
        }
      } catch { /* ignore */ }
    }
  }
  const avgTimeTroubleMove = timeTroubleMoves.length > 0
    ? Math.round(avg(timeTroubleMoves))
    : null;

  // --- Performance by Rating Diff ---
  const rating = userRating || 1200;
  const vsHigher = games.filter(g => g.opponentRating && g.opponentRating > rating + 50);
  const vsEqual = games.filter(g => g.opponentRating && Math.abs(g.opponentRating - rating) <= 50);
  const vsLower = games.filter(g => g.opponentRating && g.opponentRating < rating - 50);

  const performanceByRatingDiff = {
    vsHigher: {
      winRate: vsHigher.length > 0 ? Math.round((vsHigher.filter(g => g.result === 'win').length / vsHigher.length) * 100) : 0,
      games: vsHigher.length,
    },
    vsEqual: {
      winRate: vsEqual.length > 0 ? Math.round((vsEqual.filter(g => g.result === 'win').length / vsEqual.length) * 100) : 0,
      games: vsEqual.length,
    },
    vsLower: {
      winRate: vsLower.length > 0 ? Math.round((vsLower.filter(g => g.result === 'win').length / vsLower.length) * 100) : 0,
      games: vsLower.length,
    },
  };

  // --- Accuracy Trend ---
  const sortedByDate = [...analyzedGames].sort((a, b) =>
    new Date(a.date).getTime() - new Date(b.date).getTime()
  );
  let accuracyTrend: 'improving' | 'declining' | 'stable' = 'stable';
  if (sortedByDate.length >= 10) {
    const recent5 = sortedByDate.slice(-5);
    const prev5 = sortedByDate.slice(-10, -5);
    const recentAvg = avg(recent5.map(g => g.accuracy!));
    const prevAvg = avg(prev5.map(g => g.accuracy!));
    if (recentAvg > prevAvg + 3) accuracyTrend = 'improving';
    else if (recentAvg < prevAvg - 3) accuracyTrend = 'declining';
  }

  const overallAvgAccuracy = analyzedGames.length > 0
    ? Math.round(avg(analyzedGames.map(g => g.accuracy!)))
    : 0;

  // --- Top 3 Weaknesses ---
  const bracket = getBracket(userRating ?? 1200);
  const top3Weaknesses = computeTop3Weaknesses(
    phaseAccuracies, blundersByType, blundersByPhase, timeLossRate,
    openingStats, avgTimeTroubleMove, games, bracket
  );

  return {
    openingStats,
    weakestPhase,
    phaseAccuracies,
    blundersByPhase,
    blundersByType,
    timeLossRate,
    avgTimeTroubleMove,
    performanceByRatingDiff,
    accuracyTrend,
    overallAvgAccuracy,
    top3Weaknesses,
    totalAnalyzedGames: analyzedGames.length,
    totalGames: games.length,
    ratingBracketLabel: bracket.label,
    userRating: userRating ?? 1200,
  };
}

/**
 * Get pattern context for a specific opening, used to feed into reflection generation.
 */
export function getPatternContextForOpening(
  patterns: PlayerPatterns,
  opening: string,
  result: string
): PatternContext {
  const openingName = getOpeningName(opening);
  const stat = patterns.openingStats.find(s => s.name === openingName);

  return {
    openingWinRate: stat?.winRate ?? 50,
    openingGamesPlayed: stat?.games ?? 0,
    openingAvgAccuracy: stat?.avgAccuracy ?? 0,
    recentAccuracyTrend: patterns.accuracyTrend,
    recurringWeakness: patterns.top3Weaknesses[0]?.weakness ?? null,
    timeLossRate: patterns.timeLossRate,
    blunderPhase: patterns.weakestPhase,
    similarLossCount: result === 'loss' ? (stat?.losses ?? 0) - 1 : 0, // -1 because current game is included
    overallAvgAccuracy: patterns.overallAvgAccuracy,
    weakestPhase: patterns.weakestPhase,
  };
}

// --- Internal helpers ---

function avg(nums: number[]): number {
  if (nums.length === 0) return 0;
  return nums.reduce((a, b) => a + b, 0) / nums.length;
}

function computeTop3Weaknesses(
  phaseAccuracies: { opening: number; middlegame: number; endgame: number },
  blundersByType: Record<string, number>,
  blundersByPhase: { opening: number; middlegame: number; endgame: number },
  timeLossRate: number,
  openingStats: OpeningStat[],
  avgTimeTroubleMove: number | null,
  games: GameRecord[],
  bracket: RatingBracket
): { weakness: string; evidence: string; advice: string }[] {
  const candidates: { weakness: string; evidence: string; advice: string; score: number }[] = [];
  const threshold = bracket.weakPhaseThreshold;
  const blunderThreshold = bracket.blunderTypeThreshold / 100;

  // Phase weaknesses
  if (phaseAccuracies.endgame > 0 && phaseAccuracies.endgame < threshold) {
    candidates.push({
      weakness: 'Endgame technique',
      evidence: `Average endgame accuracy is ${Math.round(phaseAccuracies.endgame)}% (below ${threshold}% for ${bracket.label} level). ${blundersByPhase.endgame} blunders occur in endgames.`,
      advice: getEndgameAdvice(bracket.label),
      score: (threshold - phaseAccuracies.endgame) + blundersByPhase.endgame * 5,
    });
  }
  if (phaseAccuracies.middlegame < threshold) {
    candidates.push({
      weakness: 'Middlegame calculation',
      evidence: `Average middlegame accuracy is ${Math.round(phaseAccuracies.middlegame)}% (below ${threshold}% for ${bracket.label} level). ${blundersByPhase.middlegame} blunders in middlegame positions.`,
      advice: getMiddlegameAdvice(bracket.label),
      score: (threshold - phaseAccuracies.middlegame) + blundersByPhase.middlegame * 5,
    });
  }
  if (phaseAccuracies.opening < threshold) {
    candidates.push({
      weakness: 'Opening preparation',
      evidence: `Average opening accuracy is ${Math.round(phaseAccuracies.opening)}% (below ${threshold}% for ${bracket.label} level). ${blundersByPhase.opening} blunders in the first 15 moves.`,
      advice: getOpeningAdvice(bracket.label),
      score: (threshold - phaseAccuracies.opening) + blundersByPhase.opening * 5,
    });
  }

  // Time management weakness
  if (timeLossRate > bracket.normalTimeLossRate) {
    candidates.push({
      weakness: 'Time management',
      evidence: `${timeLossRate}% of your losses are due to time trouble (above ${bracket.normalTimeLossRate}% threshold for ${bracket.label} level).${avgTimeTroubleMove ? ` Average time trouble starts at move ${avgTimeTroubleMove}.` : ''}`,
      advice: getTimeAdvice(bracket.label),
      score: timeLossRate,
    });
  }

  // Blunder type weaknesses
  const totalBlunders = Object.values(blundersByType).reduce((a, b) => a + b, 0);
  if (totalBlunders > 0) {
    const hungPieces = blundersByType['hung_piece'] || 0;
    if (hungPieces / totalBlunders > blunderThreshold) {
      candidates.push({
        weakness: 'Piece safety (hanging pieces)',
        evidence: `${hungPieces} of ${totalBlunders} total blunders (${Math.round(hungPieces / totalBlunders * 100)}%) are from leaving pieces undefended.`,
        advice: getHungPieceAdvice(bracket.label),
        score: hungPieces * 8,
      });
    }
    const missedTactics = blundersByType['missed_tactic'] || 0;
    if (missedTactics / totalBlunders > blunderThreshold) {
      candidates.push({
        weakness: 'Tactical awareness',
        evidence: `${missedTactics} of ${totalBlunders} blunders (${Math.round(missedTactics / totalBlunders * 100)}%) are missed winning tactics.`,
        advice: getTacticsAdvice(bracket.label),
        score: missedTactics * 8,
      });
    }
  }

  // Bad opening choices
  const badOpenings = openingStats.filter(
    o => o.games >= bracket.minOpeningGames && o.winRate < bracket.badOpeningWinRate
  );
  if (badOpenings.length > 0) {
    const worst = badOpenings.sort((a, b) => a.winRate - b.winRate)[0];
    candidates.push({
      weakness: `Poor results in ${worst.name}`,
      evidence: `Only ${worst.winRate}% win rate in ${worst.name} across ${worst.games} games (below ${bracket.badOpeningWinRate}% threshold).`,
      advice: `Consider switching openings or studying ${worst.name} theory more deeply.`,
      score: (bracket.badOpeningWinRate - worst.winRate) + worst.games,
    });
  }

  return candidates
    .sort((a, b) => b.score - a.score)
    .slice(0, 3)
    .map(({ weakness, evidence, advice }) => ({ weakness, evidence, advice }));
}

// --- Rating-aware advice helpers ---

function getEndgameAdvice(level: string): string {
  switch (level) {
    case 'Beginner': return 'Learn basic checkmate patterns: king+queen, king+rook. Practice these until they are automatic.';
    case 'Intermediate': return 'Practice basic endgames: king+pawn, rook vs rook+pawn. Use Lichess endgame practice daily.';
    case 'Club': return 'Study complex endgames: rook endings, opposite-colored bishops, and pawn structures. Focus on technique over calculation.';
    case 'Advanced': return 'Refine endgame precision: study theoretical positions, practice converting small advantages, and review GM endgame technique.';
    default: return 'Practice endgames regularly to build technique.';
  }
}

function getMiddlegameAdvice(level: string): string {
  switch (level) {
    case 'Beginner': return 'Focus on not losing pieces. Before each move, check if your pieces are safe and look for simple one-move threats.';
    case 'Intermediate': return 'Solve tactical puzzles daily focusing on 2-move combinations. Train pattern recognition with forks, pins, and skewers.';
    case 'Club': return 'Work on deeper calculation (3-4 move sequences) and strategic planning. Study typical middlegame structures from your openings.';
    case 'Advanced': return 'Analyze complex positions for prophylactic thinking and long-term planning. Study master games in your typical pawn structures.';
    default: return 'Improve your middlegame through daily puzzle practice.';
  }
}

function getOpeningAdvice(level: string): string {
  switch (level) {
    case 'Beginner': return 'Focus on opening principles: develop pieces, control the center, castle early. Don\'t memorize moves yet.';
    case 'Intermediate': return 'Learn the first 8-10 moves of your main openings and understand the key plans behind them.';
    case 'Club': return 'Study your repertoire deeper: know critical variations, typical plans, and common opponent mistakes to exploit.';
    case 'Advanced': return 'Expand your preparation: study sidelines, transpositions, and early middlegame plans. Analyze your opponents\' preferences.';
    default: return 'Study your main openings deeper.';
  }
}

function getTimeAdvice(level: string): string {
  switch (level) {
    case 'Beginner': return 'Don\'t overthink. Make reasonable moves and keep moving. It\'s better to make a decent move quickly than a perfect move too slowly.';
    case 'Intermediate': return 'Set a pace rule: spend <90 seconds per move before move 20. Play your prepared opening moves quickly.';
    case 'Club': return 'Budget your clock: allocate time for critical moments. Spend less time on forced moves and save it for complex positions.';
    case 'Advanced': return 'Identify critical moments early and invest time there. Develop intuition in typical positions to save clock time.';
    default: return 'Work on managing your clock better during games.';
  }
}

function getHungPieceAdvice(level: string): string {
  switch (level) {
    case 'Beginner': return 'At your rating, eliminating hanging pieces is the single biggest improvement area. Before every move, check: is anything undefended?';
    case 'Intermediate': return 'Before committing to a move, scan all your pieces. Ask: "After I move, is anything left hanging?" This one habit will save you many games.';
    case 'Club': return 'Piece safety should be automatic at your level. Use the CCT method (Checks, Captures, Threats) before committing to a move.';
    case 'Advanced': return 'Review your hung-piece blunders for patterns: are they happening under time pressure or in specific position types? Address the root cause.';
    default: return 'Check that all your pieces are defended before making a move.';
  }
}

function getTacticsAdvice(level: string): string {
  switch (level) {
    case 'Beginner': return 'Start with simple 1-move tactics: forks, pins, and skewers. Solve 10+ easy puzzles daily until these patterns become automatic.';
    case 'Intermediate': return 'Do 15+ tactical puzzles daily. Focus on recognizing patterns: double attacks, discovered attacks, and back-rank threats.';
    case 'Club': return 'Work on harder tactical puzzles (rated near your level). Focus on calculation depth and spotting defensive resources for your opponent.';
    case 'Advanced': return 'Train on complex multi-move combinations and study missed tactical opportunities from your own games. Focus on candidate move generation.';
    default: return 'Do tactical puzzles daily to improve pattern recognition.';
  }
}
