# System Patterns

## Architecture Approach

**Pattern**: Server-side rendering with client-side interactivity
**Data Flow**: Client → API Routes → Prisma → SQLite
**State Management**: React hooks (useState, useEffect) - no external state library

## Core Concepts

### 1. Time-Based Structure

The app is built around a **12-week improvement plan** with:
- **Weeks**: 1-12, each with two tactical themes (Mon-Wed, Thu-Sun)
- **Days**: Daily puzzle targets that vary by weekday
- **Games**: Rapid games (Wed/Fri/Sun), OTB games (Tuesday)
- **Reviews**: Week 4, 8, and Final checkpoints

### 2. Database Design

**Hierarchy**: `Plan` → `Week[]` → `DayEntry[]`, `RapidGame[]`, `OTBGame`

**Key Models**:
- `Plan` - Single improvement plan with goals and current stats
- `Week` - 7-day period with tactical themes
- `DayEntry` - Daily puzzle completion record
- `RapidGame` - Online rapid games (Wed/Fri/Sun) with reflection fields
- `OTBGame` - Over-the-board club games (Tuesday, one per week) with reflection fields
- `Review` - Milestone review checkpoints
- `Takeaway` - Searchable insights vault
- `Settings` - User preferences
- `DeadStreak` - Broken streak records (graveyard) ⭐ NEW

**Relationships**:
- One Plan has many Weeks
- One Week has 7 DayEntries, multiple RapidGames, one OTBGame
- Reviews, Takeaways, and DeadStreaks are standalone

### 3. API Route Patterns

**Structure**: `/api/[resource]/route.ts` for collections, `/api/[resource]/[id]/route.ts` for items

**Common endpoints**:
- `GET /api/today` - Aggregated today's data
- `GET /api/stats` - Dashboard statistics
- `GET /api/plan` - Full plan with weeks
- `PATCH /api/plan` - Update plan stats
- `POST /api/games/rapid` - Add rapid game (with reflection)
- `POST /api/games/otb` - Add/update OTB game (with reflection)
- `PATCH /api/days/[id]` - Update day entry
- `GET /api/streaks` - Get all dead streaks ⭐ NEW
- `POST /api/streaks` - Record a dead streak ⭐ NEW

**Pattern**: All mutations return updated data, trigger auto-refresh in UI

### 4. UI Component Patterns

**Cards**: Primary UI building block
```tsx
<Card className="card-hover">
  <CardHeader>
    <CardTitle>Title</CardTitle>
  </CardHeader>
  <CardContent>
    {/* Content */}
  </CardContent>
</Card>
```

**Edit Mode Pattern**:
```tsx
{editing ? (
  <EditMode
    value={temp}
    onChange={setTemp}
    onSave={handleSave}
    onCancel={cancelEdit}
  />
) : (
  <DisplayMode
    value={current}
    onEdit={enterEdit}
  />
)}
```

**Progressive Badge Pattern** ⭐ NEW:
```tsx
const getBadgeLevel = (streak: number) => {
  if (streak >= 30) return 'gold';
  if (streak >= 14) return 'silver';
  if (streak >= 7) return 'bronze';
  return 'none';
};

<StreakBadge streak={streak} showWarning={streakAtRisk} />
```

**Required Field Pattern** ⭐ NEW:
```tsx
<Button
  onClick={handleSave}
  disabled={!requiredField.trim()}
>
  Save
</Button>
```

**Conditional Day Content**: Different UI based on day of week
- Tuesday: OTB game logging
- Wednesday: Rapid game + OTB review
- Friday/Sunday: Rapid game only
- All days: Daily puzzles

### 5. Styling System

**Theme**: Dark mode with semantic color variables
**Component Variants**:
- `card-hover` - Hover effect on cards
- `result-win/loss/draw` - Game result badges
- `heatmap-0` through `heatmap-5` - Activity intensity

**Color Coding**:
- Primary (Green): Puzzles, success states
- Blue: Rapid games, timed activities
- Amber: Club/OTB activities, rankings, Gold badges
- Emerald: Achievements, wins
- Purple: Reviews, analysis
- Red: Losses, warnings
- Orange: Streaks, Bronze badges
- Slate: Silver badges
- Zinc: Graveyard/tombstone elements ⭐ NEW

### 6. Data Fetching Pattern

```tsx
const [data, setData] = useState<Type | null>(null);
const [loading, setLoading] = useState(true);

const fetchData = async () => {
  try {
    const res = await fetch('/api/endpoint');
    const json = await res.json();
    setData(json);
  } catch (error) {
    console.error('Error:', error);
  } finally {
    setLoading(false);
  }
};

useEffect(() => {
  fetchData();
}, []);
```

**Refresh Pattern**: After mutations, call `fetchData()` to refresh UI

### 7. Special Features

**Tilt Guard**: Shows warning modal after 2+ consecutive losses
**Streak Tracking**: Counts consecutive days completing puzzles
**Auto-Celebration**: Confetti when reaching daily puzzle target
**Smart Stats**: Backend auto-updates OTB record, wins vs higher ranked

**Streak Consequence System** ⭐ NEW:
- Progressive badges (Bronze 7+, Silver 14+, Gold 30+)
- Time-based risk warning (after 8 PM if day incomplete)
- Milestone progress display ("X days to next badge")
- Dead streak graveyard with tombstone visualization

**Post-Game Reflection** ⭐ NEW:
- Required reflection field before saving games
- Critical moment tracking
- Categorized loss/win reasons (tactics, time, opening, endgame, opponent_blunder, good_play)

**Automated Sync Loop** ⭐ NEW:
- User triggers sync → `/api/chess-com/sync` fetches PGN archives.
- Multi-parser strategy (pgn-parser with chess.js fallback) ensures robust metadata extraction.
- Automatic week assignment based on game timestamp matches the 12-week schedule.

**Deep Analysis Flow** ⭐ NEW:
- User clicks Zap → Web Worker loads Stockfish.js.
- Frontend iterates through move history, sending FENs to the worker.
- Move-by-move evaluation calculates Centipawn Loss and identifies Critical Moments (swings > 2.0).
- Final accuracy score and "Professional" suggested reflection are generated and saved.

**Stockfish Worker Pattern** ⭐ NEW:
- Logic encapsulated in `useStockfish` hook.
- Communicates with worker via `postMessage` (UCI protocol: `position fen`, `go depth`).
- State-driven evaluation (`isReady`, `evaluating`) provides real-time UI feedback.

### 8. Validation Rules

- OTB games: One per week maximum (enforced by unique constraint)
- Rapid games: Multiple per day allowed
- Puzzles: Can exceed daily target
- Club rank: Minimum value of 1
- Dates: Automatically set to today if not provided
- Game reflection: Required before save (enforced in UI) ⭐ NEW

### 9. Consequence Patterns ⭐ NEW

**Streak Badge Tiers**:
| Days | Badge | Color |
|------|-------|-------|
| 1-6 | None | Orange |
| 7-13 | Bronze | Orange-700 |
| 14-29 | Silver | Slate |
| 30+ | Gold | Amber |

**Risk Warning Trigger**:
```tsx
const streakAtRisk = Boolean(
  currentHour >= 20 &&  // After 8 PM
  streak > 0 &&
  dayEntry &&
  !dayEntry.completed
);
```

**Graveyard Display**:
- Sorted by streak length (longest = most painful)
- Shows start/end dates, optional reason
- Solemn gray styling with R.I.P. marker

## Design Philosophy

1. **Friction-free logging** - Minimal clicks to record progress
2. **Immediate feedback** - Visual updates, confetti, badges
3. **Context-aware UI** - Show only relevant actions for each day
4. **Data integrity** - Backend handles complex stat calculations
5. **Encouraging UX** - Positive reinforcement over criticism
6. **Consequence-driven motivation** - Visible stakes for consistency ⭐ NEW
7. **Forced reflection** - Deeper learning through required analysis ⭐ NEW
