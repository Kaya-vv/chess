# PLAN.md - Development Roadmap

## Recently Completed ✅

- [x] Interactive rating controls (Puzzle, Rapid, Club Rank)
- [x] Quick-add buttons for Rapid games
- [x] Quick-add form for OTB games
- [x] Rapid rating card on Today's tab

## Current Sprint 🚀

*No active sprint - ready for next feature*

## Backlog 📋

### High Priority
- [ ] Success toast notifications for game/rating saves
- [ ] Takeaways vault UI (database schema exists but no UI)
- [ ] Review checkpoints UI (Week 4, 8, Final)
- [ ] Import JSON backup functionality

### Medium Priority
- [ ] Rapid rating history tracking
- [ ] Edit existing games (currently can only add)
- [ ] Game analysis notes field
- [ ] Custom puzzle theme editor
- [ ] Weekly summary email/notification

### Low Priority
- [ ] Undo functionality for rating changes
- [ ] Keyboard shortcuts for common actions
- [ ] Export to PDF report
- [ ] Dark/Light theme toggle (currently dark only)
- [ ] Mobile PWA support

### Future Ideas
- [ ] Integration with Chess.com API for auto-import
- [ ] Opening repertoire tracker
- [ ] Tactics pattern recognition stats
- [ ] Study session timer
- [ ] Goal milestone celebrations

## Technical Debt

- [ ] Add proper TypeScript types for all API responses
- [ ] Implement proper error boundaries
- [ ] Add E2E tests with Playwright
- [ ] Optimize database queries (add indexes)
- [ ] Add API rate limiting
- [ ] Implement proper logging system

## Development Process

When starting a new feature:

1. Review `memory-bank/activeContext.md`
2. Add feature to this PLAN.md under appropriate section
3. Break down into checklist items
4. Update `memory-bank/activeContext.md` with what you're working on
5. Implement feature following `CLAUDE.md` guidelines
6. Update `memory-bank/progress.md` when complete
7. Move item from Backlog to Completed section
