# Chess.com Integration Implementation Plan

> **For Claude:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task.

**Goal:** Enable users to import their last 3 months of Chess.com rapid games with automatic metadata extraction (opening, opponent, time control).

**Architecture:** Add Chess.com username to Settings model, extend RapidGame model with import fields, create new `/api/chess-com/sync` endpoint that fetches PGN archives from Chess.com API, parses games, deduplicates, and stores in database. Update Settings and Games pages to display imported games.

**Tech Stack:** Next.js 14, Prisma, SQLite, @mliebelt/pgn-parser, Chess.com Public API

---

## Task 1: Update Database Schema

**Files:**
- Modify: `prisma/schema.prisma`

**Step 1: Add chessComUsername to Settings model**

Add field to Settings model after `passcodeHash`:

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
  chessComUsername      String?
  createdAt             DateTime @default(now())
  updatedAt             DateTime @updatedAt
}
```

**Step 2: Add import fields to RapidGame model**

Add new fields after `result` field in RapidGame model:

```prisma
model RapidGame {
  id              String   @id @default(cuid())
  date            DateTime
  result          String   // "win", "loss", "draw"
  source          String   @default("manual")
  opponentName    String?
  opponentRating  Int?
  timeControl     String?
  opening         String?
  chessComUrl     String?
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

**Step 3: Push schema changes to database**

Run: `npx prisma db push`

Expected output: "Your database is now in sync with your schema."

**Step 4: Regenerate Prisma Client**

Run: `npx prisma generate`

Expected output: "✔ Generated Prisma Client"

**Step 5: Commit schema changes**

```bash
git add prisma/schema.prisma
git commit -m "feat: Add Chess.com integration fields to database schema

- Add chessComUsername to Settings model
- Add source, opponentName, opponentRating, timeControl, opening, chessComUrl to RapidGame
- Enable Chess.com game import with metadata tracking"
```

---

## Task 2: Install PGN Parser Dependency

**Files:**
- Modify: `package.json`

**Step 1: Install @mliebelt/pgn-parser**

Run: `npm install @mliebelt/pgn-parser`

Expected output: "added 1 package"

**Step 2: Verify installation**

Run: `npm list @mliebelt/pgn-parser`

Expected output: Shows package version installed

**Step 3: Commit dependency addition**

```bash
git add package.json package-lock.json
git commit -m "deps: Add @mliebelt/pgn-parser for Chess.com PGN parsing"
```

---

## Task 3: Create Chess.com Sync API Route Structure

**Files:**
- Create: `src/app/api/chess-com/sync/route.ts`

**Step 1: Create directory structure**

Run: `mkdir -p src/app/api/chess-com/sync`

**Step 2: Create route file with basic structure**

Create `src/app/api/chess-com/sync/route.ts`:

```typescript
import { NextResponse } from 'next/server'
import { PrismaClient } from '@prisma/client'

const prisma = new PrismaClient()

export async function POST(req: Request) {
  try {
    const { username } = await req.json()

    // Validate username
    if (!username?.trim()) {
      return NextResponse.json(
        { error: 'Chess.com username required' },
        { status: 400 }
      )
    }

    // Test Chess.com API accessibility
    const testUrl = `https://api.chess.com/pub/player/${username}`
    const testRes = await fetch(testUrl)

    if (!testRes.ok) {
      return NextResponse.json(
        { error: 'Invalid Chess.com username or API unavailable' },
        { status: 404 }
      )
    }

    // Placeholder - will implement import logic next
    return NextResponse.json({
      success: true,
      gamesImported: 0,
      gamesSkipped: 0,
      dateRange: { start: '', end: '' }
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

**Step 3: Test basic endpoint**

Run: `curl -X POST http://localhost:3000/api/chess-com/sync -H "Content-Type: application/json" -d '{"username":"hikaru"}'`

Expected: `{"success":true,"gamesImported":0,"gamesSkipped":0,"dateRange":{"start":"","end":""}}`

**Step 4: Commit API route skeleton**

```bash
git add src/app/api/chess-com/sync/route.ts
git commit -m "feat: Add Chess.com sync API route skeleton

- Create POST /api/chess-com/sync endpoint
- Validate username and test Chess.com API accessibility
- Return success response structure"
```

---

## Task 4: Implement Helper Functions for PGN Parsing

**Files:**
- Modify: `src/app/api/chess-com/sync/route.ts`

**Step 1: Add import for PGN parser**

Add at top of file after other imports:

```typescript
import { parse } from '@mliebelt/pgn-parser'
```

**Step 2: Add helper functions before POST function**

Add these functions before `export async function POST`:

```typescript
// Parse Chess.com date format "2026.02.03" to Date
function parseChessComDate(dateStr: string): Date {
  const [year, month, day] = dateStr.split('.')
  return new Date(parseInt(year), parseInt(month) - 1, parseInt(day))
}

// Map chess result to app format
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

// Get opponent name from PGN headers
function getOpponent(headers: any, username: string): string {
  return headers.White.toLowerCase() === username.toLowerCase()
    ? headers.Black
    : headers.White
}

// Get opponent rating from PGN headers
function getOpponentRating(headers: any, username: string): number {
  const userWasWhite = headers.White.toLowerCase() === username.toLowerCase()
  return parseInt(userWasWhite ? headers.BlackElo : headers.WhiteElo)
}

// Check if game is rapid (10-60 minutes)
function isRapidGame(timeControl: string): boolean {
  if (!timeControl) return false
  const baseTime = parseInt(timeControl.split('+')[0])
  const minutes = baseTime / 60
  return minutes >= 10 && minutes <= 60
}

// Extract game metadata from PGN string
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
```

**Step 3: Commit helper functions**

```bash
git add src/app/api/chess-com/sync/route.ts
git commit -m "feat: Add PGN parsing helper functions

- parseChessComDate: Parse Chess.com date format
- mapResult: Determine win/loss/draw from user perspective
- getOpponent: Extract opponent name from PGN
- getOpponentRating: Extract opponent rating
- isRapidGame: Filter for rapid time controls (10-60 min)
- extractGameMetadata: Main parsing function"
```

---

## Task 5: Implement Game Fetching and Week Assignment

**Files:**
- Modify: `src/app/api/chess-com/sync/route.ts`

**Step 1: Add fetchChessComGames helper function**

Add before POST function:

```typescript
// Fetch games from Chess.com for a specific month
async function fetchChessComGames(
  username: string,
  year: number,
  month: number
): Promise<string | null> {
  const monthStr = month.toString().padStart(2, '0')
  const url = `https://api.chess.com/pub/player/${username}/games/${year}/${monthStr}/pgn`

  try {
    const res = await fetch(url)
    if (!res.ok) return null
    return await res.text()
  } catch (error) {
    console.error(`Failed to fetch games for ${year}-${monthStr}:`, error)
    return null
  }
}
```

**Step 2: Add assignGameToWeek helper function**

Add before POST function:

```typescript
// Assign game to appropriate week in plan
async function assignGameToWeek(gameDate: Date, prisma: PrismaClient): Promise<string> {
  const plan = await prisma.plan.findFirst({
    include: { weeks: true }
  })

  if (!plan) {
    throw new Error('No plan found')
  }

  // Find week that contains this game date
  const matchingWeek = plan.weeks.find(week => {
    const weekStart = new Date(week.startDate)
    const weekEnd = new Date(week.endDate)
    return gameDate >= weekStart && gameDate <= weekEnd
  })

  if (matchingWeek) {
    return matchingWeek.id
  }

  // If game is before plan start, assign to Week 1
  if (gameDate < new Date(plan.startDate)) {
    return plan.weeks.find(w => w.weekNumber === 1)!.id
  }

  // If game is after plan end, assign to Week 12
  if (gameDate > new Date(plan.endDate)) {
    return plan.weeks.find(w => w.weekNumber === 12)!.id
  }

  // Fallback: current week
  const now = new Date()
  const currentWeek = plan.weeks.find(week => {
    const weekStart = new Date(week.startDate)
    const weekEnd = new Date(week.endDate)
    return now >= weekStart && now <= weekEnd
  })

  return currentWeek!.id
}
```

**Step 3: Add isDuplicate helper function**

Add before POST function:

```typescript
// Check if game already imported
async function isDuplicate(
  gameDate: Date,
  opponentName: string,
  result: string,
  prisma: PrismaClient
): Promise<boolean> {
  const existing = await prisma.rapidGame.findFirst({
    where: {
      source: 'chess.com',
      date: gameDate,
      opponentName: opponentName,
      result: result
    }
  })
  return existing !== null
}
```

**Step 4: Commit fetching and assignment functions**

```bash
git add src/app/api/chess-com/sync/route.ts
git commit -m "feat: Add game fetching and week assignment helpers

- fetchChessComGames: Fetch PGN from Chess.com API
- assignGameToWeek: Smart week assignment with fallbacks
- isDuplicate: Prevent duplicate imports by date+opponent+result"
```

---

## Task 6: Implement Main Import Logic

**Files:**
- Modify: `src/app/api/chess-com/sync/route.ts`

**Step 1: Replace placeholder in POST function**

Replace the placeholder comment and return in POST function with:

```typescript
    // Calculate date range (last 3 months)
    const now = new Date()
    const threeMonthsAgo = new Date(now)
    threeMonthsAgo.setMonth(now.getMonth() - 3)

    const startDate = threeMonthsAgo.toISOString().split('T')[0]
    const endDate = now.toISOString().split('T')[0]

    // Generate list of months to fetch
    const monthsToFetch: { year: number; month: number }[] = []
    const currentDate = new Date(threeMonthsAgo)

    while (currentDate <= now) {
      monthsToFetch.push({
        year: currentDate.getFullYear(),
        month: currentDate.getMonth() + 1
      })
      currentDate.setMonth(currentDate.getMonth() + 1)
    }

    let gamesImported = 0
    let gamesSkipped = 0
    const errors: string[] = []

    // Fetch and process games for each month
    for (const { year, month } of monthsToFetch) {
      const pgnData = await fetchChessComGames(username, year, month)

      if (!pgnData) continue

      // Split PGN into individual games
      const games = pgnData.split('\n\n[Event').filter(g => g.trim())

      for (let i = 0; i < games.length; i++) {
        try {
          // Re-add [Event tag if it was removed during split
          let gamePgn = games[i]
          if (!gamePgn.startsWith('[Event')) {
            gamePgn = '[Event' + gamePgn
          }

          // Extract metadata
          const metadata = extractGameMetadata(gamePgn, username)

          // Filter for rapid games only
          if (!metadata.timeControl || !isRapidGame(metadata.timeControl)) {
            continue
          }

          // Check for duplicates
          if (await isDuplicate(metadata.date, metadata.opponentName, metadata.result, prisma)) {
            gamesSkipped++
            continue
          }

          // Assign to appropriate week
          const weekId = await assignGameToWeek(metadata.date, prisma)

          // Create game record
          await prisma.rapidGame.create({
            data: {
              date: metadata.date,
              result: metadata.result,
              source: metadata.source,
              opponentName: metadata.opponentName,
              opponentRating: metadata.opponentRating,
              timeControl: metadata.timeControl,
              opening: metadata.opening,
              chessComUrl: metadata.chessComUrl,
              pgn: metadata.pgn,
              weekId: weekId
            }
          })

          gamesImported++

        } catch (error) {
          console.error('Error processing game:', error)
          errors.push(`Failed to import game from ${year}-${month}`)
        }
      }
    }

    return NextResponse.json({
      success: true,
      gamesImported,
      gamesSkipped,
      dateRange: { start: startDate, end: endDate },
      errors: errors.length > 0 ? errors : undefined
    })
```

**Step 2: Test import with real Chess.com username**

Run dev server: `npm run dev`

Test endpoint (replace with real username):
```bash
curl -X POST http://localhost:3000/api/chess-com/sync \
  -H "Content-Type: application/json" \
  -d '{"username":"hikaru"}'
```

Expected: JSON with `gamesImported` > 0

**Step 3: Verify games in database**

Run: `npx prisma studio`

Navigate to RapidGame table and verify:
- Games have `source: 'chess.com'`
- opponentName, opponentRating, opening, timeControl are populated
- No duplicate games

**Step 4: Commit main import logic**

```bash
git add src/app/api/chess-com/sync/route.ts
git commit -m "feat: Implement Chess.com game import logic

- Calculate 3-month date range
- Fetch PGN archives for each month
- Split PGN into individual games
- Filter for rapid games only (10-60 min)
- Check duplicates and skip if found
- Assign games to appropriate weeks
- Create RapidGame records with metadata
- Return import summary with counts"
```

---

## Task 7: Update Settings API to Handle Chess.com Username

**Files:**
- Modify: `src/app/api/settings/route.ts`

**Step 1: Read current settings route**

Read: `src/app/api/settings/route.ts`

**Step 2: Update PATCH handler to include chessComUsername**

In the PATCH function, ensure `chessComUsername` is included in the update data object.

Find the update call and add `chessComUsername` to the data object:

```typescript
const settings = await prisma.settings.update({
  where: { id: settingsId },
  data: {
    dailyTacticsReminder: body.dailyTacticsReminder,
    rapidGameReminder: body.rapidGameReminder,
    otbReviewReminder: body.otbReviewReminder,
    reminderTime: body.reminderTime,
    theme: body.theme,
    passcodeEnabled: body.passcodeEnabled,
    chessComUsername: body.chessComUsername,
  },
})
```

**Step 3: Test settings update**

Run dev server and test updating username:
```bash
curl -X PATCH http://localhost:3000/api/settings \
  -H "Content-Type: application/json" \
  -d '{"chessComUsername":"testuser"}'
```

Expected: Settings object returned with `chessComUsername: "testuser"`

**Step 4: Commit settings API update**

```bash
git add src/app/api/settings/route.ts
git commit -m "feat: Add Chess.com username to settings API

- Include chessComUsername in PATCH handler
- Enable saving Chess.com username to database"
```

---

## Task 8: Update Settings Page UI

**Files:**
- Modify: `src/app/settings/page.tsx`

**Step 1: Add state variables for Chess.com integration**

After existing state declarations, add:

```typescript
const [chessComUsername, setChessComUsername] = useState('')
const [syncing, setSyncing] = useState(false)
const [syncResult, setSyncResult] = useState<{
  success: boolean
  gamesImported: number
  gamesSkipped: number
  dateRange: { start: string; end: string }
} | null>(null)
const [syncError, setSyncError] = useState<string | null>(null)
```

**Step 2: Load Chess.com username in useEffect**

In the existing `useEffect` that loads settings, add:

```typescript
if (data.chessComUsername) {
  setChessComUsername(data.chessComUsername)
}
```

**Step 3: Add handleSync function**

Add before the return statement:

```typescript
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

const handleSaveUsername = async () => {
  await fetch('/api/settings', {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ chessComUsername })
  })
}
```

**Step 4: Add Chess.com Integration section to UI**

Add this Card after the existing settings sections (before the closing div):

```typescript
<Card>
  <CardHeader>
    <CardTitle>Chess.com Integration</CardTitle>
  </CardHeader>
  <CardContent className="space-y-4">
    <div>
      <label className="text-sm font-medium">Chess.com Username</label>
      <div className="flex gap-2 mt-1">
        <Input
          value={chessComUsername}
          onChange={(e) => setChessComUsername(e.target.value)}
          onBlur={handleSaveUsername}
          placeholder="your-username"
        />
      </div>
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

**Step 5: Add missing imports**

At the top of the file, ensure these imports exist:

```typescript
import { Loader2, CheckCircle2, AlertCircle } from 'lucide-react'
import { Alert, AlertDescription } from '@/components/ui/alert'
```

**Step 6: Test Settings page**

Run dev server and navigate to `/settings`:
- Enter a Chess.com username
- Click blur to save
- Click "Sync Chess.com Games"
- Verify success message appears

**Step 7: Commit Settings page updates**

```bash
git add src/app/settings/page.tsx
git commit -m "feat: Add Chess.com integration UI to Settings page

- Add Chess.com username input field
- Add sync button with loading state
- Display sync results (games imported/skipped)
- Show error messages for failed syncs
- Auto-save username on blur"
```

---

## Task 9: Update Games Page to Display Imported Games

**Files:**
- Modify: `src/app/games/page.tsx`

**Step 1: Read current games page**

Read: `src/app/games/page.tsx`

**Step 2: Update game card to show Chess.com badge and metadata**

Find the game card rendering section and update it to include:

```typescript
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
      <Badge className={
        game.result === 'win' ? 'result-win' :
        game.result === 'loss' ? 'result-loss' :
        'bg-gray-500'
      }>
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

**Step 3: Add missing imports**

Ensure these imports are present:

```typescript
import { Globe, ExternalLink } from 'lucide-react'
import { Badge } from '@/components/ui/badge'
import { format } from 'date-fns'
```

**Step 4: Test Games page**

Navigate to `/games`:
- Verify Chess.com games show blue badge
- Verify opponent name and rating display
- Verify opening name displays
- Verify time control displays
- Verify Chess.com link works
- Verify reflection warning shows for games without reflection

**Step 5: Commit Games page updates**

```bash
git add src/app/games/page.tsx
git commit -m "feat: Add Chess.com game display to Games page

- Show Chess.com badge for imported games
- Display opponent name and rating
- Show opening name from ECO code
- Display time control
- Add Chess.com game link
- Show reflection warning for incomplete games
- Maintain manual game display"
```

---

## Task 10: Update Memory Bank Documentation

**Files:**
- Modify: `memory-bank/activeContext.md`
- Modify: `memory-bank/progress.md`
- Modify: `memory-bank/techContext.md`

**Step 1: Update activeContext.md**

Replace "Last Updated" date and "Just Completed" section:

```markdown
**Last Updated**: 2026-02-04

## Current State

✅ **Just Completed**: Chess.com Integration Phase 1

**What Changed**:

### Chess.com Game Import System
**Feature**: Automatic import of last 3 months of Chess.com rapid games
**Implementation**:
- Extended Settings model with `chessComUsername` field
- Extended RapidGame model with import tracking fields (source, opponentName, opponentRating, timeControl, opening, chessComUrl)
- Created `/api/chess-com/sync` endpoint that fetches PGN archives, parses games, filters for rapid only, deduplicates, and stores in database
- Updated Settings page with Chess.com username input and sync button
- Updated Games page to display imported games with blue badge and metadata
- Opening names extracted from PGN ECO headers
- Smart week assignment with fallbacks for games outside plan dates

**Files Modified**:
- `prisma/schema.prisma` - Added Chess.com fields
- `src/app/api/chess-com/sync/route.ts` - New sync endpoint
- `src/app/api/settings/route.ts` - Handle username saves
- `src/app/settings/page.tsx` - Chess.com integration UI
- `src/app/games/page.tsx` - Display imported games
```

**Step 2: Update progress.md**

In the "Fully Implemented" section, add new entry:

```markdown
**Chess.com Integration** (Phase 1) ⭐ NEW:
- [x] Database schema extensions (Settings, RapidGame)
- [x] Chess.com sync API endpoint
- [x] PGN parsing with @mliebelt/pgn-parser
- [x] Game metadata extraction (opening, opponent, time control)
- [x] Rapid game filtering (10-60 min)
- [x] Duplicate detection and prevention
- [x] Week assignment for imported games
- [x] Settings page UI with sync button
- [x] Games page badges and metadata display
- [x] Chess.com game links
```

And update the "Not Implemented" section by moving this to the bottom:

```markdown
**Chess.com Integration** (Phase 2 - Future):
- [ ] Auto-sync daily at midnight
- [ ] Stockfish analysis for critical moments
- [ ] Auto-generated reflection suggestions
- [ ] Import from Lichess
- [ ] Import older games (beyond 3 months)
```

**Step 3: Update techContext.md**

Add to "Custom Components" section:

```markdown
**Chess.com Integration** (`src/app/api/chess-com/sync/route.ts`):
- POST endpoint for manual game import
- Fetches last 3 months of PGN archives from Chess.com
- Parses games with @mliebelt/pgn-parser
- Filters for rapid games (10-60 min)
- Deduplicates by date + opponent + result
- Extracts metadata: opening (ECO), opponent, time control
```

Add to "Dependencies" section:

```markdown
**PGN Parsing**:
- `@mliebelt/pgn-parser` - Parse Chess.com PGN files
```

**Step 4: Commit memory bank updates**

```bash
git add memory-bank/activeContext.md memory-bank/progress.md memory-bank/techContext.md
git commit -m "docs: Update memory bank for Chess.com integration

- activeContext: Document Phase 1 completion
- progress: Add Chess.com integration to completed features
- techContext: Document new API endpoint and dependencies"
```

---

## Task 11: Final Testing and Verification

**Step 1: Test complete user flow**

1. Start dev server: `npm run dev`
2. Navigate to Settings page
3. Enter your Chess.com username
4. Click "Sync Chess.com Games"
5. Wait for sync to complete
6. Verify success message shows games imported
7. Navigate to Games page
8. Verify imported games show with blue Chess.com badge
9. Verify opponent names, ratings, openings, time controls display
10. Click "View on Chess.com" link - verify it opens correct game
11. Verify manual games still display correctly (no badge)

**Step 2: Test edge cases**

1. Test with invalid username - verify error message
2. Test syncing twice - verify duplicates are skipped
3. Test with username that has no rapid games - verify 0 imported
4. Verify games assigned to correct weeks

**Step 3: Verify database integrity**

Run: `npx prisma studio`

Check:
- Settings table has `chessComUsername` populated
- RapidGame table has both manual and chess.com source games
- All chess.com games have opponentName, opening, timeControl populated
- No duplicate games exist

**Step 4: Run build to check for TypeScript errors**

Run: `npm run build`

Expected: May show pre-existing dashboard.tsx error (known issue), but no new errors

---

## Task 12: Create Final Commit and Summary

**Step 1: Review all changes**

Run: `git log --oneline feature/chess-com-integration ^main`

Verify all commits are present:
- Database schema changes
- Dependency installation
- API route creation
- Helper functions
- Main import logic
- Settings API update
- Settings page UI
- Games page UI
- Memory bank updates

**Step 2: Test one final time**

Complete end-to-end test of importing games from Chess.com

**Step 3: Push branch**

Run: `git push -u origin feature/chess-com-integration`

**Step 4: Document completion**

Create summary of what was built:

```
Chess.com Integration Phase 1 - Complete

✅ Implemented Features:
- Import last 3 months of Chess.com rapid games
- Automatic metadata extraction (opening, opponent, time control)
- Manual sync button in Settings
- Visual distinction for imported games (blue badge)
- Duplicate prevention
- Chess.com game links
- Smart week assignment

📊 Stats:
- 5 new database fields
- 1 new API endpoint
- 10+ helper functions
- 2 page UI updates
- Full PGN parsing with opening detection

🎯 Ready for Phase 2:
- Foundation in place for Stockfish analysis
- All game data captured and structured
- User can now import and review games easily

🧪 Testing Checklist (from design doc):
✅ Settings page saves Chess.com username
✅ Sync button triggers API call correctly
✅ Invalid username shows error message
✅ Valid username imports games successfully
✅ Duplicate games are skipped
✅ Imported games show in Games page with blue badge
✅ Opening names display correctly
✅ Chess.com links work
✅ Games assigned to correct weeks
✅ Rapid-only filter works (no bullet/blitz imported)
✅ Reflection warning shows for games without reflection
✅ Manual games still work (source: 'manual')
```

---

## Next Steps (After Plan Complete)

Use @superpowers:finishing-a-development-branch to:
1. Review implementation against design
2. Decide on merge strategy (PR vs direct merge)
3. Clean up worktree
4. Update main branch documentation

