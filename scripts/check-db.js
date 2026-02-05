const { PrismaClient } = require('@prisma/client');
const prisma = new PrismaClient();

async function checkGames() {
  const games = await prisma.rapidGame.findMany({
    include: { week: true }
  });
  console.log('Total games:', games.length);
  if (games.length > 0) {
    console.log('Sample game:', JSON.stringify(games[0], null, 2));
    
    const sources = games.reduce((acc, game) => {
      acc[game.source || 'manual'] = (acc[game.source || 'manual'] || 0) + 1;
      return acc;
    }, {});
    console.log('Sources:', sources);
  }
}

checkGames()
  .catch(console.error)
  .finally(() => prisma.$disconnect());
