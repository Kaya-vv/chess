export interface RatingBracket {
  label: string;
  range: [number, number];
  weakPhaseThreshold: number;
  goodPhaseThreshold: number;
  normalTimeLossRate: number;
  blunderTypeThreshold: number;
  badOpeningWinRate: number;
  minOpeningGames: number;
}

export const RATING_BRACKETS: RatingBracket[] = [
  {
    label: 'Beginner',
    range: [0, 1000],
    weakPhaseThreshold: 50,
    goodPhaseThreshold: 70,
    normalTimeLossRate: 30,
    blunderTypeThreshold: 35,
    badOpeningWinRate: 25,
    minOpeningGames: 5,
  },
  {
    label: 'Intermediate',
    range: [1000, 1400],
    weakPhaseThreshold: 55,
    goodPhaseThreshold: 75,
    normalTimeLossRate: 25,
    blunderTypeThreshold: 30,
    badOpeningWinRate: 30,
    minOpeningGames: 5,
  },
  {
    label: 'Club',
    range: [1400, 1800],
    weakPhaseThreshold: 62,
    goodPhaseThreshold: 80,
    normalTimeLossRate: 20,
    blunderTypeThreshold: 28,
    badOpeningWinRate: 35,
    minOpeningGames: 5,
  },
  {
    label: 'Advanced',
    range: [1800, 9999],
    weakPhaseThreshold: 70,
    goodPhaseThreshold: 85,
    normalTimeLossRate: 15,
    blunderTypeThreshold: 25,
    badOpeningWinRate: 40,
    minOpeningGames: 5,
  },
];

export function getBracket(rating: number): RatingBracket {
  return (
    RATING_BRACKETS.find(b => rating >= b.range[0] && rating < b.range[1]) ??
    RATING_BRACKETS[1] // default to Intermediate
  );
}
