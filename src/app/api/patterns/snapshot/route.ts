import { NextResponse } from 'next/server';
import { prisma } from '@/lib/db';
import { computePatterns } from '@/lib/pattern-engine';

export async function GET() {
  try {
    const snapshots = await prisma.weeklySnapshot.findMany({
      orderBy: { weekNumber: 'asc' },
    });

    return NextResponse.json(
      snapshots.map(s => ({
        weekNumber: s.weekNumber,
        patterns: JSON.parse(s.patternsJson),
        computedAt: s.computedAt,
      }))
    );
  } catch (error) {
    console.error('Error fetching snapshots:', error);
    return NextResponse.json({ error: 'Failed to fetch snapshots' }, { status: 500 });
  }
}

export async function POST() {
  try {
    const plan = await prisma.plan.findFirst();
    if (!plan) {
      return NextResponse.json({ error: 'No plan found' }, { status: 404 });
    }

    const today = new Date();
    const diffMs = today.getTime() - new Date(plan.startDate).getTime();
    const weekNumber = Math.min(12, Math.max(1, Math.ceil(diffMs / (7 * 24 * 60 * 60 * 1000))));

    const games = await prisma.rapidGame.findMany({
      orderBy: { date: 'desc' },
      select: {
        id: true, result: true, opening: true, accuracy: true,
        blunders: true, mistakes: true, inaccuracies: true,
        lossReason: true, analyzed: true, opponentRating: true,
        openingAccuracy: true, middlegameAccuracy: true, endgameAccuracy: true,
        criticalMoments: true, clockData: true, blunderTypes: true,
        date: true, timeManagement: true,
      },
    });

    const gameRecords = games.map(g => ({ ...g, date: g.date.toISOString() }));
    const patterns = computePatterns(gameRecords, plan.currentRapidRating ?? undefined);

    const snapshot = await prisma.weeklySnapshot.upsert({
      where: { weekNumber },
      create: { weekNumber, patternsJson: JSON.stringify(patterns) },
      update: { patternsJson: JSON.stringify(patterns), computedAt: new Date() },
    });

    return NextResponse.json({
      weekNumber: snapshot.weekNumber,
      patterns: JSON.parse(snapshot.patternsJson),
      computedAt: snapshot.computedAt,
    });
  } catch (error) {
    console.error('Error creating snapshot:', error);
    return NextResponse.json({ error: 'Failed to create snapshot' }, { status: 500 });
  }
}
