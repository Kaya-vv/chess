// Extracted from chess-improvement-plan.md
// Start Date: 2026-02-02, End Date: 2026-04-27

export interface WeekData {
  weekNumber: number;
  startDate: string; // ISO date string
  endDate: string;
  themeA: string;
  themeB: string;
}

export const PLAN_START_DATE = '2026-02-02';
export const PLAN_END_DATE = '2026-04-27';

export const DAILY_PUZZLE_TARGET = 15;

export const PLAN_TARGETS = {
  startPuzzleRating: 1605,
  targetPuzzleRating: 1805,
  startClubRanking: 16,
  targetClubRanking: 12,
  totalClubPlayers: 50,
  startRapidRating: 1200,
  knssbRating: 1600,
  allTimeRecord: { wins: 6, draws: 3, losses: 4 },
};

export const WEEKS_DATA: WeekData[] = [
  {
    weekNumber: 1,
    startDate: '2026-02-02',
    endDate: '2026-02-08',
    themeA: 'Pins (absolute and relative)',
    themeB: 'Forks (especially knight and queen forks)',
  },
  {
    weekNumber: 2,
    startDate: '2026-02-09',
    endDate: '2026-02-15',
    themeA: 'Discovered attacks (including discovered checks)',
    themeB: 'Deflection (luring pieces away from key squares)',
  },
  {
    weekNumber: 3,
    startDate: '2026-02-16',
    endDate: '2026-02-22',
    themeA: 'Removal of defender (destroying the guardian)',
    themeB: 'Overloaded pieces (defenders with too many jobs)',
  },
  {
    weekNumber: 4,
    startDate: '2026-02-23',
    endDate: '2026-03-01',
    themeA: 'Skewers (the reverse pin)',
    themeB: 'Zwischenzug / In-between moves (intermediate tactics)',
  },
  {
    weekNumber: 5,
    startDate: '2026-03-02',
    endDate: '2026-03-08',
    themeA: 'Back rank tactics (advanced versions)',
    themeB: 'Double attacks (creating multiple threats)',
  },
  {
    weekNumber: 6,
    startDate: '2026-03-09',
    endDate: '2026-03-15',
    themeA: 'Trapped pieces (no escape squares)',
    themeB: 'Attacking the king (basic king attacks)',
  },
  {
    weekNumber: 7,
    startDate: '2026-03-16',
    endDate: '2026-03-22',
    themeA: 'Checkmate patterns (smothered mate, back rank mate, etc.)',
    themeB: 'Greek gift sacrifice (Bxh7+ patterns)',
  },
  {
    weekNumber: 8,
    startDate: '2026-03-23',
    endDate: '2026-03-29',
    themeA: 'Mixed combinations (review of all patterns)',
    themeB: 'Advanced tactics (2-3 move combinations)',
  },
  {
    weekNumber: 9,
    startDate: '2026-03-30',
    endDate: '2026-04-05',
    themeA: 'Pawn breaks (undermining pawn structures)',
    themeB: 'Exploiting weak squares',
  },
  {
    weekNumber: 10,
    startDate: '2026-04-06',
    endDate: '2026-04-12',
    themeA: 'Knight outposts and domination',
    themeB: 'Bishop pair advantage',
  },
  {
    weekNumber: 11,
    startDate: '2026-04-13',
    endDate: '2026-04-19',
    themeA: 'Piece sacrifices for attack',
    themeB: 'Exchange sacrifices (rook for minor piece)',
  },
  {
    weekNumber: 12,
    startDate: '2026-04-20',
    endDate: '2026-04-26',
    themeA: 'Complex multi-move combinations',
    themeB: 'Final review - hardest puzzles (1600+ rated)',
  },
];

// Review checkpoints
export const REVIEW_DATES = {
  week4: '2026-03-02',
  week8: '2026-03-30',
  final: '2026-04-27',
};

// Days mapping to themes
export const DAY_THEME_MAPPING = {
  Mon: 'A',
  Tue: 'A',
  Wed: 'A',
  Thu: 'B',
  Fri: 'B',
  Sat: 'B',
  Sun: 'B',
} as const;

// Rapid game days
export const RAPID_GAME_DAYS = ['Wed', 'Fri', 'Sun'] as const;

// OTB game day
export const OTB_GAME_DAY = 'Tue';

// Rules of Engagement
export const RULES_OF_ENGAGEMENT = [
  'No blitz spam - If you\'re tilted, close Chess.com. Go do puzzles or take a walk.',
  'Quality > Quantity - One analyzed game > ten mindless games',
  'Trust the process - Progress is slow. That\'s normal. Focus on puzzle rating and club ranking, not online rapid.',
  'Celebrate wins - Beat a higher-ranked opponent? Mark it down. Puzzle rating up 20 points? That counts.',
  'Review every 4 weeks - Adjust if needed. This isn\'t set in stone.',
];

// Openings to study
export const OPENINGS = ['Jobava London', 'Caro-Kann', 'Semi-Slav'];
