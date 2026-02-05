
import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

async function check() {
    const plan = await prisma.plan.findFirst();
    console.log('PLAN:', JSON.stringify(plan, null, 2));

    const gameCount = await prisma.rapidGame.count();
    console.log('GAME COUNT:', gameCount);

    const sampleGame = await prisma.rapidGame.findFirst();
    console.log('SAMPLE GAME:', JSON.stringify(sampleGame, null, 2));

    const dayEntryWithRating = await prisma.dayEntry.findFirst({
        where: { NOT: { puzzleRating: null } }
    });
    console.log('DAY ENTRY WITH RATING:', JSON.stringify(dayEntryWithRating, null, 2));
}

check()
    .catch(e => console.error(e))
    .finally(() => prisma.$disconnect());
