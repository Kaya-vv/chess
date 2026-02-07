# Tech Context

## Stack

| Layer | Technology | Version |
|-------|-----------|---------|
| Framework | Next.js (App Router) | 16.1 |
| Language | TypeScript | 5 |
| Database | SQLite + Prisma ORM | Prisma 5.22 |
| UI | React | 19 |
| Styling | Tailwind CSS | 4 |
| Components | shadcn/ui (13 components) | - |
| Icons | lucide-react | - |
| Charts | Recharts | 3.7 |
| Validation | Zod + React Hook Form | 4.3 / 7.71 |
| Utilities | date-fns, canvas-confetti | 4.1 |
| Chess Engine | stockfish.js (Web Worker) | 10.0.2 |
| Chess Logic | chess.js, @mliebelt/pgn-parser | 1.4.0 / 1.4.19 |
| Board UI | react-chessboard | 5.8.6 |

## Project Structure

```
chess-tracker/
├── prisma/
│   ├── schema.prisma          # 9 database models
│   ├── seed.ts                # Database seeding
│   └── dev.db                 # SQLite database
├── src/
│   ├── app/
│   │   ├── api/               # 14+ API endpoints
│   │   │   ├── today/         # Aggregated data + briefing + schedule
│   │   │   ├── patterns/      # Player pattern computation
│   │   │   ├── training/      # Adaptive theme prescription
│   │   │   ├── stats/         # Dashboard aggregation
│   │   │   ├── games/         # Rapid & OTB CRUD + deep analysis
│   │   │   ├── chess-com/sync # Chess.com game import
│   │   │   ├── days/[id]/     # Day entry updates
│   │   │   ├── plan/          # Plan CRUD
│   │   │   ├── weeks/         # Week data + theme updates
│   │   │   ├── reviews/       # Review checkpoints
│   │   │   ├── takeaways/     # Takeaways CRUD
│   │   │   ├── streaks/       # Dead streaks
│   │   │   └── settings/      # User settings
│   │   ├── today/             # Daily view: checklist, briefing, schedule
│   │   ├── dashboard/         # Stats: heatmap, charts
│   │   ├── games/             # Game list + Stockfish deep analysis
│   │   ├── weaknesses/        # Pattern analysis + weakness detection
│   │   ├── week/              # Weekly view + adaptive theme suggestions
│   │   ├── reviews/           # Review checkpoints
│   │   └── settings/          # Settings + training schedule config
│   ├── components/
│   │   ├── ui/                # 13 shadcn components
│   │   ├── features/          # Navigation
│   │   ├── StreakBadge.tsx     # Progressive badges
│   │   └── StreakGraveyard.tsx # Dead streak tombstones
│   ├── hooks/
│   │   └── use-stockfish.ts   # Stockfish Web Worker hook
│   ├── lib/
│   │   ├── db.ts              # Prisma client singleton
│   │   ├── utils.ts           # cn() helper
│   │   ├── pattern-engine.ts      # Cross-game pattern detection
│   │   ├── reflection-generator.ts # Personalized game feedback
│   │   ├── blunder-classifier.ts   # Position-aware blunder types
│   │   ├── pgn-utils.ts           # Clock data, phase detection
│   │   ├── opening-utils.ts       # ECO code mapping (50+ openings)
│   │   ├── analysis-types.ts      # TypeScript interfaces
│   │   ├── pre-game-briefing.ts   # Game-day briefing from patterns
│   │   └── training-prescriber.ts # Weakness-to-theme mapping
│   └── data/
│       └── plan-data.ts       # Fallback defaults (overridden by DB)
├── public/
│   └── stockfish.js           # Stockfish engine for Web Worker
├── CLAUDE.md                  # Development rules
├── PLAN.md                    # Development roadmap
├── PLAN-ADAPTIVE-THEMES.md    # Feature 3 plan (implemented)
├── PLAN-FEATURES-4-5-6.md     # Features 4-6 plans (not yet implemented)
└── memory-bank/               # This folder
```

## Database Models (9)

| Model | Purpose | Key Fields |
|-------|---------|------------|
| Plan | Improvement plan with goals | ratings, club ranking, OTB record |
| Week | 7-day period | themeA/B, themeARationale/B, isAdaptive |
| DayEntry | Daily puzzle record | puzzlesDone, completed, theme |
| RapidGame | Online games + analysis | accuracy, phaseAccuracies, criticalMoments (JSON), blunderTypes (JSON), clockData (JSON) |
| OTBGame | Club games | opponent, result, reflection |
| Review | Checkpoints (week 4, 8, final) | ratings, feeling, adjustments |
| Takeaway | Insights vault | content, source, tags, opening, mistakeType |
| Settings | Preferences + schedule | dailyPuzzleTarget, rapidGameDays, otbGameDay, openingRepertoire |
| DeadStreak | Broken streaks | length, dates, reason |

## API Endpoints

| Endpoint | Method | Description |
|----------|--------|-------------|
| `/api/today` | GET | Today's data + briefing + schedule from DB |
| `/api/patterns` | GET | Compute PlayerPatterns from all games |
| `/api/training/current-week` | GET | Prescribed themes from weakness data |
| `/api/stats` | GET | Dashboard stats + analytics |
| `/api/plan` | GET/PATCH | Plan data / update stats |
| `/api/days/[id]` | PATCH | Update day entry |
| `/api/games/rapid` | GET/POST | List/add rapid games |
| `/api/games/rapid/[id]` | PATCH | Update game (deep analysis) |
| `/api/games/otb` | GET/POST | List/add OTB games |
| `/api/weeks/[weekNumber]` | GET/PATCH | Week data / update themes |
| `/api/reviews/[type]` | GET/PATCH | Review checkpoints |
| `/api/takeaways` | GET/POST | Takeaways with search/filter |
| `/api/streaks` | GET/POST | Dead streaks |
| `/api/settings` | GET/PATCH | User settings + schedule |
| `/api/chess-com/sync` | POST | Import games from Chess.com |

## Environment

```env
DATABASE_URL="file:c:/Users/kayav/chess/frontend/chess-tracker/prisma/dev.db"
```

## Dev Commands

```bash
npm run dev          # Start dev server
npm run build        # Production build
npm run ctx          # Show project context
npx prisma studio    # Database GUI
npx prisma db push   # Sync schema changes
npx prisma generate  # Regenerate client (STOP DEV SERVER FIRST on Windows)
npx prisma db seed   # Seed database
```

## Known Issues

- **Prisma generate on Windows**: Fails with EPERM if dev server is running (file lock on query_engine DLL). Fix: stop dev server → generate → restart.
- Pre-existing TS errors in `scripts/scan-dbs.ts` and `chess-com/sync/route.ts` (non-blocking)
