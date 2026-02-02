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
│   ├── schema.prisma          # Database models
│   └── seed.ts                # Database seeding
├── src/
│   ├── app/
│   │   ├── api/               # API routes
│   │   ├── page.tsx           # Home (redirects)
│   │   ├── today/             # Main daily view
│   │   ├── dashboard/         # Stats overview
│   │   ├── week/              # Weekly view
│   │   ├── games/             # Game management
│   │   ├── reviews/           # Review checkpoints
│   │   └── settings/          # User settings
│   ├── components/
│   │   ├── ui/                # shadcn components
│   │   └── features/          # Custom components
│   ├── lib/
│   │   ├── db.ts              # Prisma client
│   │   └── utils.ts           # cn() helper
│   └── types/                 # TypeScript types
├── public/                    # Static assets
├── CLAUDE.md                  # Development rules
├── PLAN.md                    # Development roadmap
└── memory-bank/               # Project context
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

## Environment Variables

```env
DATABASE_URL="file:./dev.db"
```

## Dev Commands

- `npm run dev` - Start dev server (port 3000)
- `npm run build` - Build for production
- `npx prisma studio` - Open database GUI
- `npx prisma db push` - Sync schema changes
- `npx prisma db seed` - Seed database
