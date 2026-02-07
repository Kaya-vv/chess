# Active Context

**Last Updated**: 2026-02-07

## Current State

✅ **Just Completed**: Personalization Features (Features 1-3) on top of existing analysis engine

The app evolved from a tracker into a coach. Three personalization features were added that leverage the existing pattern engine, reflection generator, and Stockfish analysis to give actionable, personalized guidance:

### Feature 1: Pre-Game Briefing
- New `src/lib/pre-game-briefing.ts` generates up to 4 personalized briefing items from `PlayerPatterns`
- On game days (rapid or OTB), Today page shows a cyan "Pre-Game Briefing" card:
  - **Focus Area** - #1 weakness with actionable advice
  - **Opening Alert** - flags openings with <40% win rate
  - **Time Management** - clock loss warnings, avg time trouble move
  - **Weak Phase** - reminds to calculate more in weakest phase
  - **Last Game** - top advice from most recent game's reflection
  - **Trend Alert** - warns if accuracy declining, encourages if improving
- Requires 3+ analyzed games to show
- `/api/today` now computes patterns and briefing on each load

### Feature 2: Configurable Schedule
- Settings model extended: `dailyPuzzleTarget`, `rapidGameDays`, `otbGameDay`, `openingRepertoire`
- Settings page: new "Training Schedule" card (puzzle target, day pickers, opening repertoire input)
- Today page reads schedule from DB instead of hardcoded `plan-data.ts` constants
- Falls back to hardcoded defaults if no settings exist

### Feature 3: Adaptive Weekly Themes
- New `src/lib/training-prescriber.ts` maps `PlayerPatterns` to recommended themes
- Week model extended: `themeARationale`, `themeBRationale`, `isAdaptive` fields
- New `/api/training/current-week` endpoint computes prescribed themes
- Week page shows "Suggested Theme Update" card when prescribed differs from current
- User can Apply or Keep Current (never auto-applied)
- Today page shows rationale under checklist when adaptive
- Maps blunder types → training themes (e.g. hung_piece → "Piece Safety: CCT")
- Falls back to hardcoded themes when < 3 analyzed games

## What's Working Now

**Personalization Layer**:
- ✅ Pre-game briefing on game days (4 personalized items)
- ✅ Configurable schedule (puzzle target, game days, OTB day, openings)
- ✅ Adaptive weekly themes with suggest → apply workflow
- ✅ Theme rationale display on Today page

**Analysis Engine**:
- ✅ Pattern engine: opening stats, phase weaknesses, blunder types, time management, accuracy trends, top 3 weaknesses
- ✅ Reflection generator: 15+ variable personalized post-game feedback
- ✅ Blunder classifier: 5 types (hung_piece, missed_tactic, bad_trade, positional, time_pressure)
- ✅ Weaknesses page: top 3 weaknesses, phase accuracy, blunder distribution, opening report card
- ✅ Stockfish deep analysis: move-by-move eval, accuracy scoring, critical moments

**Core Features**:
- ✅ Chess.com sync (multi-parser, auto week assignment)
- ✅ Daily puzzle tracking with configurable target & confetti
- ✅ Streak system (badges, graveyard, risk warnings)
- ✅ Post-game reflection (required for manual, suggested for sync)
- ✅ Dashboard (heatmap, charts, opening performance, loss reasons)
- ✅ Tilt guard modal

## What's Left

### Planned (detailed plans in `PLAN-FEATURES-4-5-6.md`):

**Feature 4: Rating-Bracket Calibration** (~30 min):
- Scale weakness thresholds by rating (currently hardcoded 65%/20%)
- New `src/lib/rating-brackets.ts`
- Modify `computeTop3Weaknesses()` for dynamic thresholds

**Feature 5: Weakness Trend Tracking** (~45 min):
- New `WeeklySnapshot` model for weekly pattern snapshots
- Sparkline charts on Weaknesses page
- Auto-snapshot on pattern computation

**Feature 6: Takeaway Spaced Repetition** (~60-90 min):
- Spaced repetition fields on Takeaway model
- Auto-create takeaways from game analysis advice
- "Review Takeaways" on Today page with SM-2 scheduling
- New `/takeaways` browse page

### Other Backlog:
- ⏳ Weekly motivation renewal (Monday ritual)
- ⏳ Success toast notifications
- ⏳ Import JSON backup
- ⏳ Edit existing games
- ⏳ Automatic streak death detection

## Context for Next Session

1. Read `PLAN-FEATURES-4-5-6.md` for detailed plans (features 4-6)
2. Read `PLAN-ADAPTIVE-THEMES.md` for feature 3 reference (already implemented)
3. Feature 4 (Rating Calibration) is smallest, improves accuracy of everything else
4. Feature 6 (Takeaways) is largest, benefits from fresh context window
5. `plan-data.ts` hardcoded constants kept as fallbacks, now overridden by DB settings
6. Prisma generate fails on Windows if dev server running - stop first
