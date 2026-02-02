# CLAUDE.md - Development Rules & Guidelines

## Core Principles

1. **Run `npm run ctx` at session start** - See project context instantly
2. **Always check `memory-bank/` first** - Review context files before making changes
3. **Update `memory-bank/activeContext.md`** after significant changes
4. **Follow existing patterns** - Match the codebase style and architecture
5. **Test incrementally** - Verify changes work before moving to next feature

## Code Style

### TypeScript/React
- Use TypeScript strictly - no `any` types
- Prefer `interface` over `type` for data structures
- Client components: `'use client'` at top of file
- Use `cn()` utility for conditional className
- Destructure props clearly in components

### File Organization
- API routes: `/src/app/api/[resource]/route.ts`
- Pages: `/src/app/[route]/page.tsx`
- Components: `/src/components/[category]/[name].tsx`
- Database models: `/prisma/schema.prisma`

### UI/UX Standards
- Use shadcn/ui components from `/src/components/ui/`
- Dark theme by default - use semantic colors
- Icons from `lucide-react`
- Responsive: mobile-first, then `md:` and `lg:` breakpoints
- Loading states for all async operations
- Error handling with user-friendly messages

### Database
- All updates via API routes (no direct Prisma calls in client components)
- Use Prisma's relation loading (`include`) to avoid N+1 queries
- Dates stored as ISO strings, parsed with `date-fns`

## Development Workflow

1. **Planning**: Update `PLAN.md` with steps before coding
2. **Implementation**: Follow checklist, cross off items as you go
3. **Verification**: Test changes, update `progress.md`
4. **Documentation**: Update relevant `memory-bank/` files

## Common Patterns

### API Endpoint Structure
```typescript
export async function GET() {
  try {
    const data = await prisma.model.findMany();
    return NextResponse.json(data);
  } catch (error) {
    console.error('Error:', error);
    return NextResponse.json({ error: 'Message' }, { status: 500 });
  }
}
```

### State Management Pattern
```typescript
const [data, setData] = useState<Type | null>(null);
const [loading, setLoading] = useState(true);
const [saving, setSaving] = useState(false);
```

### Card Component Pattern
```typescript
<Card className="card-hover">
  <CardContent className="p-4">
    {/* Icon + Content */}
  </CardContent>
</Card>
```

## Critical Rules

❌ **NEVER**:
- Modify database schema without migration
- Break existing API contracts
- Remove user data without confirmation
- Skip error handling on API calls
- Use inline styles (use Tailwind classes)

✅ **ALWAYS**:
- Preserve existing functionality when adding features
- Maintain responsive design (mobile + desktop)
- Add loading states for async operations
- Follow the day-based structure (Mon-Sun patterns)
- Update `memory-bank/progress.md` after completing features

## Testing Checklist

Before marking work complete:
- [ ] Dev server compiles without errors
- [ ] API endpoints return expected data
- [ ] UI renders correctly on mobile and desktop
- [ ] Loading states work properly
- [ ] Data persists across page refreshes
- [ ] Console has no errors

## Quick Reference

- **Show project context**: `npm run ctx` (or `npm run context`)
- **Start dev server**: `npm run dev`
- **Database studio**: `npx prisma studio`
- **Reset database**: `npx prisma db push --force-reset` then `npx prisma db seed`
- **Generate Prisma**: `npx prisma generate`
