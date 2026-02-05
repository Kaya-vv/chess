const { PrismaClient } = require('@prisma/client');
const prisma = new PrismaClient();

async function checkGames() {
  const games = await prisma.rapidGame.findMany();
  console.log('Total games:', games.length);
  games.forEach(g => {
    console.log(`ID: ${g.id} | Date: ${g.date.toISOString()} | Opp: ${g.opponentName} | Res: ${g.result} | Source: ${g.source}`);
  });
}

checkGames()
  .catch(console.error)
  .finally(() => prisma.$disconnect());
