# System Patterns

## Architecture

**Pattern**: Server-side rendering with client-side interactivity
**Data Flow**: Client → API Routes → Prisma → SQLite
**State Management**: React hooks (useState, useEffect) - no external state library

## Core Concepts

### 1. Time-Based Structure

12-week improvement plan with:
- **Weeks**: 1-12, each with two tactical themes (themeA: Mon-Wed, themeB: Thu-Sun)
- **Days**: Daily puzzle targets (configurable via Settings DB, default 15)
- **Games**: Rapid games (configurable days, default Wed/Fri/Sun), OTB games (configurable, default Tue)
- **Reviews**: Week 4, 8, and Final checkpoints

### 2. Database Design

**Hierarchy**: `Plan` → `Week[]` → `DayEntry[]`, `RapidGame[]`, `OTBGame`
**Standalone**: Review, Takeaway, DeadStreak, Settings

Key relationships:
- One Plan → many Weeks
- One Week → 7 DayEntries, multiple RapidGames, one OTBGame
- Week has adaptive theme fields (`themeARationale`, `themeBRationale`, `isAdaptive`)
- Settings stores configurable schedule (`dailyPuzzleTarget`, `rapidGameDays`, `otbGameDay`, `openingRepertoire`)

### 3. API Route Patterns

**Structure**: `/api/[resource]/route.ts` for collections, `/api/[resource]/[id]/route.ts` for items
**Pattern**: All mutations return updated data, trigger `fetchData()` in UI

### 4. Analysis Architecture

Six libraries work together for personalized analysis:

```
Games (RapidGame with PGN)
  → Stockfish.js (Web Worker, move-by-move eval)
  → blunder-classifier.ts (5 blunder types)
  → pgn-utils.ts (clock data, phase detection)
  → reflection-generator.ts (structured feedback per game)
  → pattern-engine.ts (cross-game pattern detection)
  → pre-game-briefing.ts (surfaces patterns before games)
  → training-prescriber.ts (maps weaknesses to weekly themes)
```

**Pattern Engine** (`computePatterns()`):
Returns `PlayerPatterns` with: `openingStats`, `weakestPhase`, `phaseAccuracies`, `blundersByType`, `blundersByPhase`, `timeLossRate`, `avgTimeTroubleMove`, `performanceByRatingDiff`, `accuracyTrend`, `overallAvgAccuracy`, `top3Weaknesses`

**Pre-Game Briefing** (`generateBriefing()`):
Takes `PlayerPatterns` + last game's advice → returns up to 4 prioritized items (focus area, opening alert, time management, weak phase, last game lesson, trend alert). Shown on game days, requires 3+ analyzed games.

**Training Prescriber** (`prescribeThemes()`):
Takes `PlayerPatterns` → returns `PrescribedThemes` with themeA, themeB, and rationale. Maps blunder types and phase weaknesses to specific training themes. User chooses to apply or keep current themes.

### 5. Personalization Flow

```
Detect (pattern-engine) → Prescribe (training-prescriber, pre-game-briefing) → [Train] → Re-detect
```

Key design decisions:
- **Never auto-apply** adaptive themes - always suggest, user clicks Apply/Keep
- **Configurable schedule** stored in Settings DB, `plan-data.ts` kept as fallback
- **Briefing only on game days** - don't clutter non-game days
- **Minimum threshold**: 3 analyzed games before showing personalized data
- **Falls back to defaults** when insufficient data

### 6. UI Component Patterns

**Cards**: Primary building block (shadcn/ui Card)
**Edit Mode**: Toggle between display/edit with temp state
**Progressive Badges**: Bronze 7+ / Silver 14+ / Gold 30+ streak days
**Required Fields**: Save button disabled until fields filled
**Conditional Day Content**: UI adapts based on day of week (now DB-driven)

### 7. Styling System

**Theme**: Dark mode with semantic color variables

| Color | Usage |
|-------|-------|
| Green/Primary | Puzzles, success |
| Blue | Rapid games, timed activities |
| Amber | Club/OTB, Gold badges |
| Emerald | Achievements, wins |
| Purple | Reviews, analysis |
| Rose/Red | Losses, warnings, #1 weakness |
| Orange | Streaks, Bronze badges |
| Slate | Silver badges |
| Cyan | Pre-game briefing, adaptive themes |
| Zinc | Graveyard elements |

### 8. Data Fetching Pattern

```tsx
const [data, setData] = useState<Type | null>(null);
const [loading, setLoading] = useState(true);
useEffect(() => { fetch('/api/...').then(...).finally(() => setLoading(false)); }, []);
```

Refresh pattern: After mutations, call `fetchData()` to re-render.

### 9. Special Features

- **Tilt Guard**: Warning modal after 2+ consecutive losses
- **Auto-Celebration**: Confetti on reaching daily puzzle target
- **Streak Consequences**: Progressive badges, risk warnings, graveyard tombstones
- **Post-Game Reflection**: Required before save, categorized loss/win reasons
- **Chess.com Sync**: Multi-parser PGN import with auto week assignment
- **Deep Analysis**: Stockfish Web Worker, accuracy scoring, critical moment detection
- **Pre-Game Briefing**: Pattern-derived advice shown before game sessions
- **Adaptive Themes**: Weakness-driven weekly themes with suggest/apply workflow
- **Configurable Schedule**: Puzzle target, game days, OTB day, openings all user-settable

### 10. Validation Rules

- OTB games: One per week maximum (unique constraint on weekId)
- Rapid games: Multiple per day allowed
- Puzzles: Can exceed daily target
- Club rank: Minimum value of 1
- Game reflection: Required before save (UI-enforced)
- Adaptive themes: Only suggested when 3+ analyzed games exist

## Design Philosophy

1. **Friction-free logging** - Minimal clicks to record progress
2. **Immediate feedback** - Visual updates, confetti, badges
3. **Context-aware UI** - Show only relevant actions for each day
4. **Data integrity** - Backend handles complex stat calculations
5. **Encouraging UX** - Positive reinforcement over criticism
6. **Consequence-driven motivation** - Visible stakes for consistency
7. **Forced reflection** - Deeper learning through required analysis
8. **Detect → Prescribe → Train loop** - Personalized coaching, not just tracking
9. **Suggest, don't force** - Adaptive features recommend, user decides
