
import { PrismaClient } from '@prisma/client';
import { getOpeningName } from '../src/lib/opening-utils';

const prisma = new PrismaClient();

async function main() {
    console.log('--- Starting Database Sanitation ---');

    const games = await prisma.rapidGame.findMany();
    console.log(`Found ${games.length} games to review.`);

    for (const game of games) {
        let updateNeeded = false;
        const updateData: any = {};

        // 1. Clean Opening Name
        const cleanOpening = getOpeningName(game.opening);
        if (cleanOpening !== game.opening) {
            console.log(`Updating opening: "${game.opening}" -> "${cleanOpening}"`);
            updateData.opening = cleanOpening;
            updateNeeded = true;
        }

        // 2. Generate Dynamic Reflection if it's currently static or empty
        // Static templates include "Dominant win in the opening", "Tough loss in the opening", "A hard-fought draw"
        const isStatic = !game.reflection && game.suggestedReflection && (
            game.suggestedReflection.includes('in the opening') ||
            game.suggestedReflection.includes('hard-fought draw') ||
            game.suggestedReflection.includes('Possible middle-game inaccuracies')
        );

        if (isStatic || !game.suggestedReflection) {
            // Re-generate robust reflection logic
            const result = game.result;
            const opening = cleanOpening || "opening";
            const accuracy = game.accuracy;
            const blunders = game.blunders || 0;
            const mistakes = game.mistakes || 0;

            let newReflection = "";
            if (result === 'win') {
                newReflection = `Solid win in the ${opening}. You maintained control and converted effectively.`;
                if (accuracy && accuracy > 85) newReflection = `High-accuracy win (${accuracy}%) in the ${opening}! No major tactical oversights.`;
            } else if (result === 'loss') {
                newReflection = `Tough loss in the ${opening}. `;
                if (blunders > 0) newReflection += `Accuracy dropped due to ${blunders === 1 ? 'a critical blunder' : blunders + ' blunders'}. Focus on scanning for threats.`;
                else if (mistakes > 2) newReflection += `Mid-game mistakes shifted the balance. Look for more active squares for your pieces.`;
                else newReflection += "A close game decided by small positional details.";
            } else {
                newReflection = `A balanced draw in the ${opening}. Both sides showed good resilience.`;
            }

            if (newReflection !== game.suggestedReflection) {
                console.log(`Updating reflection for game ${game.id}`);
                updateData.suggestedReflection = newReflection;
                updateNeeded = true;
            }
        }

        if (updateNeeded) {
            await prisma.rapidGame.update({
                where: { id: game.id },
                data: updateData
            });
        }
    }

    console.log('--- Sanitation Complete ---');
}

main()
    .catch((e) => {
        console.error(e);
        process.exit(1);
    })
    .finally(async () => {
        await prisma.$disconnect();
    });
