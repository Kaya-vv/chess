import type { PlayerPatterns } from './pattern-engine';

export interface BriefingItem {
  icon: 'target' | 'swords' | 'clock' | 'brain' | 'trending';
  label: string;
  message: string;
  priority: number; // higher = more important
}

export interface PreGameBriefing {
  items: BriefingItem[];
  hasData: boolean;
}

/**
 * Generate a personalized pre-game briefing from player patterns.
 * Surfaces the most actionable advice right before a game session.
 */
export function generateBriefing(
  patterns: PlayerPatterns,
  lastGameAdvice: string[] | null
): PreGameBriefing {
  if (patterns.totalAnalyzedGames < 3) {
    return { items: [], hasData: false };
  }

  const items: BriefingItem[] = [];

  // 1. Top weakness reminder (highest priority)
  if (patterns.top3Weaknesses.length > 0) {
    const top = patterns.top3Weaknesses[0];
    items.push({
      icon: 'target',
      label: 'Focus Area',
      message: top.advice,
      priority: 100,
    });
  }

  // 2. Opening-specific warning for worst-performing opening
  const weakOpenings = patterns.openingStats
    .filter(o => o.games >= 3 && o.winRate < 40);
  if (weakOpenings.length > 0) {
    const worst = weakOpenings.sort((a, b) => a.winRate - b.winRate)[0];
    items.push({
      icon: 'swords',
      label: 'Opening Alert',
      message: `Your ${worst.name} has a ${worst.winRate}% win rate across ${worst.games} games. ${worst.avgAccuracy ? `Avg accuracy: ${worst.avgAccuracy}%.` : ''} Study this line or consider alternatives.`,
      priority: 80,
    });
  }

  // 3. Time management warning
  if (patterns.timeLossRate > 15 || patterns.avgTimeTroubleMove) {
    const parts: string[] = [];
    if (patterns.timeLossRate > 15) {
      parts.push(`${patterns.timeLossRate}% of your losses are from time trouble.`);
    }
    if (patterns.avgTimeTroubleMove) {
      parts.push(`You typically get low on clock around move ${patterns.avgTimeTroubleMove}.`);
    }
    parts.push('Budget your clock: spend less time in the opening, save reserves for the middlegame.');
    items.push({
      icon: 'clock',
      label: 'Time Management',
      message: parts.join(' '),
      priority: 70,
    });
  }

  // 4. Weakest phase awareness
  if (patterns.phaseAccuracies[patterns.weakestPhase] < 65) {
    const phaseLabels = {
      opening: 'opening (moves 1-15)',
      middlegame: 'middlegame (moves 16-40)',
      endgame: 'endgame (moves 41+)',
    };
    items.push({
      icon: 'brain',
      label: 'Weak Phase',
      message: `Your ${phaseLabels[patterns.weakestPhase]} accuracy is ${Math.round(patterns.phaseAccuracies[patterns.weakestPhase])}%. Take extra time calculating in this phase.`,
      priority: 60,
    });
  }

  // 5. Last game's lesson (if available)
  if (lastGameAdvice && lastGameAdvice.length > 0) {
    items.push({
      icon: 'brain',
      label: 'Last Game',
      message: `From your last game: ${lastGameAdvice[0]}`,
      priority: 50,
    });
  }

  // 6. Accuracy trend context
  if (patterns.accuracyTrend === 'improving') {
    items.push({
      icon: 'trending',
      label: 'Momentum',
      message: `Your accuracy is trending up (avg ${patterns.overallAvgAccuracy}%). Keep the consistency going.`,
      priority: 30,
    });
  } else if (patterns.accuracyTrend === 'declining') {
    items.push({
      icon: 'trending',
      label: 'Trend Alert',
      message: `Your accuracy has been declining recently (avg ${patterns.overallAvgAccuracy}%). Slow down and calculate more carefully today.`,
      priority: 75,
    });
  }

  // Sort by priority and take top 4 items
  items.sort((a, b) => b.priority - a.priority);

  return {
    items: items.slice(0, 4),
    hasData: true,
  };
}
