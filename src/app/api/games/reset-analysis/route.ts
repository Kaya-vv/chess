import { NextResponse } from 'next/server';
import { prisma } from '@/lib/db';

export async function POST() {
  try {
    // Clear analysis data from all games
    const result = await prisma.rapidGame.updateMany({
      where: { analyzed: true },
      data: {
        analyzed: false,
        accuracy: null,
        blunders: null,
        mistakes: null,
        inaccuracies: null,
        engineEval: null,
        timeManagement: null,
        criticalMoment: null,
        suggestedReflection: null,
        openingAccuracy: null,
        middlegameAccuracy: null,
        endgameAccuracy: null,
        criticalMoments: null,
        clockData: null,
        blunderTypes: null,
      },
    });

    // Delete auto-generated takeaways from analysis (keep manually added ones)
    const takeawaysDeleted = await prisma.takeaway.deleteMany({
      where: { source: 'analysis' },
    });

    return NextResponse.json({
      gamesReset: result.count,
      takeawaysDeleted: takeawaysDeleted.count,
    });
  } catch (error) {
    console.error('Error resetting analysis:', error);
    return NextResponse.json({ error: 'Failed to reset analysis' }, { status: 500 });
  }
}
