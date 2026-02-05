
import { PrismaClient } from '@prisma/client';

async function scan() {
    const paths = [
        'file:./.worktrees/chess-com-integration/dev.db',
        'file:./.worktrees/chess-com-integration/prisma/dev.db',
        'file:./prisma/dev.db',
        'file:./prisma/prisma/dev.db',
        'file:./dev.db'
    ];

    for (const path of paths) {
        console.log(`Checking ${path}...`);
        const prisma = new PrismaClient({ datasources: { db: { url: path } } });
        try {
            const plan = await prisma.plan.findFirst();
            const count = await prisma.rapidGame.count();
            console.log(`  RESULT: Plan ${plan ? 'FOUND' : 'NULL'}, Games: ${count}`);
        } catch (e) {
            console.log(`  ERROR at ${path}: ${e.message}`);
        } finally {
            await prisma.$disconnect();
        }
    }
}

scan().catch(e => console.error(e));
