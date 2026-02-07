import type { PlayerPatterns } from './pattern-engine';
import { WEEKS_DATA } from '@/data/plan-data';

export interface PrescribedThemes {
  themeA: string;       // Primary focus (Mon-Wed)
  themeB: string;       // Secondary focus (Thu-Sun)
  rationaleA: string;   // Why this theme was chosen
  rationaleB: string;
  basedOn: 'patterns' | 'defaults';  // "patterns" or "defaults" (fallback)
}

/**
 * Prescribe training themes based on player's actual weaknesses from pattern analysis.
 * Falls back to hardcoded curriculum if insufficient game data (< 3 analyzed games).
 */
export function prescribeThemes(
  patterns: PlayerPatterns,
  currentWeekNumber: number
): PrescribedThemes {
  // Insufficient data - fall back to defaults
  if (patterns.totalAnalyzedGames < 3) {
    const weekData = WEEKS_DATA.find(w => w.weekNumber === currentWeekNumber) || WEEKS_DATA[0];
    return {
      themeA: weekData.themeA,
      themeB: weekData.themeB,
      rationaleA: 'Default curriculum (not enough analyzed games for personalization)',
      rationaleB: 'Default curriculum (not enough analyzed games for personalization)',
      basedOn: 'defaults',
    };
  }

  // Map weaknesses to themes
  const themeA = mapWeaknessToTheme(patterns, 'primary');
  const themeB = mapWeaknessToTheme(patterns, 'secondary');

  return {
    themeA: themeA.theme,
    themeB: themeB.theme,
    rationaleA: themeA.rationale,
    rationaleB: themeB.rationale,
    basedOn: 'patterns',
  };
}

interface ThemeMapping {
  theme: string;
  rationale: string;
}

/**
 * Map a player's weakness to a specific training theme.
 */
function mapWeaknessToTheme(
  patterns: PlayerPatterns,
  priority: 'primary' | 'secondary'
): ThemeMapping {
  const totalBlunders = Object.values(patterns.blundersByType).reduce((a, b) => a + b, 0);

  // For primary theme: map to #1 weakness
  if (priority === 'primary') {
    // Check blunder types first (most actionable)
    if (totalBlunders > 0) {
      const hungPieces = patterns.blundersByType['hung_piece'] || 0;
      const hungPct = (hungPieces / totalBlunders) * 100;
      if (hungPct > 30) {
        return {
          theme: 'Piece Safety: Checks, Captures, Threats (CCT)',
          rationale: `${Math.round(hungPct)}% of your blunders are from hanging pieces - this is your biggest area for improvement.`,
        };
      }

      const missedTactics = patterns.blundersByType['missed_tactic'] || 0;
      const missedPct = (missedTactics / totalBlunders) * 100;
      if (missedPct > 30) {
        return {
          theme: 'Tactical Pattern Recognition: Forks, Pins, Skewers',
          rationale: `${Math.round(missedPct)}% of your blunders are missed winning tactics - focus on pattern recognition.`,
        };
      }

      const badTrades = patterns.blundersByType['bad_trade'] || 0;
      const badTradesPct = (badTrades / totalBlunders) * 100;
      if (badTradesPct > 25) {
        return {
          theme: 'Material Evaluation & Exchange Decisions',
          rationale: `${Math.round(badTradesPct)}% of your blunders involve poor exchanges - work on material calculation.`,
        };
      }

      const timePressure = patterns.blundersByType['time_pressure'] || 0;
      const timePct = (timePressure / totalBlunders) * 100;
      if (timePct > 25) {
        return {
          theme: 'Speed Drills: Rapid Pattern Recognition',
          rationale: `${Math.round(timePct)}% of your blunders occur under time pressure - practice faster decision-making.`,
        };
      }

      const positional = patterns.blundersByType['positional'] || 0;
      const positionalPct = (positional / totalBlunders) * 100;
      if (positionalPct > 25) {
        return {
          theme: 'Positional Understanding: Pawn Structures & Weak Squares',
          rationale: `${Math.round(positionalPct)}% of your blunders are positional mistakes - strengthen your strategic play.`,
        };
      }
    }

    // Check phase accuracies
    if (patterns.phaseAccuracies.opening > 0 && patterns.phaseAccuracies.opening < 60) {
      // Find worst opening
      const badOpenings = patterns.openingStats.filter(o => o.games >= 5 && o.winRate < 30);
      const worstOpening = badOpenings.length > 0
        ? badOpenings.sort((a, b) => a.winRate - b.winRate)[0].name
        : null;

      return {
        theme: worstOpening
          ? `Opening Preparation: ${worstOpening}`
          : 'Opening Preparation: Repertoire Study',
        rationale: `Your opening accuracy is ${Math.round(patterns.phaseAccuracies.opening)}% - focus on your main lines.`,
      };
    }

    if (patterns.phaseAccuracies.middlegame < 60) {
      return {
        theme: 'Calculation Training: Multi-move Combinations',
        rationale: `Your middlegame accuracy is ${Math.round(patterns.phaseAccuracies.middlegame)}% - practice calculating variations deeper.`,
      };
    }

    if (patterns.phaseAccuracies.endgame > 0 && patterns.phaseAccuracies.endgame < 60) {
      return {
        theme: 'Endgame Technique: King+Pawn, Rook Endings',
        rationale: `Your endgame accuracy is ${Math.round(patterns.phaseAccuracies.endgame)}% - master fundamental endgames.`,
      };
    }

    // Fall back to top weakness if available
    if (patterns.top3Weaknesses.length > 0) {
      const top = patterns.top3Weaknesses[0];
      return {
        theme: top.weakness,
        rationale: top.evidence,
      };
    }

    // Last resort: tactical training (always useful)
    return {
      theme: 'Tactical Pattern Recognition: Mixed Combinations',
      rationale: 'General tactical improvement - the foundation of chess strength.',
    };
  }

  // For secondary theme: map to #2 weakness or different category
  if (priority === 'secondary') {
    // Get the categories we've already covered
    const primaryTheme = mapWeaknessToTheme(patterns, 'primary');

    // Try to find a different type of weakness
    // If primary was tactical, look for positional/phase weakness
    // If primary was phase, look for tactical weakness

    const isPrimaryTactical =
      primaryTheme.theme.includes('CCT') ||
      primaryTheme.theme.includes('Tactical') ||
      primaryTheme.theme.includes('Pattern Recognition');

    const isPrimaryPhase =
      primaryTheme.theme.includes('Opening') ||
      primaryTheme.theme.includes('Endgame') ||
      primaryTheme.theme.includes('Calculation');

    // If primary was tactical, try phase weaknesses
    if (isPrimaryTactical) {
      const weakestPhase = patterns.weakestPhase;
      const weakestAcc = patterns.phaseAccuracies[weakestPhase];

      if (weakestPhase === 'endgame' && weakestAcc < 70) {
        return {
          theme: 'Endgame Technique: King+Pawn, Rook Endings',
          rationale: `Your ${weakestPhase} accuracy (${Math.round(weakestAcc)}%) is your weakest phase.`,
        };
      }
      if (weakestPhase === 'middlegame' && weakestAcc < 70) {
        return {
          theme: 'Calculation Training: Multi-move Combinations',
          rationale: `Your ${weakestPhase} accuracy (${Math.round(weakestAcc)}%) needs improvement.`,
        };
      }
      if (weakestPhase === 'opening' && weakestAcc < 70) {
        return {
          theme: 'Opening Preparation: Repertoire Study',
          rationale: `Your ${weakestPhase} accuracy (${Math.round(weakestAcc)}%) indicates opening gaps.`,
        };
      }
    }

    // If primary was phase, try tactical weaknesses
    if (isPrimaryPhase && totalBlunders > 0) {
      const blunderTypes = [
        { type: 'hung_piece', threshold: 0.25, theme: 'Piece Safety: Checks, Captures, Threats (CCT)' },
        { type: 'missed_tactic', threshold: 0.25, theme: 'Tactical Pattern Recognition: Forks, Pins, Skewers' },
        { type: 'bad_trade', threshold: 0.2, theme: 'Material Evaluation & Exchange Decisions' },
      ];

      for (const { type, threshold, theme } of blunderTypes) {
        const count = patterns.blundersByType[type] || 0;
        const pct = count / totalBlunders;
        if (pct > threshold && !primaryTheme.theme.includes(theme)) {
          return {
            theme,
            rationale: `${Math.round(pct * 100)}% of your blunders are ${type.replace('_', ' ')} - secondary focus area.`,
          };
        }
      }
    }

    // Fall back to 2nd or 3rd top weakness
    if (patterns.top3Weaknesses.length > 1) {
      const second = patterns.top3Weaknesses[1];
      // Avoid duplicating the primary theme
      if (!primaryTheme.theme.includes(second.weakness)) {
        return {
          theme: second.weakness,
          rationale: second.evidence,
        };
      }
    }

    if (patterns.top3Weaknesses.length > 2) {
      const third = patterns.top3Weaknesses[2];
      return {
        theme: third.weakness,
        rationale: third.evidence,
      };
    }

    // Last resort: use weakest phase
    const weakestPhase = patterns.weakestPhase;
    const weakestAcc = patterns.phaseAccuracies[weakestPhase];

    const phaseThemes = {
      endgame: 'Endgame Technique: Basic Positions',
      middlegame: 'Middlegame Strategy: Planning',
      opening: 'Opening Principles: Development & Center Control',
    };

    return {
      theme: phaseThemes[weakestPhase],
      rationale: `Your ${weakestPhase} (${Math.round(weakestAcc)}% accuracy) needs work.`,
    };
  }

  // Should never reach here
  return {
    theme: 'Mixed Tactical Training',
    rationale: 'Comprehensive improvement focus.',
  };
}
