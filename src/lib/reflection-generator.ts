import type {
  GameAnalysisResult,
  PatternContext,
  GeneratedReflection,
  CriticalMoment,
  ClockData,
  GamePhase,
  BlunderType,
} from './analysis-types';
import { describeBlunderType } from './blunder-classifier';

/**
 * Generate a deeply personalized reflection from game analysis data and cross-game patterns.
 * Uses 15+ variables to produce unique output for every game.
 */
export function generateReflection(
  analysis: GameAnalysisResult,
  patterns?: PatternContext | null
): GeneratedReflection {
  const headline = buildHeadline(analysis);
  const criticalMomentNarrative = buildCriticalMomentNarrative(analysis.criticalMoments, analysis.userColor);
  const patternAlert = buildPatternAlert(analysis, patterns);
  const strengths = identifyStrengths(analysis, patterns);
  const weaknesses = identifyWeaknesses(analysis, patterns);
  const advice = buildAdvice(analysis, weaknesses, patterns);
  const timeNote = buildTimeNote(analysis.clockData, analysis.moveCount);
  const fullReflection = buildFullReflection(
    headline, criticalMomentNarrative, patternAlert,
    strengths, weaknesses, advice, timeNote, analysis
  );

  return {
    headline,
    criticalMomentNarrative,
    patternAlert,
    strengths,
    weaknesses,
    advice,
    timeNote,
    fullReflection,
  };
}

function buildHeadline(analysis: GameAnalysisResult): string {
  const { result, accuracy, phaseAccuracy, blunders, opening, opponentRating, clockData, termination } = analysis;
  const openingShort = shortenOpening(opening);

  // Result-based headline modifiers
  if (result === 'loss') {
    // Check if it's a high-accuracy loss (opponent was just better)
    if (accuracy > 80) {
      return `Quality Loss in the ${openingShort} — You Played Well`;
    }
    // Check for endgame collapse (only if game reached endgame)
    if (analysis.moveCount > 40 && phaseAccuracy.endgame < phaseAccuracy.opening - 20 && phaseAccuracy.endgame < 60) {
      return `Endgame Collapse After Strong Opening (${openingShort})`;
    }
    // Check for opening disaster
    if (phaseAccuracy.opening < 50 && analysis.moveCount < 25) {
      return `Opening Disaster in the ${openingShort}`;
    }
    // Time trouble loss
    if (clockData?.timeTroubleStartMove && clockData.timeTroubleStartMove <= 30) {
      return `Clock Kills: Lost on Time in the ${openingShort}`;
    }
    if (termination.toLowerCase().includes('time')) {
      return `Time Trouble Decides the ${openingShort}`;
    }
    // Blunder fest
    if (blunders >= 3) {
      return `Tactical Breakdown: ${blunders} Blunders in the ${openingShort}`;
    }
    // Generic loss with specificity
    return `Lost the ${openingShort} — ${accuracy}% Accuracy`;
  }

  if (result === 'win') {
    if (accuracy > 90) {
      return `Dominant ${openingShort}: ${accuracy}% Accuracy`;
    }
    if (blunders === 0 && analysis.mistakes === 0) {
      return `Clean Win in the ${openingShort} — No Errors`;
    }
    if (opponentRating && opponentRating > 1300) {
      return `Solid Win vs ${opponentRating} in the ${openingShort}`;
    }
    if (termination.toLowerCase().includes('checkmate')) {
      return `Checkmate Finish in the ${openingShort}`;
    }
    if (analysis.moveCount > 60) {
      return `Endgame Grind: Won a ${analysis.moveCount}-Move ${openingShort}`;
    }
    return `Win in the ${openingShort} — ${accuracy}% Accuracy`;
  }

  // Draw
  if (accuracy > 85) {
    return `Well-Fought Draw in the ${openingShort} (${accuracy}%)`;
  }
  return `Draw in the ${openingShort} — ${accuracy}% Accuracy`;
}

function buildCriticalMomentNarrative(moments: CriticalMoment[], userColor: string): string {
  if (moments.length === 0) return '';

  // Take the top 2 most significant user blunders (eval is already from user's perspective)
  const userMoments = moments
    .filter(m => m.isUserMove)
    .sort((a, b) => b.evalSwing - a.evalSwing)
    .slice(0, 2);

  if (userMoments.length === 0) return '';

  const parts: string[] = [];

  for (const m of userMoments) {
    const classification = describeBlunderType(m.classification);
    const phaseLabel = m.phase === 'opening' ? 'in the opening' :
      m.phase === 'middlegame' ? 'in the middlegame' : 'in the endgame';

    // Eval is from user's perspective: positive = user winning
    const evalBefore = `${m.evalBefore > 0 ? '+' : ''}${m.evalBefore.toFixed(1)}`;
    const evalAfter = `${m.evalAfter > 0 ? '+' : ''}${m.evalAfter.toFixed(1)}`;

    parts.push(
      `Move ${m.moveNumber} ${phaseLabel}: You played ${m.movePlayed} (${classification}). ` +
      `Your eval: ${evalBefore} → ${evalAfter}. Better was ${m.bestMove}.`
    );
  }

  return parts.join('\n');
}

function buildPatternAlert(
  analysis: GameAnalysisResult,
  patterns?: PatternContext | null
): string | null {
  if (!patterns) return null;

  const alerts: string[] = [];

  // Opening-specific pattern
  if (patterns.similarLossCount > 1 && analysis.result === 'loss') {
    const opening = shortenOpening(analysis.opening);
    alerts.push(
      `This is your ${ordinal(patterns.similarLossCount + 1)} loss in the ${opening} recently (${patterns.openingWinRate}% win rate across ${patterns.openingGamesPlayed} games).`
    );
  }

  // Phase weakness pattern (skip endgame if game didn't reach it)
  if (patterns.blunderPhase && analysis.phaseAccuracy[patterns.blunderPhase] < 65) {
    const reachedPhase = patterns.blunderPhase !== 'endgame' || analysis.moveCount > 40;
    if (reachedPhase) {
      alerts.push(
        `Your ${patterns.blunderPhase} remains a consistent weakness (${analysis.phaseAccuracy[patterns.blunderPhase]}% this game vs ${patterns.weakestPhase} weakness overall).`
      );
    }
  }

  // Accuracy trend
  if (patterns.recentAccuracyTrend === 'declining' && analysis.accuracy < patterns.overallAvgAccuracy) {
    alerts.push(
      `Accuracy is trending down. This game: ${analysis.accuracy}% vs your average: ${patterns.overallAvgAccuracy}%.`
    );
  }

  if (alerts.length === 0) return null;
  return alerts.join(' ');
}

function identifyStrengths(
  analysis: GameAnalysisResult,
  patterns?: PatternContext | null
): string[] {
  const strengths: string[] = [];

  // Phase-specific strengths
  if (analysis.phaseAccuracy.opening > 85) {
    strengths.push(`Opening preparation was strong (${analysis.phaseAccuracy.opening}% accuracy through move 15)`);
  }
  if (analysis.phaseAccuracy.middlegame > 80) {
    strengths.push(`Middlegame play was solid (${analysis.phaseAccuracy.middlegame}%)`);
  }
  if (analysis.phaseAccuracy.endgame > 80 && analysis.moveCount > 40) {
    strengths.push(`Endgame technique was excellent (${analysis.phaseAccuracy.endgame}%)`);
  }

  // No blunders
  if (analysis.blunders === 0) {
    strengths.push('Zero blunders — good tactical discipline');
  }

  // Time management
  if (analysis.clockData && !analysis.clockData.timeTroubleStartMove) {
    strengths.push('Good time management — no time trouble');
  }

  // Beat pattern
  if (patterns && patterns.openingWinRate > 60 && analysis.result === 'win') {
    strengths.push(`${shortenOpening(analysis.opening)} is your strongest opening (${patterns.openingWinRate}% win rate)`);
  }

  return strengths;
}

function identifyWeaknesses(
  analysis: GameAnalysisResult,
  patterns?: PatternContext | null
): string[] {
  const weaknesses: string[] = [];

  // Phase-specific weaknesses
  if (analysis.phaseAccuracy.opening < 60) {
    weaknesses.push(`Opening accuracy was low (${analysis.phaseAccuracy.opening}%) — review your prep`);
  }
  if (analysis.phaseAccuracy.middlegame < 60) {
    weaknesses.push(`Middlegame accuracy dropped to ${analysis.phaseAccuracy.middlegame}%`);
  }
  if (analysis.phaseAccuracy.endgame < 60 && analysis.moveCount > 40) {
    weaknesses.push(`Endgame accuracy was only ${analysis.phaseAccuracy.endgame}%`);
  }

  // Phase collapse (big drop from one phase to next)
  if (analysis.phaseAccuracy.middlegame < analysis.phaseAccuracy.opening - 20) {
    weaknesses.push(
      `Accuracy collapsed from ${analysis.phaseAccuracy.opening}% in opening to ${analysis.phaseAccuracy.middlegame}% in middlegame`
    );
  }
  if (analysis.phaseAccuracy.endgame < analysis.phaseAccuracy.middlegame - 20 && analysis.moveCount > 40) {
    weaknesses.push(
      `Endgame accuracy (${analysis.phaseAccuracy.endgame}%) dropped sharply from middlegame (${analysis.phaseAccuracy.middlegame}%)`
    );
  }

  // Blunder types
  const dominantBlunderType = getDominantBlunderType(analysis.blunderTypes);
  if (dominantBlunderType && analysis.blunders > 0) {
    const count = analysis.blunderTypes[dominantBlunderType];
    weaknesses.push(`${count} blunder(s) from ${describeBlunderType(dominantBlunderType).replace(/^(.)/, (_, c) => c.toUpperCase())}`);
  }

  // Time issues
  if (analysis.clockData?.timeTroubleStartMove && analysis.clockData.timeTroubleStartMove <= 30) {
    weaknesses.push(`Entered time trouble by move ${analysis.clockData.timeTroubleStartMove}`);
  }
  if (analysis.clockData && analysis.clockData.openingTimePercent > 50) {
    weaknesses.push(`Spent ${analysis.clockData.openingTimePercent}% of clock time in the opening — too slow early`);
  }

  return weaknesses;
}

function buildAdvice(
  analysis: GameAnalysisResult,
  weaknesses: string[],
  patterns?: PatternContext | null
): string[] {
  const advice: string[] = [];
  const openingShort = shortenOpening(analysis.opening);

  // Get the top critical moments for personalized references
  const topMoments = analysis.criticalMoments
    .filter(m => m.isUserMove)
    .sort((a, b) => b.evalSwing - a.evalSwing)
    .slice(0, 3);

  // Blunder-type-specific advice, personalized with actual move references
  const dominantType = getDominantBlunderType(analysis.blunderTypes);
  if (dominantType && topMoments.length > 0) {
    const m = topMoments[0];
    const evalStr = `${m.evalBefore > 0 ? '+' : ''}${m.evalBefore.toFixed(1)} → ${m.evalAfter > 0 ? '+' : ''}${m.evalAfter.toFixed(1)}`;

    switch (dominantType) {
      case 'hung_piece':
        advice.push(
          `Move ${m.moveNumber} (${m.movePlayed}): left a piece undefended (${evalStr}). ${m.bestMove} kept things safe. Before pressing the clock, scan: "Is anything hanging?"`
        );
        break;
      case 'missed_tactic':
        advice.push(
          `Move ${m.moveNumber}: ${m.bestMove} was a stronger tactical shot than ${m.movePlayed} (${evalStr}). Always check for checks, captures, and threats before settling.`
        );
        break;
      case 'bad_trade':
        advice.push(
          `Move ${m.moveNumber} (${m.movePlayed}): unfavorable exchange (${evalStr}). ${m.bestMove} was better. Count material value before every trade.`
        );
        break;
      case 'time_pressure':
        advice.push(
          `Move ${m.moveNumber} (${m.movePlayed}): rushed under time pressure (${evalStr}). ${m.bestMove} was better. Budget your clock — max 2 min/move before move 20.`
        );
        break;
      case 'positional':
        advice.push(
          `Move ${m.moveNumber}: ${m.bestMove} was positionally stronger than ${m.movePlayed} in the ${openingShort} (${evalStr}). Study the pawn structures from this opening.`
        );
        break;
    }
  }

  // Phase-specific advice with actual numbers from THIS game
  if (analysis.phaseAccuracy.endgame < 60 && analysis.moveCount > 40) {
    advice.push(
      `Endgame accuracy was only ${analysis.phaseAccuracy.endgame}% (vs ${analysis.phaseAccuracy.opening}% opening, ${analysis.phaseAccuracy.middlegame}% middlegame). Focus on endgame technique for the ${openingShort}.`
    );
  }
  if (analysis.phaseAccuracy.opening < 60) {
    advice.push(
      `Opening accuracy was ${analysis.phaseAccuracy.opening}% in the ${openingShort}. Review the first 10-12 moves and key plans for this line.`
    );
  }

  // Time management advice with specifics
  if (analysis.clockData?.timeTroubleStartMove && analysis.clockData.timeTroubleStartMove <= 25) {
    advice.push(
      `Time trouble started at move ${analysis.clockData.timeTroubleStartMove} in the ${openingShort}. Play opening moves faster — you should know them by heart.`
    );
  }
  if (analysis.clockData && analysis.clockData.fastMoves > analysis.moveCount / 3) {
    const fastPct = Math.round((analysis.clockData.fastMoves / analysis.moveCount) * 100);
    advice.push(
      `${fastPct}% of moves were made in <5 seconds (${analysis.clockData.fastMoves}/${analysis.moveCount}). Even in time trouble, spend at least 10 seconds scanning for tactics.`
    );
  }

  // Pattern-based advice
  if (patterns) {
    if (patterns.openingWinRate < 35 && patterns.openingGamesPlayed >= 5) {
      advice.push(
        `Your ${openingShort} win rate is only ${patterns.openingWinRate}% across ${patterns.openingGamesPlayed} games. Consider adjusting your approach or switching openings.`
      );
    }
    if (patterns.timeLossRate > 30) {
      advice.push(
        `${patterns.timeLossRate}% of your recent losses are time-related. This is a fixable pattern — practice faster opening play.`
      );
    }
  }

  // Result-specific
  if (analysis.result === 'loss' && analysis.accuracy > 80) {
    advice.push(
      `${analysis.accuracy}% accuracy in a loss — you played well. The ${openingShort} wasn't the problem here. Don't change your approach.`
    );
  }

  return advice.slice(0, 3); // Cap at 3 pieces of advice
}

function buildTimeNote(clockData: ClockData | null, moveCount: number): string | null {
  if (!clockData) return null;

  const parts: string[] = [];

  if (clockData.timeTroubleStartMove) {
    const movesInTrouble = moveCount - clockData.timeTroubleStartMove;
    if (movesInTrouble > 5) {
      parts.push(`Played ${movesInTrouble} moves with less than 60 seconds on the clock`);
    }
  }

  if (clockData.openingTimePercent > 45) {
    parts.push(`${clockData.openingTimePercent}% of your time was spent in the first 15 moves`);
  }

  if (clockData.avgTimePerMove < 8 && moveCount > 30) {
    parts.push(`Averaged only ${clockData.avgTimePerMove}s per move — consider slowing down`);
  }

  if (clockData.fastMoves > 10) {
    parts.push(`${clockData.fastMoves} moves made in under 5 seconds`);
  }

  if (parts.length === 0) return null;
  return parts.join('. ') + '.';
}

function buildFullReflection(
  headline: string,
  criticalMomentNarrative: string,
  patternAlert: string | null,
  strengths: string[],
  weaknesses: string[],
  advice: string[],
  timeNote: string | null,
  analysis: GameAnalysisResult
): string {
  // This is now only used as a fallback plain-text summary.
  // The primary display uses the structured GeneratedReflection object.
  const parts: string[] = [];

  if (criticalMomentNarrative) {
    parts.push(criticalMomentNarrative);
  }

  if (patternAlert) {
    parts.push(patternAlert);
  }

  if (timeNote) {
    parts.push(timeNote);
  }

  if (advice.length > 0) {
    parts.push(`Focus: ${advice[0]}`);
  }

  return parts.join(' ');
}

// --- Helpers ---

function shortenOpening(opening: string): string {
  if (!opening) return 'Unknown Opening';
  // Remove ECO code prefix like "B20: " or "C60: "
  const withoutEco = opening.replace(/^[A-E]\d{2}:\s*/, '');
  // Shorten very long names
  if (withoutEco.length > 40) {
    return withoutEco.split(',')[0].split('(')[0].trim();
  }
  return withoutEco || 'Unknown Opening';
}

function getDominantBlunderType(types: Record<BlunderType, number>): BlunderType | null {
  let max = 0;
  let dominant: BlunderType | null = null;
  for (const [type, count] of Object.entries(types)) {
    if (count > max) {
      max = count;
      dominant = type as BlunderType;
    }
  }
  return dominant;
}

function ordinal(n: number): string {
  const s = ['th', 'st', 'nd', 'rd'];
  const v = n % 100;
  return n + (s[(v - 20) % 10] || s[v] || s[0]);
}
