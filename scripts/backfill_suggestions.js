const { PrismaClient } = require('@prisma/client');
const { Chess } = require('chess.js');

const prisma = new PrismaClient();

async function backfill() {
  console.log("Starting backfill of suggested reflections...");
  const games = await prisma.rapidGame.findMany({
    where: {
      source: 'chess.com',
      pgn: { not: null }
    }
  });

  console.log(`Found ${games.length} games to process.`);

  for (const game of games) {
    try {
      const chess = new Chess();
      chess.loadPgn(game.pgn);
      const headers = chess.header();
      const moveCount = chess.history().length;
      const result = headers.Result;
      const termination = headers.Termination || "";
      const opening = headers.Opening || 'opening';
      
      const won = game.result === 'win';
      const lost = game.result === 'loss';

      let timeManagement = moveCount > 50 ? "Long endurance game" : "Sharp tactical encounter";
      if (moveCount < 20) timeManagement = "Quick tactical exchange/blunder";
      if (termination.toLowerCase().includes('time')) timeManagement = "Time pressure decided the game";

      let suggestedReflection = "";
      if (won) {
        if (termination.toLowerCase().includes('resignation')) {
          suggestedReflection = `Dominant win in the ${opening}. Pressure led to opponent's early resignation.`;
        } else if (termination.toLowerCase().includes('time')) {
          suggestedReflection = `Clutch win on time in the ${opening}. Kept the pace high under pressure.`;
        } else if (termination.toLowerCase().includes('checkmate')) {
          suggestedReflection = `Beautiful checkmate finish in the ${opening}. Well-executed tactical sequence.`;
        } else {
          suggestedReflection = `Solid win in the ${opening}. Good conversion of the advantage.`;
        }
        if (moveCount > 60) suggestedReflection += " Strong endgame technique shown.";
      } else if (lost) {
        if (termination.toLowerCase().includes('time')) {
          suggestedReflection = `Heartbreaking loss on time. Need to manage the clock better in the ${opening}.`;
        } else if (moveCount < 25) {
          suggestedReflection = `Short game in the ${opening}. Looks like a critical early tactical oversight to review.`;
        } else {
          suggestedReflection = `Tough loss in the ${opening}. Possible middle-game inaccuracies led to a disadvantage.`;
        }
      } else {
        suggestedReflection = `A balanced draw in the ${opening}. Both sides showed good resistance.`;
      }

      await prisma.rapidGame.update({
        where: { id: game.id },
        data: { suggestedReflection, timeManagement }
      });
    } catch (e) {
      console.error(`Failed to process game ${game.id}:`, e.message);
    }
  }

  console.log("Backfill complete!");
  await prisma.$disconnect();
}

backfill();
