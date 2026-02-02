import { NextResponse } from 'next/server';
import { prisma } from '@/lib/db';
import { startOfDay, endOfDay } from 'date-fns';
import { DAILY_PUZZLE_TARGET } from '@/data/plan-data';

export async function GET() {
  try {
    const today = new Date();
    const dayStart = startOfDay(today);
    const dayEnd = endOfDay(today);

    // Find today's day entry
    const dayEntry = await prisma.dayEntry.findFirst({
      where: {
        date: {
          gte: dayStart,
          lte: dayEnd,
        },
      },
      include: {
        week: true,
      },
    });

    // Get the plan for stats
    const plan = await prisma.plan.findFirst();

    // Get completed days for streak calculation
    const completedDays = await prisma.dayEntry.findMany({
      where: { completed: true },
      orderBy: { date: 'desc' },
      take: 30,
    });

    // Get recent rapid games to check for tilt guard
    const recentGames = await prisma.rapidGame.findMany({
      orderBy: { date: 'desc' },
      take: 3,
    });

    // Find today's rapid game (if any)
    const todayRapidGame = await prisma.rapidGame.findFirst({
      where: {
        date: { gte: dayStart, lte: dayEnd },
      },
    });

    // Find this week's OTB game (if any)
    const todayOTBGame = dayEntry?.weekId
      ? await prisma.oTBGame.findFirst({
          where: { weekId: dayEntry.weekId },
        })
      : null;

    // Calculate streak
    let streak = 0;
    const sortedDays = completedDays.sort((a, b) =>
      new Date(b.date).getTime() - new Date(a.date).getTime()
    );

    let checkDate = dayStart;
    for (const entry of sortedDays) {
      const entryDate = startOfDay(new Date(entry.date));
      const diff = Math.floor((checkDate.getTime() - entryDate.getTime()) / (1000 * 60 * 60 * 24));

      if (diff <= 1) {
        streak++;
        checkDate = entryDate;
      } else {
        break;
      }
    }

    // Check if user is on tilt (2+ consecutive losses)
    const recentLosses = recentGames.filter(g => g.result === 'loss').length;
    const showTiltWarning = recentGames.length >= 2 &&
      recentGames.slice(0, 2).every(g => g.result === 'loss');

    return NextResponse.json({
      dayEntry,
      plan,
      streak,
      showTiltWarning,
      recentGames,
      todayRapidGame,
      todayOTBGame,
      dailyPuzzleTarget: DAILY_PUZZLE_TARGET,
    });
  } catch (error) {
    console.error('Error fetching today data:', error);
    return NextResponse.json({ error: 'Failed to fetch today data' }, { status: 500 });
  }
}
