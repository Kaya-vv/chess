# Active Context

**Last Updated**: 2026-02-05

## Current State

✅ **Just Completed**: Chess.com Automation & Stockfish Deep Analysis (Phases 1-2.5)

**What Changed**:

### 1. Chess.com Automated Sync (Phase 1 & 1.5)
- **Background Sync**: Automated monthly PGN fetching with multi-parser resilience.
- **Auto-Mapping**: Games are automatically assigned to the correct week and extracted for metadata (ELO, Opening).
- **Automated Insights**: Added `suggestedReflection` to remove manual friction from historical games.

### 2. Stockfish Deep Analysis (Phase 2 & 2.5)
- **Engine Logic**: Integrated Stockfish.js Web Worker for move-by-move evaluation.
- **Accuracy Scoring**: Developed a professional accuracy metric (0-100) based on centipawn loss.
- **Critical Moment Detection**: Automatic identification of key eval swings (e.g., "Move 23: Missed tactic").
- **Dynamic Reflections**: Upgraded static templates to "real" engine-backed advice citing specific move numbers and termination reasons.

### 3. Critical Fixes & Polish
- **Next.js 15 Compatibility**: Fixed `params` promise unwrapping in the patching route.
- **Prisma Stability**: Resolved file-lock EPERM issues on Windows with clean regeneration.
- **Backfill Script**: Successfully refreshed all 184 synced games with dynamic insights.

**Files Modified**:
- `prisma/schema.prisma` - Substantial extension of `RapidGame` model.
- `src/app/api/chess-com/sync/route.ts` - Core sync and basic analysis logic.
- `src/app/games/page.tsx` - Massive UI upgrade for "Automated Insights" and Deep Analysis triggering.
- `src/hooks/use-stockfish.ts` - Architecture for browser-based engine evaluation.
- `src/app/api/games/rapid/[id]/route.ts` - Refactor for data-driven updates and Next.js 15.

## What's Working Now

**Dashboard**:
1. ✅ Puzzle rating history chart (now properly tracking weekly changes)
2. ✅ Heatmap showing daily completion
3. ✅ Weekly stats and progress metrics
4. ✅ Streak graveyard visualization

**Today Page - Interactive Checklist**:
1. ✅ Clickable rapid game task → scrolls to quick-add section
2. ✅ Clickable OTB game task → scrolls to quick-add section
3. ✅ Clickable review task → instantly toggles reviewed status
4. ✅ Hover effects show which items are clickable
5. ✅ Completed items not clickable (already done)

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

**Core Features** (fully working):
- ✅ Automated Chess.com sync with multi-parser logic
- ✅ Stockfish deep analysis with accuracy charts
- ✅ Dynamic engine-backed reflections
- ✅ Daily puzzle tracking with progress bar & confetti
- ✅ Heatmap and Dashboard statistics
- ✅ Streak system (Badges, Graveyard, Warnings)
- ✅ Post-game reflection (required for manual, suggested for sync)

## What's Left
- ⏳ Weekly motivation renewal (Monday ritual)
- ⏳ Micro-progress visibility (mistake trends)
- ⏳ Takeaways vault UI (spaced repetition)
- ⏳ Data import/export capabilities expansion

## Next Milestone
- **Phase 3: Advanced Pattern Dashboard** - Aggregate blunder patterns and theme mastery across all analyzed games.

## Development Notes

**New Patterns Established** (This Session):
- Auto-sync current week's puzzle rating when Plan rating updates
- Smooth scroll to sections using refs for better UX
- Click-to-toggle pattern for review tasks
- Conditional clickability based on completion state

**Previous Patterns**:
- Progressive badge system with milestone tracking
- Streak risk detection based on time of day
- Required reflection before game save (forces deeper analysis)
- Graveyard/tombstone UI for consequence visualization

**Database Changes**:
- DeadStreak model added for tracking broken streaks
- RapidGame/OTBGame models extended with reflection fields

**API Enhancements**:
- `/api/plan` PATCH now auto-updates Week.puzzleEnd and puzzleStart
- `/api/games/otb` POST can update existing game (used for review toggle)
- `/api/streaks` - GET all dead streaks, POST new dead streak

## Context for Next Session

If continuing development:
1. Dead streaks need to be auto-created when streak breaks (currently manual)
2. Consider adding automatic streak death detection in `/api/today`
3. Weekly Motivation Renewal is next priority feature
4. Review `PLAN.md` for full feature backlog
