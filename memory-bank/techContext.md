# Tech Context

## Stack

**Framework**: Next.js 14+ (App Router)
**Language**: TypeScript
**Database**: SQLite with Prisma ORM
**UI Library**: React 18+
**Styling**: Tailwind CSS
**Components**: shadcn/ui
**Icons**: lucide-react
**Utilities**: date-fns, canvas-confetti
**Charts**: recharts
**Engine**: Stockfish.js (Web Worker) ⭐ NEW
**Chess Logic**: chess.js, @mliebelt/pgn-parser ⭐ NEW

## Versions

- Node.js: 18+ (check `package.json` for exact versions)
- Next.js: 14.x with App Router
- React: 18.x
- Prisma: 5.x
- TypeScript: 5.x

## Project Structure

```
chess-tracker/
├── prisma/
│   ├── schema.prisma          # Database models (8 models)
│   └── seed.ts                # Database seeding
├── src/
│   ├── app/
│   │   ├── api/               # API routes
│   │   │   ├── days/          # Day entry endpoints
│   │   │   ├── games/         # Rapid & OTB game endpoints
│   │   │   ├── plan/          # Plan endpoints
│   │   │   ├── stats/         # Dashboard stats
│   │   │   ├── streaks/       # Dead streaks API
│   │   │   ├── today/         # Today's aggregated data
│   │   │   └── chess-com/     # Chess.com integration ⭐ NEW
│   │   │       └── sync/      # Background game sync
│   │   ├── page.tsx           # Home (redirects)
│   │   ├── today/             # Main daily view
│   │   ├── dashboard/         # Stats overview
│   │   ├── week/              # Weekly view
│   │   ├── games/             # Game management
│   │   ├── reviews/           # Review checkpoints
│   │   └── settings/          # User settings
│   ├── components/
│   │   ├── ui/                # shadcn components (13)
│   │   ├── StreakBadge.tsx    # Progressive badges ⭐ NEW
│   │   └── StreakGraveyard.tsx # Dead streak display ⭐ NEW
│   ├── lib/
│   │   ├── db.ts              # Prisma client
│   │   └── utils.ts           # cn() helper
│   └── data/
│       └── plan-data.ts       # Plan constants
├── public/                    # Static assets
├── CLAUDE.md                  # Development rules
├── PLAN.md                    # Development roadmap
└── memory-bank/               # Project context
```

## Database Models

```prisma
// Core models
Plan         # Single improvement plan with goals
Week         # 7-day period with themes
DayEntry     # Daily puzzle completion
RapidGame    # Online rapid games (with analysis & reflection)
OTBGame      # OTB club games (with reflection fields)
Review       # Milestone checkpoints
Takeaway     # Searchable insights
Settings     # User preferences (including chessComUsername) ⭐ UPDATED
DeadStreak   # Broken streak records
```

## Key Dependencies

**Core**:
- `next` - Framework
- `react`, `react-dom` - UI
- `@prisma/client` - Database ORM
- `typescript` - Type safety

**UI/Styling**:
- `tailwindcss` - Styling
- `@radix-ui/*` - Headless components (via shadcn)
- `lucide-react` - Icons
- `canvas-confetti` - Celebrations

**Utilities**:
- `date-fns` - Date manipulation
- `recharts` - Data visualization
- `clsx`, `tailwind-merge` - Class utilities
- `zod` - Schema validation

## Custom Components ⭐ NEW

**StreakBadge** (`src/components/StreakBadge.tsx`):
- Props: `streak: number`, `showWarning?: boolean`
- Exports: `StreakBadge`, `StreakMilestone`
- Features: Bronze/Silver/Gold badges, pulse animation on warning

**StreakGraveyard** (`src/components/StreakGraveyard.tsx`):
- Self-contained component that fetches from `/api/streaks`
- Props: `className?: string`
- Features: Tombstone cards, solemn gray styling

## Environment Variables

```env
DATABASE_URL="file:./dev.db"
```

## Dev Commands

- `npm run dev` - Start dev server (port 3000)
- `npm run build` - Build for production
- `npm run ctx` - Show project context
- `npx prisma studio` - Open database GUI
- `npx prisma db push` - Sync schema changes
- `npx prisma generate` - Regenerate Prisma client
- `npx prisma db seed` - Seed database

## API Endpoints

| Endpoint | Method | Description |
|----------|--------|-------------|
| `/api/today` | GET | Today's data (entry, plan, streak, games) |
| `/api/stats` | GET | Dashboard statistics |
| `/api/plan` | GET | Full plan with weeks |
| `/api/plan` | PATCH | Update plan stats |
| `/api/days/[id]` | PATCH | Update day entry |
| `/api/games/rapid` | GET | List rapid games |
| `/api/games/rapid` | POST | Add rapid game (with reflection) |
| `/api/games/otb` | GET | List OTB games |
| `/api/games/otb` | POST | Add/update OTB game (with reflection) |
| `/api/streaks` | POST | Record a dead streak |
| `/api/chess-com/sync` | POST | Sync games from Chess.com ⭐ NEW |
| `/api/games/rapid/[id]` | PATCH | Update game (Deep Analysis) ⭐ NEW |

Both `RapidGame` and `OTBGame` include:
- `criticalMoment: String?` - Key turning point
- `lossReason: String?` - Category (tactics, time, opening, etc.)
- `reflection: String?` - User-written lesson

**Chess.com Specifics** (`RapidGame` only):
- `source`: "chess.com" or "manual"
- `suggestedReflection`: AI-generated insights (dynamic based on termination)
- `accuracy`: 0-100 score from Stockfish
- `blunders/mistakes/inaccuracies`: Engine-derived counts
- `opponentRating`, `timeControl`, `opening`, `chessComUrl`

## Known Issues

- Prisma generate may fail on Windows if dev server is running (file lock)
- Solution: Stop dev server → `npx prisma generate` → restart
- Pre-existing TS error in dashboard.tsx Tooltip formatter (recharts types)
