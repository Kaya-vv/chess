# Context Command - Quick Reference

## Usage

```bash
npm run ctx
```

Or the longer version:
```bash
npm run context
```

## What It Shows

The command displays a formatted summary of:

1. **📌 Project Brief** - One-line description of the app
2. **⚡ Active Context** - Current state, recent changes, what's working
3. **📋 Backlog** - Current prioritized tasks
4. **📊 Progress Metrics** - Stats (files, components, completion %)

## When to Use

- **Start of every AI session** - Get instant context
- **Before making changes** - Check what's currently happening
- **After long breaks** - Refresh your memory
- **When onboarding** - Quick project overview

## Features

- ✅ Color-coded sections for easy reading
- ✅ Clears terminal for clean output
- ✅ Shows only essential information
- ✅ Links to detailed docs at the end

## Related Commands

```bash
npm run dev          # Start dev server
npm run db:studio    # Open database GUI
npm run db:seed      # Seed database
npm run db:reset     # Reset and reseed database
```

## How It Works

The command runs `scripts/show-context.js` which:
1. Reads files from `memory-bank/` folder
2. Parses and formats the content
3. Displays with terminal colors
4. Shows links to detailed documentation

## Customization

To modify what's shown, edit:
- `scripts/show-context.js` - Main script logic
- `memory-bank/*.md` - Source content files

## Tips

💡 Pipe the output if you want to save it:
```bash
npm run ctx > context.txt
```

💡 Add this to your team's onboarding:
```
1. Clone repo
2. npm install
3. npm run ctx
```

💡 Use before asking AI for help:
```
Run npm run ctx and share the output
```
