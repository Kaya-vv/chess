# Features 4-6: Rating Calibration, Weakness Trends, Takeaway Spaced Repetition

## App Context (for fresh chat)

Chess improvement tracker: Next.js 16 + SQLite/Prisma + Stockfish.js. Tracks daily puzzles, rapid games (Chess.com sync), OTB club games, streaks, and reviews across a 12-week plan.

**Already implemented (don't rebuild):**
- Pattern engine (`src/lib/pattern-engine.ts`) - detects weaknesses from analyzed games: `top3Weaknesses`, `blundersByType`, `weakestPhase`, `phaseAccuracies`, `timeLossRate`, `accuracyTrend`, `openingStats`
- Reflection generator (`src/lib/reflection-generator.ts`) - produces structured post-game feedback with `headline`, `criticalMomentNarrative`, `strengths[]`, `weaknesses[]`, `advice[]`, `timeNote`
- Blunder classifier (`src/lib/blunder-classifier.ts`) - classifies blunders as: `hung_piece`, `missed_tactic`, `bad_trade`, `positional`, `time_pressure`
- Pre-game briefing (`src/lib/pre-game-briefing.ts`) - surfaces pattern data on game days in the Today page
- Configurable schedule - Settings DB stores `dailyPuzzleTarget`, `rapidGameDays`, `otbGameDay`, `openingRepertoire`
- Adaptive weekly themes (Feature 3) - may or may not be implemented yet; Week model has `themeARationale`, `themeBRationale`, `isAdaptive` fields

**Key existing files:**
- `src/lib/pattern-engine.ts` - exports `computePatterns(games, userRating?): PlayerPatterns`
- `src/lib/reflection-generator.ts` - exports `generateReflection(analysis, patternContext): GeneratedReflection`
- `src/app/api/patterns/route.ts` - GET endpoint that computes and returns PlayerPatterns
- `src/app/api/today/route.ts` - aggregates today's data including briefing and schedule
- `src/app/today/page.tsx` - main daily page with checklist, briefing, reminders
- `src/app/weaknesses/page.tsx` - displays top 3 weaknesses, phase accuracy, blunder types, opening report
- `src/app/games/page.tsx` - game list with deep analysis (Stockfish) and reflection generation
- `src/app/settings/page.tsx` - settings with Training Schedule section
- `prisma/schema.prisma` - all models

**Prisma schema (current state):**
```prisma
model Plan {
  id                   String   @id @default(cuid())
  startDate            DateTime
  endDate              DateTime
  targetPuzzleRating   Int      @default(1805)
  targetClubRanking    Int      @default(12)
  currentPuzzleRating  Int      @default(1605)
  currentRapidRating   Int      @default(1200)
  currentClubRanking   Int      @default(16)
  totalClubPlayers     Int      @default(50)
  winsVsHigherRanked   Int      @default(0)
  otbWins              Int      @default(0)
  otbDraws             Int      @default(0)
  otbLosses            Int      @default(0)
  createdAt            DateTime @default(now())
  updatedAt            DateTime @updatedAt
  weeks                Week[]
}

model Week {
  id              String      @id @default(cuid())
  weekNumber      Int
  startDate       DateTime
  endDate         DateTime
  themeA          String
  themeB          String
  themeARationale String?
  themeBRationale String?
  isAdaptive      Boolean     @default(false)
  puzzleStart     Int?
  puzzleEnd       Int?
  rapidStart      Int?
  rapidEnd        Int?
  highlightMoment String?
  planId          String
  plan            Plan        @relation(fields: [planId], references: [id], onDelete: Cascade)
  dayEntries      DayEntry[]
  rapidGames      RapidGame[]
  otbGame         OTBGame?
  createdAt       DateTime    @default(now())
  updatedAt       DateTime    @updatedAt
  @@unique([planId, weekNumber])
}

model RapidGame {
  id                 String   @id @default(cuid())
  date               DateTime
  result             String
  source             String   @default("manual")
  opponentName       String?
  opponentRating     Int?
  timeControl        String?
  opening            String?
  chessComUrl        String?
  accuracy           Float?
  blunders           Int?     @default(0)
  mistakes           Int?     @default(0)
  inaccuracies       Int?     @default(0)
  engineEval         Float?
  timeManagement     String?
  keyTakeaway        String?
  pgn                String?
  link               String?
  analyzed           Boolean  @default(false)
  criticalMoment     String?
  lossReason         String?
  reflection         String?
  suggestedReflection String?
  openingAccuracy    Float?
  middlegameAccuracy Float?
  endgameAccuracy    Float?
  criticalMoments    String?   // JSON array of CriticalMoment objects
  clockData          String?   // JSON ClockData object
  blunderTypes       String?   // JSON Record<BlunderType, number>
  weekId             String
  week               Week     @relation(fields: [weekId], references: [id], onDelete: Cascade)
  createdAt          DateTime @default(now())
  updatedAt          DateTime @updatedAt
}

model Takeaway {
  id          String   @id @default(cuid())
  content     String
  source      String   // "rapid", "otb", "puzzle", "analysis"
  tags        String?  // comma-separated
  opening     String?
  mistakeType String?
  gameId      String?
  gameType    String?  // "rapid" or "otb"
  date        DateTime
  createdAt   DateTime @default(now())
  updatedAt   DateTime @updatedAt
}

model Settings {
  id                    String   @id @default(cuid())
  dailyTacticsReminder  Boolean  @default(true)
  rapidGameReminder     Boolean  @default(true)
  otbReviewReminder     Boolean  @default(true)
  reminderTime          String   @default("09:00")
  theme                 String   @default("dark")
  passcodeEnabled       Boolean  @default(false)
  passcodeHash          String?
  chessComUsername       String?
  dailyPuzzleTarget     Int      @default(15)
  rapidGameDays         String   @default("Wed,Fri,Sun")
  otbGameDay            String?  @default("Tue")
  openingRepertoire     String   @default("Jobava London,Caro-Kann,Semi-Slav")
  createdAt             DateTime @default(now())
  updatedAt             DateTime @updatedAt
}
```

**API pattern:** `src/app/api/[resource]/route.ts` with GET/POST/PATCH. All mutations return updated data. Client fetches via `fetch()` with `useState` hooks.

**UI pattern:** shadcn/ui components (Card, Button, Badge, Input, Switch, Progress, Dialog, Tabs), Tailwind CSS dark theme, Recharts for charts.

**Windows note:** `npx prisma generate` may fail if the dev server is running (file lock). Stop the dev server first, then generate, then restart.

---

# Feature 4: Rating-Bracket-Aware Calibration

## Problem

The pattern engine uses hardcoded thresholds in `computeTop3Weaknesses()` (line ~264 of `src/lib/pattern-engine.ts`):
- Phase accuracy `< 65%` = weak (lines 276, 284, 291)
- Time loss rate `> 20%` = bad (line 302)
- Blunder type `> 30%` of total = significant (lines 315, 323)
- Opening win rate `< 30%` over 5+ games = bad opening (line 335)

These don't scale with rating. A 1200-rated player with 62% endgame accuracy is performing normally; a 1600 player with 62% is genuinely weak. The advice text is also static - "Practice basic endgames: king+pawn, rook vs rook+pawn" is appropriate at 1200 but patronizing at 1800.

## Implementation

### Step 1: Create `src/lib/rating-brackets.ts`

```typescript
export interface RatingBracket {
  label: string;                  // "Beginner", "Intermediate", "Club", "Advanced"
  range: [number, number];        // [minRating, maxRating)
  weakPhaseThreshold: number;     // Below this = weak
  goodPhaseThreshold: number;     // Above this = strong
  normalTimeLossRate: number;     // Above this = time management issue
  blunderTypeThreshold: number;   // Above this % of total blunders = significant
  badOpeningWinRate: number;      // Below this = bad opening
  minOpeningGames: number;        // Min games to judge an opening
}

export const RATING_BRACKETS: RatingBracket[] = [
  {
    label: 'Beginner',
    range: [0, 1000],
    weakPhaseThreshold: 50, goodPhaseThreshold: 70,
    normalTimeLossRate: 30, blunderTypeThreshold: 35,
    badOpeningWinRate: 25, minOpeningGames: 5,
  },
  {
    label: 'Intermediate',
    range: [1000, 1400],
    weakPhaseThreshold: 55, goodPhaseThreshold: 75,
    normalTimeLossRate: 25, blunderTypeThreshold: 30,
    badOpeningWinRate: 30, minOpeningGames: 5,
  },
  {
    label: 'Club',
    range: [1400, 1800],
    weakPhaseThreshold: 62, goodPhaseThreshold: 80,
    normalTimeLossRate: 20, blunderTypeThreshold: 28,
    badOpeningWinRate: 35, minOpeningGames: 5,
  },
  {
    label: 'Advanced',
    range: [1800, 9999],
    weakPhaseThreshold: 70, goodPhaseThreshold: 85,
    normalTimeLossRate: 15, blunderTypeThreshold: 25,
    badOpeningWinRate: 40, minOpeningGames: 5,
  },
];

export function getBracket(rating: number): RatingBracket { ... }
```

### Step 2: Modify `computeTop3Weaknesses()` in `src/lib/pattern-engine.ts`

The function signature (line ~264) currently is:
```typescript
function computeTop3Weaknesses(
  phaseAccuracies, blundersByType, blundersByPhase, timeLossRate,
  openingStats, avgTimeTroubleMove, games
)
```

Add `userRating?: number` parameter. Inside:
- Call `getBracket(userRating ?? 1200)` to get the bracket
- Replace all hardcoded `65` with `bracket.weakPhaseThreshold`
- Replace `20` (timeLossRate threshold) with `bracket.normalTimeLossRate`
- Replace `0.3` (blunder type threshold) with `bracket.blunderTypeThreshold / 100`
- Replace `30` (bad opening win rate) with `bracket.badOpeningWinRate`
- Replace `5` (min opening games) with `bracket.minOpeningGames`

Also update the advice text to be rating-aware. For example:
- At "Intermediate": "At your rating, eliminating hanging pieces is the single biggest improvement area. Before every move, check: is anything undefended?"
- At "Club": "Piece safety should be automatic at your level. Focus on the CCT method (Checks, Captures, Threats) before committing to a move."

### Step 3: Pass `userRating` through

In `computePatterns()` (line 61), the `userRating` is already a parameter but only used for `performanceByRatingDiff`. Pass it to `computeTop3Weaknesses()`:

```typescript
// Line ~210
const top3Weaknesses = computeTop3Weaknesses(
  phaseAccuracies, blundersByType, blundersByPhase, timeLossRate,
  openingStats, avgTimeTroubleMove, games, userRating  // <-- add this
);
```

### Step 4: Display bracket context on the Weaknesses page

In `src/app/weaknesses/page.tsx`, add a small badge showing the user's bracket near the header:
```
Weaknesses
Based on 12 analyzed games • Club Player (1400-1800)
```

Fetch the plan's `currentRapidRating` alongside patterns. The patterns API already receives it.

### Step 5: Optionally update reflection-generator.ts

In `src/lib/reflection-generator.ts`, the `buildAdvice()` function (search for it) gives static advice per blunder type. If time permits, add a `userRating` parameter and adjust the language. This is optional and lower priority.

### Files to modify
- New: `src/lib/rating-brackets.ts`
- Edit: `src/lib/pattern-engine.ts` - `computeTop3Weaknesses()` and `computePatterns()`
- Edit: `src/app/weaknesses/page.tsx` - show bracket badge
- Optional edit: `src/lib/reflection-generator.ts`

### Verification
1. Check that a user with currentRapidRating=1200 sees different weakness thresholds than one at 1600
2. On the Weaknesses page, verify the bracket label appears and thresholds feel accurate for the rating
3. Changing the rapid rating in the Today page stat cards should shift what gets flagged as a weakness

---

# Feature 5: Weakness Trend Tracking

## Problem

`computePatterns()` produces a single snapshot: "your endgame accuracy is 52%." There's no history. The user can't tell if their training is working. Did endgame accuracy go from 40% → 52% (progress!) or from 60% → 52% (regression)?

## Implementation

### Step 1: Add `WeeklySnapshot` model to `prisma/schema.prisma`

```prisma
model WeeklySnapshot {
  id             String   @id @default(cuid())
  weekNumber     Int      @unique
  patternsJson   String   // Serialized PlayerPatterns object
  computedAt     DateTime @default(now())
}
```

Run `npx prisma db push` then `npx prisma generate`.

### Step 2: Create snapshot API

New file: `src/app/api/patterns/snapshot/route.ts`

**POST** - Compute and save a snapshot for the current week:
1. Determine current week number (from plan dates or from a day entry)
2. Run `computePatterns()` (same logic as `/api/patterns`)
3. Upsert into `WeeklySnapshot` where `weekNumber` = current week
4. Return the saved snapshot

**GET** - Return all snapshots ordered by weekNumber:
```typescript
const snapshots = await prisma.weeklySnapshot.findMany({
  orderBy: { weekNumber: 'asc' },
});
return snapshots.map(s => ({
  weekNumber: s.weekNumber,
  patterns: JSON.parse(s.patternsJson),
  computedAt: s.computedAt,
}));
```

### Step 3: Auto-snapshot on pattern computation

In the existing `src/app/api/patterns/route.ts`, after computing patterns, automatically save a snapshot for the current week (upsert so it updates if already exists). This way snapshots accumulate naturally as the user visits the Weaknesses page.

To determine the current week number:
```typescript
const today = new Date();
const plan = await prisma.plan.findFirst();
if (plan) {
  const diffMs = today.getTime() - new Date(plan.startDate).getTime();
  const weekNumber = Math.min(12, Math.max(1, Math.ceil(diffMs / (7 * 24 * 60 * 60 * 1000))));
  await prisma.weeklySnapshot.upsert({
    where: { weekNumber },
    create: { weekNumber, patternsJson: JSON.stringify(patterns) },
    update: { patternsJson: JSON.stringify(patterns), computedAt: new Date() },
  });
}
```

### Step 4: Add trend sparklines to the Weaknesses page

In `src/app/weaknesses/page.tsx`:

1. Fetch snapshots alongside patterns:
```typescript
const [snapshots, setSnapshots] = useState<any[]>([]);

useEffect(() => {
  fetch('/api/patterns/snapshot')
    .then(res => res.json())
    .then(data => { if (Array.isArray(data)) setSnapshots(data); })
    .catch(console.error);
}, []);
```

2. For each key metric, extract the trend from snapshots:
```typescript
const endgameTrend = snapshots.map(s => ({
  week: s.weekNumber,
  value: Math.round(s.patterns.phaseAccuracies?.endgame || 0),
}));
```

3. Add small Recharts `LineChart` sparklines (no axes, just the line) next to each stat:
- Phase Accuracy cards: show accuracy trend per phase
- Time Loss Rate card: show trend
- Top Weaknesses section: show a "Progress" subsection if 2+ snapshots exist

Use Recharts `LineChart` with `ResponsiveContainer` (already in the project's dependencies). Minimal sparkline style:
```tsx
<ResponsiveContainer width={80} height={30}>
  <LineChart data={trendData}>
    <Line type="monotone" dataKey="value" stroke="#22c55e" strokeWidth={1.5} dot={false} />
  </LineChart>
</ResponsiveContainer>
```

4. If there are 2+ snapshots, show a trend summary at the top of the page:
```
Trend (last 4 weeks):
Opening: 58% → 62% → 65% → 68% ↑
Middlegame: 55% → 54% → 56% → 55% →
Endgame: 40% → 48% → 52% → 58% ↑↑
```

### Files to modify
- Edit: `prisma/schema.prisma` - add WeeklySnapshot model
- New: `src/app/api/patterns/snapshot/route.ts` - GET/POST for snapshots
- Edit: `src/app/api/patterns/route.ts` - auto-save snapshot on pattern computation
- Edit: `src/app/weaknesses/page.tsx` - fetch snapshots, render sparklines and trend summary

### Verification
1. Visit the Weaknesses page → verify a snapshot is saved for the current week
2. Manually create a second snapshot with different data (or wait a week)
3. Verify sparklines appear next to the phase accuracy bars when 2+ snapshots exist
4. Verify the trend summary correctly shows up/down/stable arrows

---

# Feature 6: Takeaway Spaced Repetition

## Problem

The `Takeaway` model exists in the DB with fields for `content`, `source`, `tags`, `opening`, `mistakeType`, `gameId`, `gameType`. The API route (`src/app/api/takeaways/route.ts`) supports GET (with search/filter) and POST. But:
- There is **no UI** for browsing takeaways
- Takeaways are **never auto-created** from game analysis
- There is **no spaced repetition** to reinforce lessons
- Lessons from game analysis are forgotten within a week

## Implementation

### Step 1: Add spaced repetition fields to the Takeaway model

In `prisma/schema.prisma`, update the Takeaway model:

```prisma
model Takeaway {
  id             String    @id @default(cuid())
  content        String
  source         String    // "rapid", "otb", "puzzle", "analysis"
  tags           String?   // comma-separated
  opening        String?
  mistakeType    String?
  gameId         String?
  gameType       String?   // "rapid" or "otb"
  date           DateTime
  // Spaced repetition fields
  nextReviewDate DateTime? // When this takeaway should next be shown
  interval       Int       @default(1)    // Days until next review
  easeFactor     Float     @default(2.5)  // SM-2 ease factor
  reviewCount    Int       @default(0)    // Times reviewed
  createdAt      DateTime  @default(now())
  updatedAt      DateTime  @updatedAt
}
```

Run `npx prisma db push` and `npx prisma generate`.

### Step 2: Create `src/lib/spaced-repetition.ts`

Simple SM-2-inspired algorithm:

```typescript
export function computeNextReview(
  currentInterval: number,
  easeFactor: number,
  quality: 'easy' | 'hard' | 'forgot'
): { interval: number; easeFactor: number } {
  if (quality === 'forgot') {
    return { interval: 1, easeFactor: Math.max(1.3, easeFactor - 0.2) };
  }
  if (quality === 'hard') {
    return {
      interval: Math.max(1, Math.round(currentInterval * 1.2)),
      easeFactor: Math.max(1.3, easeFactor - 0.1),
    };
  }
  // 'easy'
  const newInterval = currentInterval === 1 ? 3
    : currentInterval === 3 ? 7
    : Math.round(currentInterval * easeFactor);
  return {
    interval: Math.min(30, newInterval), // cap at 30 days
    easeFactor: easeFactor + 0.1,
  };
}
```

### Step 3: Create `GET /api/takeaways/due` endpoint

New file: `src/app/api/takeaways/due/route.ts`

Returns takeaways where `nextReviewDate <= today` OR `nextReviewDate IS NULL` (never reviewed), ordered by date ascending (oldest first), limited to 5.

```typescript
const today = startOfDay(new Date());
const dueTakeaways = await prisma.takeaway.findMany({
  where: {
    OR: [
      { nextReviewDate: { lte: today } },
      { nextReviewDate: null },
    ],
  },
  orderBy: { date: 'asc' },
  take: 5,
});
```

### Step 4: Create `PATCH /api/takeaways/[id]/review` endpoint

New file: `src/app/api/takeaways/[id]/review/route.ts`

Accepts `{ quality: 'easy' | 'hard' | 'forgot' }`. Computes next review date:

```typescript
const { interval, easeFactor } = computeNextReview(
  takeaway.interval, takeaway.easeFactor, quality
);
const nextReviewDate = addDays(new Date(), interval);

await prisma.takeaway.update({
  where: { id },
  data: { interval, easeFactor, nextReviewDate, reviewCount: { increment: 1 } },
});
```

### Step 5: Auto-create takeaways after deep analysis

In `src/app/games/page.tsx`, find the deep analysis flow. After analysis completes and a `suggestedReflection` is generated (look for where `suggestedReflection` is saved via PATCH to `/api/games/rapid/[id]`), extract takeaways:

```typescript
// After analysis is saved successfully:
if (reflection.advice && reflection.advice.length > 0) {
  for (const advice of reflection.advice.slice(0, 2)) { // max 2 takeaways per game
    await fetch('/api/takeaways', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        content: advice,
        source: 'analysis',
        opening: game.opening || null,
        mistakeType: dominantBlunderType || null, // from the analysis result
        gameId: game.id,
        gameType: 'rapid',
        date: new Date().toISOString(),
        nextReviewDate: new Date().toISOString(), // due immediately
      }),
    });
  }
}
```

Check for duplicates before creating: if a takeaway with the same `content` and `gameId` already exists, skip.

### Step 6: Add "Review Takeaways" section to Today page

In `src/app/today/page.tsx`, add a new section between the checklist and the pre-game briefing.

Fetch due takeaways:
```typescript
const [dueTakeaways, setDueTakeaways] = useState<any[]>([]);

useEffect(() => {
  fetch('/api/takeaways/due')
    .then(res => res.json())
    .then(data => { if (Array.isArray(data)) setDueTakeaways(data); })
    .catch(console.error);
}, []);
```

Render a card if there are due takeaways:
```
📝 Review Takeaways (3 due)

"Before every move, ask: is anything undefended?"
Source: Rapid game analysis • Caro-Kann • Hanging pieces
[Got it] [Need practice] [Forgot]

"Budget clock: <90 seconds per move before move 20"
Source: Rapid game analysis • Time management
[Got it] [Need practice] [Forgot]
```

Each button calls `PATCH /api/takeaways/[id]/review` with the appropriate quality, then removes the item from the list.

Use a card with `border-purple-500/30 bg-purple-500/5` styling to match the existing color scheme (purple = reviews).

### Step 7: Create `/takeaways` page for browsing all takeaways

New file: `src/app/takeaways/page.tsx`

A dedicated page showing all takeaways with:
- Search input (filters by content)
- Filter buttons by source: All, Rapid, OTB, Puzzle, Analysis
- Filter by opening (dropdown from distinct openings)
- Each takeaway card shows: content, source badge, opening badge, mistake type badge, date, review status (next review date, review count)
- Manual "Add Takeaway" button with a simple form

Add a navigation link to this page in the nav component (check `src/components/features/` for the nav bar).

### Files to modify
- Edit: `prisma/schema.prisma` - add spaced repetition fields to Takeaway
- New: `src/lib/spaced-repetition.ts` - SM-2 interval computation
- New: `src/app/api/takeaways/due/route.ts` - fetch due takeaways
- New: `src/app/api/takeaways/[id]/review/route.ts` - process review action
- Edit: `src/app/games/page.tsx` - auto-create takeaways after deep analysis
- Edit: `src/app/today/page.tsx` - add "Review Takeaways" section
- New: `src/app/takeaways/page.tsx` - browse/search all takeaways
- Edit: navigation component - add Takeaways link

### Verification
1. Run deep analysis on a game → verify 1-2 takeaways are auto-created in the DB
2. Visit Today page → verify the "Review Takeaways" section shows due takeaways
3. Click "Got it" → verify the takeaway disappears and its `nextReviewDate` is pushed forward (check in Prisma Studio with `npx prisma studio`)
4. Click "Forgot" → verify `interval` resets to 1 and `nextReviewDate` is tomorrow
5. Visit `/takeaways` → verify all takeaways are listed with search and filter working
6. Wait for the next review date → verify the takeaway reappears on the Today page

---

## Recommended Implementation Order

These three features are independent of each other. Implement in any order, but the suggested sequence is:

1. **Feature 4 (Rating Calibration)** - smallest change, modifies only `pattern-engine.ts` + new `rating-brackets.ts` + minor weaknesses page update. 30 min.
2. **Feature 5 (Weakness Trends)** - medium change, new model + snapshot API + sparklines on weaknesses page. 45 min.
3. **Feature 6 (Takeaway Spaced Repetition)** - largest change, schema changes + new API routes + new page + modifications to games and today pages. 60-90 min.

Each can be done in a separate chat session. Feature 6 is the most complex and benefits from a fresh context window.
