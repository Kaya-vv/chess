# Active Context

**Last Updated**: 2026-02-02

## Current State

✅ **Just Completed**: Streak Consequence System & Post-Game Reflection

**What Changed**:

### Feature 1: Streak Consequence System
- Added `DeadStreak` model to track broken streaks (length, dates, reason)
- Created `StreakBadge` component with progressive badges (Bronze 7+, Silver 14+, Gold 30+)
- Created `StreakGraveyard` component showing dead streaks as tombstones
- Added "Last chance to keep your streak" warning after 8 PM if day incomplete
- Added milestone display ("X days to Silver badge")
- Integrated graveyard into Dashboard page

### Feature 2: Forced Post-Game Reflection
- Added reflection fields to `RapidGame` and `OTBGame` models:
  - `criticalMoment` - Where the game turned
  - `lossReason` - Dropdown (tactics, time, opening, endgame, opponent_blunder, good_play)
  - `reflection` - Required lesson learned
- Updated game modals to require reflection before saving
- Styled reflection section with highlighted "Post-Game Reflection" box

**Files Created**:
- `src/components/StreakBadge.tsx` - Progressive badge component
- `src/components/StreakGraveyard.tsx` - Tombstone display component
- `src/app/api/streaks/route.ts` - Dead streaks API

**Files Modified**:
- `prisma/schema.prisma` - Added DeadStreak model, reflection fields
- `src/app/today/page.tsx` - Updated streak display with badges
- `src/app/dashboard/page.tsx` - Added Streak Graveyard section
- `src/app/games/page.tsx` - Added reflection fields to both modals

## What's Working Now

**Streak System**:
1. ✅ Progressive badge display (Bronze/Silver/Gold)
2. ✅ Streak risk warning (after 8 PM, day incomplete)
3. ✅ Milestone progress ("X days to next badge")
4. ✅ Dead streak tracking API
5. ✅ Streak Graveyard on Dashboard

**Post-Game Reflection**:
1. ✅ Critical moment input field
2. ✅ Loss/win reason dropdown (6 options)
3. ✅ Required reflection textarea
4. ✅ Can't save game without reflection
5. ✅ Works for both Rapid and OTB games

**Previous Features** (still working):
- Daily puzzle tracking with progress bar
- Editable ratings (puzzle, rapid, club rank)
- Quick-add games on Today page
- Streak display, day checklists, tilt warning
- Dashboard stats, charts, heatmap
- Week view, Games page, Reviews, Settings

## Known Issues

- Prisma generate may fail if dev server is running (Windows file lock)
- Solution: Stop dev server, run `npx prisma generate`, restart

## Next Likely Tasks

Based on original plan (Features 3-4 saved for future):
1. **Weekly Motivation Renewal** - Monday recommitment ritual
2. **Micro-Progress Visibility** - Mistake rate trends, theme mastery
3. Success toast notifications
4. Takeaways vault UI (spaced repetition)

## Development Notes

**New Patterns Established**:
- Progressive badge system with milestone tracking
- Streak risk detection based on time of day
- Required reflection before game save (forces deeper analysis)
- Graveyard/tombstone UI for consequence visualization

**Database Changes**:
- DeadStreak model added for tracking broken streaks
- RapidGame/OTBGame models extended with reflection fields

**API Ready**:
- `/api/streaks` - GET all dead streaks, POST new dead streak
- Existing game APIs accept new reflection fields

## Context for Next Session

If continuing development:
1. Dead streaks need to be auto-created when streak breaks (currently manual)
2. Consider adding automatic streak death detection in `/api/today`
3. Weekly Motivation Renewal is next priority feature
4. Review `PLAN.md` for full feature backlog
