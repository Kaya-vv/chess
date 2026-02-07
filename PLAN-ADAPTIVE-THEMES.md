# Feature: Adaptive Weekly Themes

## Context

This is a chess improvement tracker app (Next.js 16 + SQLite/Prisma + Stockfish.js). It has a 12-week plan where each week has two tactical themes (themeA for Mon-Wed, themeB for Thu-Sun). Currently, these themes are **hardcoded** in `src/data/plan-data.ts` - every user gets the same curriculum regardless of their actual weaknesses (Week 1: Pins & Forks, Week 2: Discovered Attacks, etc.).

The app already has a sophisticated **pattern engine** (`src/lib/pattern-engine.ts`) that detects player weaknesses from analyzed games:
- `top3Weaknesses` - scored/ranked weakness candidates with evidence and advice
- `blundersByType` - counts of: `hung_piece`, `missed_tactic`, `bad_trade`, `positional`, `time_pressure`
- `weakestPhase` - opening, middlegame, or endgame (with accuracy percentages)
- `phaseAccuracies` - { opening: number, middlegame: number, endgame: number }
- `openingStats` - per-opening win rates and accuracy
- `timeLossRate` - percentage of losses from time trouble
- `accuracyTrend` - improving, declining, or stable

The goal: **replace the static hardcoded themes with dynamically generated themes based on the player's actual weaknesses**, creating a feedback loop where the app prescribes training for what the player actually struggles with.

Two features were already implemented in the previous session:
1. **Pre-Game Briefing** - surfaces pattern data on game days (in `today/page.tsx`)
2. **Configurable Schedule** - puzzle target, game days, openings moved to Settings DB

## Key Files to Understand

### `src/data/plan-data.ts` (the hardcoded themes to replace)
Contains `WEEKS_DATA: WeekData[]` with 12 objects, each having `weekNumber`, `startDate`, `endDate`, `themeA`, `themeB`. Also exports `DAILY_PUZZLE_TARGET`, `RAPID_GAME_DAYS`, `OTB_GAME_DAY`, `OPENINGS`, `DAY_THEME_MAPPING`.

The `DAY_THEME_MAPPING` maps Mon/Tue/Wed → theme A, Thu/Fri/Sat/Sun → theme B.

### `src/lib/pattern-engine.ts` (the detection engine - already built)
Exports `computePatterns(games: GameRecord[], userRating?: number): PlayerPatterns`.

The `computeTop3Weaknesses()` function (line 264) scores candidates across:
- Phase weaknesses (endgame/middlegame/opening accuracy < 65%)
- Time management (timeLossRate > 20%)
- Blunder types (hung_piece or missed_tactic > 30% of total blunders)
- Bad opening choices (< 30% win rate over 5+ games)

Each weakness candidate has: `{ weakness: string, evidence: string, advice: string, score: number }`

### `src/app/api/patterns/route.ts` (existing API)
Already fetches all rapid games, calls `computePatterns()`, and returns the full `PlayerPatterns` object.

### `prisma/schema.prisma` - Week model
```prisma
model Week {
  id             String      @id @default(cuid())
  weekNumber     Int
  startDate      DateTime
  endDate        DateTime
  themeA         String      // Mon-Wed theme
  themeB         String      // Thu-Sun theme
  // ... other fields
  planId         String
  plan           Plan        @relation(...)
  dayEntries     DayEntry[]
  rapidGames     RapidGame[]
  otbGame        OTBGame?
}
```

The `DayEntry` model has a `theme` field (String) that stores the theme text for each day.

### `src/app/today/page.tsx` (displays the current theme)
Shows `Week {dayEntry.week.weekNumber}` and uses `dayEntry.theme` for the checklist label: "Complete 15 {themeName} puzzles".

### `src/app/api/today/route.ts`
Fetches `dayEntry` with `include: { week: true }`, also fetches settings for configurable schedule, and generates the pre-game briefing from patterns.

### `src/app/week/[weekNumber]/page.tsx` (week detail view)
Displays `themeA` and `themeB` for the week, along with daily entries.

### Database seeding
The seed script (check `prisma/seed.ts` or the db:reset script) creates weeks from `WEEKS_DATA` and creates day entries with themes derived from `DAY_THEME_MAPPING`.

## Implementation Plan

### Step 1: Create `src/lib/training-prescriber.ts`

New file that maps `PlayerPatterns` to recommended themes.

```typescript
import type { PlayerPatterns } from './pattern-engine';

export interface PrescribedThemes {
  themeA: string;       // Primary focus (Mon-Wed)
  themeB: string;       // Secondary focus (Thu-Sun)
  rationaleA: string;   // Why this theme was chosen
  rationaleB: string;
  basedOn: string;      // "patterns" or "defaults" (fallback)
}

export function prescribeThemes(patterns: PlayerPatterns): PrescribedThemes
```

**Mapping logic:**

For `themeA` (primary - maps to the #1 weakness):
| Weakness Type | Prescribed Theme |
|---|---|
| `hung_piece` is top blunder type (>30%) | "Piece Safety: Checks, Captures, Threats (CCT)" |
| `missed_tactic` is top blunder type (>30%) | "Tactical Pattern Recognition: Forks, Pins, Skewers" |
| `bad_trade` is top blunder type (>25%) | "Material Evaluation & Exchange Decisions" |
| `time_pressure` is top blunder type (>25%) | "Speed Drills: Rapid Pattern Recognition" |
| `positional` is top blunder type (>25%) | "Positional Understanding: Pawn Structures & Weak Squares" |
| Opening accuracy < 60% | "Opening Preparation: [user's worst opening from openingStats]" |
| Middlegame accuracy < 60% | "Calculation Training: Multi-move Combinations" |
| Endgame accuracy < 60% | "Endgame Technique: King+Pawn, Rook Endings" |
| Fall back to `top3Weaknesses[0]` advice text | Use that directly |

For `themeB` (secondary - maps to #2 weakness or weakest phase):
- Use the second-highest scoring weakness from patterns
- If same category as themeA, go to #3 or use weakest phase

If there aren't enough analyzed games (< 3), fall back to the hardcoded `WEEKS_DATA` themes for the current week.

Include a `rationale` string like: "45% of your blunders are from hanging pieces - this is your biggest area for improvement."

### Step 2: Create API endpoint `GET /api/training/current-week`

New file: `src/app/api/training/current-week/route.ts`

This endpoint:
1. Determines the current week number (from today's date vs plan start date, or from today's dayEntry.week)
2. Fetches the current Week record from DB
3. Fetches all rapid games and computes `PlayerPatterns` via `computePatterns()`
4. Calls `prescribeThemes(patterns)` to get recommended themes
5. Returns: `{ weekNumber, currentThemes: { themeA, themeB }, prescribedThemes: { themeA, themeB, rationaleA, rationaleB }, isAdaptive: boolean }`

The endpoint should NOT auto-update the DB. It computes what the themes SHOULD be. The user (or a separate action) applies them.

### Step 3: Add "Update Themes" action to the Week page

In `src/app/week/[weekNumber]/page.tsx`:
- Fetch prescribed themes from the new API
- If prescribed themes differ from current themes, show a card:
  ```
  Suggested Theme Update
  Based on your last X analyzed games:

  Theme A: "Piece Safety: CCT"
  (Currently: "Pins (absolute and relative)")
  Rationale: 45% of your blunders are from hanging pieces

  Theme B: "Endgame Technique: K+P, Rook Endings"
  (Currently: "Forks (especially knight and queen forks)")
  Rationale: Your endgame accuracy is 52%, lowest of all phases

  [Apply Suggested Themes]  [Keep Current]
  ```
- "Apply" calls `PATCH /api/weeks/[weekNumber]` to update themeA and themeB
- Also update the `DayEntry.theme` for unfilled days in that week

### Step 4: Show theme rationale on the Today page

In `src/app/today/page.tsx`, in the checklist card where it shows `Week {weekNumber} • {dayName}`:
- Add a small subtitle showing WHY this theme was chosen
- Example: Under "Complete 15 Piece Safety puzzles" show in muted text: "Focus area: 45% of your blunders are from hanging pieces"
- This requires the `/api/today` response to include the rationale. Either:
  - Store rationale on the Week model (add `themeARationale` and `themeBRationale` fields to schema)
  - Or compute it on the fly in the today API (already computes patterns for briefing)

### Step 5: Add `PATCH /api/weeks/[weekNumber]` support for theme updates

Check if this route already exists. It should support updating `themeA` and `themeB`. When themes are updated, also update the `theme` field on DayEntry records for that week (for days not yet completed).

### Step 6: Optional - auto-suggest on Today page

On the Today page, if it's Monday (start of a new theme week) and the prescribed themes differ from the stored themes, show a subtle banner:
```
New week suggestion: Based on your recent games, focus on "Piece Safety" this week.
[Apply] [Dismiss]
```

## Important Constraints

- **Don't delete the hardcoded `WEEKS_DATA`** - keep it as fallback for when there aren't enough analyzed games (< 3)
- **Don't auto-apply themes without user action** - always show the suggestion and let the user choose to apply or keep current themes
- The pattern engine needs at least 3 analyzed games to produce meaningful data. Before that threshold, use the default curriculum
- Keep the existing `DAY_THEME_MAPPING` (Mon-Wed = themeA, Thu-Sun = themeB) intact
- The Prisma schema may need new fields: `themeARationale`, `themeBRationale` on the Week model (optional, could also compute on-the-fly)

## Database Changes (if needed)

Optional addition to Week model in `prisma/schema.prisma`:
```prisma
model Week {
  // ... existing fields ...
  themeARationale  String?  // Why this theme was prescribed
  themeBRationale  String?
  isAdaptive       Boolean  @default(false) // Whether themes were auto-prescribed
}
```

Run `npx prisma db push` after changes. Note: on Windows, you may need to stop the dev server first, then run `npx prisma generate` separately due to file lock issues.

## Testing / Verification

1. With < 3 analyzed games: verify the week page shows default hardcoded themes with no suggestion card
2. With 5+ analyzed games: verify the week page shows a "Suggested Theme Update" card with themes that match the player's actual top weaknesses
3. After applying suggested themes: verify the Today page checklist shows the new theme name and the DayEntry.theme fields are updated for the current week
4. After another week of games: verify the prescriber adapts - if the original weakness improved, it should suggest a different theme

## Tech Stack Reference
- Next.js 16.1 with App Router
- TypeScript 5
- SQLite + Prisma 5.22
- React 19 with useState hooks (no Redux)
- shadcn/ui components (Card, Button, Badge, etc.)
- Tailwind CSS with dark theme
- API pattern: `src/app/api/[resource]/route.ts` with GET/POST/PATCH handlers
