import type { BlunderType, GamePhase, PatternContext } from './analysis-types';
import { getOpeningName } from './opening-utils';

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
  const top3Weaknesses = computeTop3Weaknesses(
    phaseAccuracies, blundersByType, blundersByPhase, timeLossRate,
    openingStats, avgTimeTroubleMove, games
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
  games: GameRecord[]
): { weakness: string; evidence: string; advice: string }[] {
  const candidates: { weakness: string; evidence: string; advice: string; score: number }[] = [];

  // Phase weaknesses
  if (phaseAccuracies.endgame > 0 && phaseAccuracies.endgame < 65) {
    candidates.push({
      weakness: 'Endgame technique',
      evidence: `Average endgame accuracy is ${Math.round(phaseAccuracies.endgame)}% (below 65% threshold). ${blundersByPhase.endgame} blunders occur in endgames.`,
      advice: 'Practice basic endgames: king+pawn, rook vs rook+pawn. Use Lichess endgame practice.',
      score: (65 - phaseAccuracies.endgame) + blundersByPhase.endgame * 5,
    });
  }
  if (phaseAccuracies.middlegame < 65) {
    candidates.push({
      weakness: 'Middlegame calculation',
      evidence: `Average middlegame accuracy is ${Math.round(phaseAccuracies.middlegame)}%. ${blundersByPhase.middlegame} blunders in middlegame positions.`,
      advice: 'Solve tactical puzzles daily focusing on combinations. Train pattern recognition.',
      score: (65 - phaseAccuracies.middlegame) + blundersByPhase.middlegame * 5,
    });
  }
  if (phaseAccuracies.opening < 65) {
    candidates.push({
      weakness: 'Opening preparation',
      evidence: `Average opening accuracy is ${Math.round(phaseAccuracies.opening)}%. ${blundersByPhase.opening} blunders in the first 15 moves.`,
      advice: 'Study your main openings deeper. Memorize the first 10 moves and understand the key plans.',
      score: (65 - phaseAccuracies.opening) + blundersByPhase.opening * 5,
    });
  }

  // Time management weakness
  if (timeLossRate > 20) {
    candidates.push({
      weakness: 'Time management',
      evidence: `${timeLossRate}% of your losses are due to time trouble.${avgTimeTroubleMove ? ` Average time trouble starts at move ${avgTimeTroubleMove}.` : ''}`,
      advice: 'Set a pace rule: spend <2 minutes per move before move 20. Play opening moves faster.',
      score: timeLossRate,
    });
  }

  // Blunder type weaknesses
  const totalBlunders = Object.values(blundersByType).reduce((a, b) => a + b, 0);
  if (totalBlunders > 0) {
    const hungPieces = blundersByType['hung_piece'] || 0;
    if (hungPieces / totalBlunders > 0.3) {
      candidates.push({
        weakness: 'Piece safety (hanging pieces)',
        evidence: `${hungPieces} of ${totalBlunders} total blunders (${Math.round(hungPieces / totalBlunders * 100)}%) are from leaving pieces undefended.`,
        advice: 'Before every move, ask: "Is anything undefended?" Check all your pieces, not just the one you moved.',
        score: hungPieces * 8,
      });
    }
    const missedTactics = blundersByType['missed_tactic'] || 0;
    if (missedTactics / totalBlunders > 0.3) {
      candidates.push({
        weakness: 'Tactical awareness',
        evidence: `${missedTactics} of ${totalBlunders} blunders (${Math.round(missedTactics / totalBlunders * 100)}%) are missed winning tactics.`,
        advice: 'Do 15+ tactical puzzles daily. Focus on checks, captures, and threats (CCT method).',
        score: missedTactics * 8,
      });
    }
  }

  // Bad opening choices
  const badOpenings = openingStats.filter(o => o.games >= 5 && o.winRate < 30);
  if (badOpenings.length > 0) {
    const worst = badOpenings.sort((a, b) => a.winRate - b.winRate)[0];
    candidates.push({
      weakness: `Poor results in ${worst.name}`,
      evidence: `Only ${worst.winRate}% win rate in ${worst.name} across ${worst.games} games.`,
      advice: `Consider switching openings or studying ${worst.name} theory more deeply.`,
      score: (30 - worst.winRate) + worst.games,
    });
  }

  return candidates
    .sort((a, b) => b.score - a.score)
    .slice(0, 3)
    .map(({ weakness, evidence, advice }) => ({ weakness, evidence, advice }));
}
