/**
 * SM-2-inspired spaced repetition algorithm for takeaway reviews.
 *
 * Quality levels:
 *  - 'easy'   → user remembers well, push interval out significantly
 *  - 'hard'   → user remembers but struggled, small interval increase
 *  - 'forgot' → user forgot, reset interval to 1 day
 */

export type ReviewQuality = 'easy' | 'hard' | 'forgot';

export interface ReviewResult {
  interval: number;    // New interval in days
  easeFactor: number;  // Updated ease factor
}

export function computeNextReview(
  currentInterval: number,
  easeFactor: number,
  quality: ReviewQuality
): ReviewResult {
  if (quality === 'forgot') {
    return {
      interval: 1,
      easeFactor: Math.max(1.3, easeFactor - 0.2),
    };
  }

  if (quality === 'hard') {
    return {
      interval: Math.max(1, Math.round(currentInterval * 1.2)),
      easeFactor: Math.max(1.3, easeFactor - 0.1),
    };
  }

  // 'easy'
  const newInterval =
    currentInterval === 1 ? 3
    : currentInterval === 3 ? 7
    : Math.round(currentInterval * easeFactor);

  return {
    interval: Math.min(30, newInterval), // cap at 30 days
    easeFactor: easeFactor + 0.1,
  };
}

/** Helper: add days to a date */
export function addDays(date: Date, days: number): Date {
  const result = new Date(date);
  result.setDate(result.getDate() + days);
  return result;
}

/** Helper: get start of day (midnight) for a date */
export function startOfDay(date: Date): Date {
  const result = new Date(date);
  result.setHours(0, 0, 0, 0);
  return result;
}
