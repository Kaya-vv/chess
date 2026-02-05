import { NextResponse } from 'next/server';
import { prisma } from '@/lib/db';
import { computePatterns } from '@/lib/pattern-engine';

export async function GET() {
  try {
    const plan = await prisma.plan.findFirst();
    const games = await prisma.rapidGame.findMany({
      orderBy: { date: 'desc' },
      select: {
        id: true,
        result: true,
        opening: true,
        accuracy: true,
        blunders: true,
        mistakes: true,
        inaccuracies: true,
        lossReason: true,
        analyzed: true,
        opponentRating: true,
        openingAccuracy: true,
        middlegameAccuracy: true,
        endgameAccuracy: true,
        criticalMoments: true,
        clockData: true,
        blunderTypes: true,
        date: true,
        timeManagement: true,
      },
    });

    const gameRecords = games.map(g => ({
      ...g,
      date: g.date.toISOString(),
    }));

    const patterns = computePatterns(gameRecords, plan?.currentRapidRating ?? undefined);

    return NextResponse.json(patterns);
  } catch (error) {
    console.error('Error computing patterns:', error);
    return NextResponse.json({ error: 'Failed to compute patterns' }, { status: 500 });
  }
}
