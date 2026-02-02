# Memory Bank - README

This folder contains context files to help Claude (or any developer) quickly understand and work on this project.

## Quick Start for AI Sessions

**Before starting any work, run**:
```bash
npm run ctx
```

This displays:
- 📌 Project brief
- ⚡ Active context (what's happening now)
- 📋 Current backlog
- 📊 Progress metrics

**For full context**:

### **projectbrief.md**
One-line summary of what this app does. Read this first for instant context.

### **techContext.md**
Technology stack, dependencies, project structure, and dev commands. Reference this when you need to know "what's installed" or "how to run commands."

### **systemPatterns.md**
Architecture patterns, database design, API conventions, UI patterns, and design philosophy. This is the "how we build things" guide.

### **activeContext.md**
**MOST IMPORTANT** - Always read this first when resuming work!
- What was just completed
- Current state of the app
- Known issues
- Next likely tasks
- Development notes

Update this file whenever you complete significant work.

### **progress.md**
Detailed breakdown of what's done vs. what's left:
- Feature completion percentages
- Implementation timeline
- Metrics and statistics
- Roadmap overview

## 🔄 Usage Workflow

### Starting a New Session
1. Read `activeContext.md` - Get up to speed on current state
2. Check `../PLAN.md` - See backlog and priorities
3. Review `systemPatterns.md` - Refresh on how things work
4. Check `../CLAUDE.md` - Review coding standards

### During Development
1. Follow patterns from `systemPatterns.md`
2. Update `../PLAN.md` as you complete items
3. Take notes for updating `activeContext.md`

### After Completing Work
1. Update `activeContext.md` with what changed
2. Move items in `../PLAN.md` from Backlog to Completed
3. Update `progress.md` with new completion status

## 🎯 Quick Reference

**Want to know...?**
- What we're building? → `projectbrief.md`
- What tech we use? → `techContext.md`
- How things work? → `systemPatterns.md`
- What's happening now? → `activeContext.md`
- What's done/left? → `progress.md`

## 📝 Maintenance

These files should be living documents. Update them as the project evolves:
- Keep `activeContext.md` fresh (update weekly or after major features)
- Update `progress.md` when features are completed
- Expand `systemPatterns.md` when new patterns emerge
- Keep `techContext.md` current with dependency updates
