# Chess.com Integration Design - Phase 1

**Date:** 2026-02-04
**Feature:** Chess.com API integration with basic game analysis
**Scope:** Import games + basic metadata extraction (opening, opponent, time control)

---

## Overview

Enable users to automatically import their Chess.com games into the app, eliminating manual game entry and providing a foundation for future analysis features.

## Design Decisions

### 1. Import Scope
- **Last 3 months only** - Faster initial sync, focuses on recent games
- Can expand to "Import older games" feature later

### 2. Game Storage Strategy
- **Keep imported and manual games separate**
- Add `source: 'manual' | 'chess.com'` field to distinguish
- Both types shown in Games page with visual badges
- Allows manual logging of non-Chess.com games (Lichess, other platforms)

### 3. Username Storage
- **Settings table** - Add `chessComUsername: String?` field
- Single username per app instance
- Can expand to multiple accounts later if needed

### 4. Sync Mechanism
- **Manual sync button only** (Phase 1)
- User clicks "Sync Chess.com Games" in Settings
- No background jobs or auto-sync yet
- Simple, predictable, easy to test

### 5. Auto-Generated Data
- **Basic metadata only**
- Auto-populate: date, result, opponent name/rating, opening (ECO), time control, PGN, Chess.com URL
- Leave blank: reflection, criticalMoment, lossReason
- Preserves existing forced-reflection workflow

### 6. Opening Detection
- **Use PGN ECO headers**
- Chess.com provides ECO codes in PGN headers (e.g., "B20: Sicilian Defense")
- Zero computation needed - just parse existing data
- Immediate value for filtering/analysis

### 7. Duplicate Prevention
- **Deduplicate by date + opponent name + result**
- Check before importing each game
- Skip if match found
- Simple and effective for Phase 1

### 8. Time Control Filtering
- **Rapid only (10-60 minutes)**
- Matches app's focus on improvement through rapid games
- Filters out bullet/blitz (less educational)
- User plays 15+10, which fits perfectly

---

## Database Schema Changes

### Settings Model
```prisma
model Settings {
  id                    String   @id @default(cuid())
  dailyTacticsReminder  Boolean  @default(true)
  rapidGameReminder     Boolean  @default(true)
  otbReviewReminder     Boolean  @default(true)
  reminderTime          String   @default("09:00")
  theme                 String   @default("dark")
  passcodeEnabled       Boolean  @default(false)
  passcodeHash          String?
  chessComUsername      String?  // NEW FIELD
  createdAt             DateTime @default(now())
  updatedAt             DateTime @updatedAt
}
```

### RapidGame Model Extensions
```prisma
model RapidGame {
  id              String   @id @default(cuid())
  date            DateTime
  result          String   // "win", "loss", "draw"

  // NEW FIELDS FOR IMPORTS
  source          String   @default("manual") // "manual" | "chess.com"
  opponentName    String?  // Chess.com username
  opponentRating  Int?     // Their rating at time of game
  timeControl     String?  // e.g., "15+10", "10+0"
  opening         String?  // From ECO header: "B20: Sicilian Defense"
  chessComUrl     String?  // Link to game on Chess.com

  // EXISTING FIELDS (unchanged)
  keyTakeaway     String?
  pgn             String?
  link            String?
  analyzed        Boolean  @default(false)
  criticalMoment  String?
  lossReason      String?
  reflection      String?
  weekId          String
  week            Week     @relation(fields: [weekId], references: [id], onDelete: Cascade)
  createdAt       DateTime @default(now())
  updatedAt       DateTime @updatedAt
}
```

---

## API Architecture

### New Endpoint: `/api/chess-com/sync`

**POST /api/chess-com/sync**

**Request:**
```typescript
{
  username: string  // Chess.com username from Settings
}
```

**Response:**
```typescript
{
  success: boolean
  gamesImported: number
  gamesSkipped: number  // Duplicates
  dateRange: { start: string, end: string }
  errors?: string[]
}
```

**Flow:**
1. Validate username exists and is valid
2. Calculate date range (today - 3 months)
3. Fetch monthly PGN archives from Chess.com API
4. Parse each PGN file
5. Filter for rapid games only (10-60 min)
6. For each game:
   - Check if duplicate exists (date + opponent + result)
   - If new: extract metadata, assign to week, create RapidGame
   - If duplicate: skip and increment counter
7. Return summary statistics

**Helper Functions:**

```typescript
// Fetch games from Chess.com for a specific month
async function fetchChessComGames(
  username: string,
  year: number,
  month: number
): Promise<string | null>

// Parse PGN and extract metadata
function extractGameMetadata(
  pgnString: string,
  username: string
): GameMetadata

// Check if game is rapid (10-60 min)
function isRapidGame(timeControl: string): boolean

// Check for duplicate
async function isDuplicate(
  gameDate: Date,
  opponentName: string,
  result: string,
  prisma: PrismaClient
): Promise<boolean>

// Assign game to appropriate week
async function assignGameToWeek(
  gameDate: Date,
  prisma: PrismaClient
): Promise<string>
```

---

## PGN Parsing & Data Extraction

### Dependencies
```bash
npm install @mliebelt/pgn-parser
```

### Parsing Logic
```typescript
import { parse } from '@mliebelt/pgn-parser'

function extractGameMetadata(pgnString: string, username: string) {
  const parsed = parse(pgnString, { startRule: 'game' })
  const headers = parsed.tags

  return {
    date: parseChessComDate(headers.Date),
    result: mapResult(headers, username),
    opponentName: getOpponent(headers, username),
    opponentRating: getOpponentRating(headers, username),
    timeControl: headers.TimeControl,
    opening: headers.ECO ? `${headers.ECO}: ${headers.Opening}` : null,
    chessComUrl: headers.Link,
    pgn: pgnString,
    source: 'chess.com' as const
  }
}

function parseChessComDate(dateStr: string): Date {
  // "2026.02.03" -> Date object
  const [year, month, day] = dateStr.split('.')
  return new Date(parseInt(year), parseInt(month) - 1, parseInt(day))
}

function mapResult(headers: any, username: string): 'win' | 'loss' | 'draw' {
  if (headers.Result === '1/2-1/2') return 'draw'
  const userWasWhite = headers.White.toLowerCase() === username.toLowerCase()
  const whiteWon = headers.Result === '1-0'
  if (userWasWhite) {
    return whiteWon ? 'win' : 'loss'
  } else {
    return whiteWon ? 'loss' : 'win'
  }
}

function getOpponent(headers: any, username: string): string {
  return headers.White.toLowerCase() === username.toLowerCase()
    ? headers.Black
    : headers.White
}

function getOpponentRating(headers: any, username: string): number {
  const userWasWhite = headers.White.toLowerCase() === username.toLowerCase()
  return parseInt(userWasWhite ? headers.BlackElo : headers.WhiteElo)
}

function isRapidGame(timeControl: string): boolean {
  const baseTime = parseInt(timeControl.split('+')[0])
  const minutes = baseTime / 60
  return minutes >= 10 && minutes <= 60
}
```

---

## Week Assignment Strategy

Imported games from past 3 months may fall outside current 12-week plan period.

```typescript
async function assignGameToWeek(gameDate: Date, prisma: PrismaClient) {
  const plan = await prisma.plan.findFirst({
    include: { weeks: true }
  })

  // Find week that contains this game date
  const matchingWeek = plan.weeks.find(week =>
    gameDate >= week.startDate && gameDate <= week.endDate
  )

  if (matchingWeek) {
    return matchingWeek.id
  }

  // If game is before plan start, assign to Week 1
  if (gameDate < plan.startDate) {
    return plan.weeks.find(w => w.weekNumber === 1)!.id
  }

  // If game is after plan end, assign to Week 12
  if (gameDate > plan.endDate) {
    return plan.weeks.find(w => w.weekNumber === 12)!.id
  }

  // Fallback: current week
  const now = new Date()
  const currentWeek = plan.weeks.find(week =>
    now >= week.startDate && now <= week.endDate
  )
  return currentWeek!.id
}
```

---

## UI Changes

### Settings Page (`src/app/settings/page.tsx`)

Add new "Chess.com Integration" section:

```tsx
<Card>
  <CardHeader>
    <CardTitle>Chess.com Integration</CardTitle>
  </CardHeader>
  <CardContent className="space-y-4">
    <div>
      <label className="text-sm font-medium">Chess.com Username</label>
      <Input
        value={chessComUsername}
        onChange={(e) => setChessComUsername(e.target.value)}
        placeholder="your-username"
        className="mt-1"
      />
    </div>

    {chessComUsername && (
      <Button
        onClick={handleSync}
        disabled={syncing}
        className="w-full"
      >
        {syncing ? (
          <>
            <Loader2 className="mr-2 h-4 w-4 animate-spin" />
            Syncing...
          </>
        ) : (
          'Sync Chess.com Games'
        )}
      </Button>
    )}

    {syncResult && (
      <Alert>
        <CheckCircle2 className="h-4 w-4" />
        <AlertDescription>
          Imported {syncResult.gamesImported} games
          {syncResult.gamesSkipped > 0 &&
            ` (${syncResult.gamesSkipped} duplicates skipped)`}
        </AlertDescription>
      </Alert>
    )}

    {syncError && (
      <Alert variant="destructive">
        <AlertCircle className="h-4 w-4" />
        <AlertDescription>{syncError}</AlertDescription>
      </Alert>
    )}
  </CardContent>
</Card>
```

**State management:**
```typescript
const [chessComUsername, setChessComUsername] = useState('')
const [syncing, setSyncing] = useState(false)
const [syncResult, setSyncResult] = useState<SyncResult | null>(null)
const [syncError, setSyncError] = useState<string | null>(null)

const handleSync = async () => {
  setSyncing(true)
  setSyncError(null)
  setSyncResult(null)

  try {
    const res = await fetch('/api/chess-com/sync', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ username: chessComUsername })
    })

    const result = await res.json()

    if (!res.ok) {
      setSyncError(result.error || 'Sync failed')
    } else {
      setSyncResult(result)
    }
  } catch (error) {
    setSyncError('Network error. Please try again.')
  } finally {
    setSyncing(false)
  }
}
```

### Games Page (`src/app/games/page.tsx`)

Show imported games with visual indicators:

```tsx
<Card className="card-hover">
  <CardContent className="p-4">
    {/* Source badge */}
    <div className="flex gap-2 mb-2">
      {game.source === 'chess.com' && (
        <Badge variant="outline" className="text-blue-400 border-blue-400">
          <Globe className="w-3 h-3 mr-1" />
          Chess.com
        </Badge>
      )}
      <Badge className={game.result === 'win' ? 'result-win' : game.result === 'loss' ? 'result-loss' : 'bg-gray-500'}>
        {game.result.toUpperCase()}
      </Badge>
    </div>

    {/* Game info */}
    <div className="space-y-1">
      <div className="text-sm">
        {format(new Date(game.date), 'MMM d, yyyy')}
      </div>

      {game.opponentName && (
        <div className="text-sm">
          vs <span className="font-medium">{game.opponentName}</span>
          {game.opponentRating && ` (${game.opponentRating})`}
        </div>
      )}

      {game.opening && (
        <div className="text-sm text-muted-foreground">
          {game.opening}
        </div>
      )}

      {game.timeControl && (
        <div className="text-xs text-muted-foreground">
          {game.timeControl}
        </div>
      )}

      {game.chessComUrl && (
        <a
          href={game.chessComUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="text-blue-400 hover:underline text-xs inline-flex items-center gap-1"
        >
          View on Chess.com
          <ExternalLink className="w-3 h-3" />
        </a>
      )}
    </div>

    {/* Reflection status */}
    {!game.reflection && game.source === 'chess.com' && (
      <div className="mt-3 p-2 bg-amber-400/10 rounded text-amber-400 text-xs">
        ⚠️ Add reflection to complete analysis
      </div>
    )}

    {game.reflection && (
      <div className="mt-3 p-2 bg-muted rounded text-sm">
        <div className="font-medium mb-1">Reflection:</div>
        <div className="text-muted-foreground">{game.reflection}</div>
      </div>
    )}
  </CardContent>
</Card>
```

---

## Error Handling

### API Route Error Scenarios

```typescript
export async function POST(req: Request) {
  try {
    const { username } = await req.json()

    // 1. Validate username
    if (!username?.trim()) {
      return NextResponse.json(
        { error: 'Chess.com username required' },
        { status: 400 }
      )
    }

    // 2. Test Chess.com API accessibility
    const testUrl = `https://api.chess.com/pub/player/${username}`
    const testRes = await fetch(testUrl)

    if (!testRes.ok) {
      return NextResponse.json(
        { error: 'Invalid Chess.com username or API unavailable' },
        { status: 404 }
      )
    }

    // 3. Import games with error tracking
    const errors: string[] = []
    let gamesImported = 0
    let gamesSkipped = 0

    // ... import logic with try/catch per game ...

    return NextResponse.json({
      success: true,
      gamesImported,
      gamesSkipped,
      dateRange: { start: startDate, end: endDate },
      errors: errors.length > 0 ? errors : undefined
    })

  } catch (error) {
    console.error('Chess.com sync error:', error)
    return NextResponse.json(
      { error: 'Failed to sync games. Please try again.' },
      { status: 500 }
    )
  }
}
```

---

## Implementation Flow

1. **User enters Chess.com username** in Settings → Save to `Settings.chessComUsername`
2. **User clicks "Sync Chess.com Games"** → POST to `/api/chess-com/sync`
3. **Backend:**
   - Validates username with Chess.com API
   - Calculates last 3 months date range
   - Fetches PGN archives for each month
   - Parses each game's PGN
   - Filters for rapid games (10-60 min)
   - Checks for duplicates
   - Creates RapidGame records with `source: 'chess.com'`
4. **Returns summary** → UI displays: "Imported 23 games (5 duplicates skipped)"
5. **User reviews** imported games on Games page
6. **User adds reflections** manually to complete analysis

---

## Future Enhancements (Phase 2+)

- Auto-sync daily at midnight
- Stockfish analysis for critical moments and blunders
- Auto-generated reflection suggestions
- Opening repertoire tracking
- Import from Lichess
- Import older games (beyond 3 months)
- Edit/delete imported games

---

## Testing Checklist

- [ ] Settings page saves Chess.com username
- [ ] Sync button triggers API call correctly
- [ ] Invalid username shows error message
- [ ] Valid username imports games successfully
- [ ] Duplicate games are skipped
- [ ] Imported games show in Games page with blue badge
- [ ] Opening names display correctly
- [ ] Chess.com links work
- [ ] Games assigned to correct weeks
- [ ] Rapid-only filter works (no bullet/blitz imported)
- [ ] Reflection warning shows for games without reflection
- [ ] Manual games still work (source: 'manual')

---

## Success Metrics

- Zero manual game entry needed for Chess.com players
- Clear visual distinction between imported and manual games
- Opening data available for all imported games
- User can add reflections to imported games
- Solid foundation for Phase 2 (Stockfish analysis)
