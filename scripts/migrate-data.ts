
import { PrismaClient } from '@prisma/client';

const sourceUrl = 'file:c:/Users/kayav/chess/frontend/chess-tracker/prisma/prisma/dev.db';
const targetUrl = 'file:c:/Users/kayav/chess/frontend/chess-tracker/prisma/dev.db';

const sourcePrisma = new PrismaClient({ datasources: { db: { url: sourceUrl } } });
const targetPrisma = new PrismaClient({ datasources: { db: { url: targetUrl } } });

async function migrate() {
    console.log('--- Starting Data Migration ---');

    // 1. Migrate Plan
    const plans = await sourcePrisma.$queryRaw<any[]>`SELECT * FROM Plan LIMIT 1`;
    const plan = plans[0];
    if (plan) {
        console.log('Migrating Plan...');
        await targetPrisma.plan.upsert({
            where: { id: plan.id },
            update: { ...plan } as any,
            create: { ...plan } as any
        });
    }

    // 2. Migrate Weeks
    const weeks = await sourcePrisma.$queryRaw<any[]>`SELECT * FROM Week`;
    console.log(`Migrating ${weeks.length} Weeks...`);
    for (const week of weeks) {
        await targetPrisma.week.upsert({
            where: { id: week.id },
            update: { ...week } as any,
            create: { ...week } as any
        });
    }

    // 3. Migrate DayEntries
    const entries = await sourcePrisma.$queryRaw<any[]>`SELECT * FROM DayEntry`;
    console.log(`Migrating ${entries.length} DayEntries...`);
    for (const entry of entries) {
        // Exclude columns that don't exist in the target schema if needed, 
        // but here we actually WANT to include everything that matches.
        // We already handled schema mismatch by queryRaw.
        await targetPrisma.dayEntry.upsert({
            where: { id: entry.id },
            update: {
                date: new Date(entry.date),
                completed: Boolean(entry.completed),
                puzzlesDone: entry.puzzlesDone,
                dayOfWeek: entry.dayOfWeek,
                theme: entry.theme,
                notes: entry.notes,
                weekId: entry.weekId
            } as any,
            create: {
                id: entry.id,
                date: new Date(entry.date),
                completed: Boolean(entry.completed),
                puzzlesDone: entry.puzzlesDone,
                dayOfWeek: entry.dayOfWeek,
                theme: entry.theme,
                notes: entry.notes,
                weekId: entry.weekId
            } as any
        });
    }

    // 4. Migrate RapidGames
    const games = await sourcePrisma.$queryRaw<any[]>`SELECT * FROM RapidGame`;
    console.log(`Migrating ${games.length} RapidGames...`);
    for (const game of games) {
        await targetPrisma.rapidGame.upsert({
            where: { id: game.id },
            update: {
                date: new Date(game.date),
                result: game.result,
                opponentName: game.opponentName,
                opponentRating: game.opponentRating,
                userRating: game.userRating,
                opening: game.opening,
                accuracy: game.accuracy,
                blunders: game.blunders,
                mistakes: game.mistakes,
                analyzed: Boolean(game.analyzed),
                suggestedReflection: game.suggestedReflection,
                reflection: game.reflection,
                chessComUrl: game.chessComUrl,
                pgn: game.pgn,
                weekId: game.weekId
            } as any,
            create: {
                id: game.id,
                date: new Date(game.date),
                result: game.result,
                opponentName: game.opponentName,
                opponentRating: game.opponentRating,
                userRating: game.userRating,
                opening: game.opening,
                accuracy: game.accuracy,
                blunders: game.blunders,
                mistakes: game.mistakes,
                analyzed: Boolean(game.analyzed),
                suggestedReflection: game.suggestedReflection,
                reflection: game.reflection,
                chessComUrl: game.chessComUrl,
                pgn: game.pgn,
                weekId: game.weekId
            } as any
        });
    }

    console.log('--- Migration Complete ---');
}

migrate()
    .catch(e => console.error(e))
    .finally(async () => {
        await sourcePrisma.$disconnect();
        await targetPrisma.$disconnect();
    });
