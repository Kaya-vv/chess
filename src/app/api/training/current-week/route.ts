import { NextResponse } from 'next/server';
import { prisma } from '@/lib/db';
import { computePatterns } from '@/lib/pattern-engine';
import { prescribeThemes } from '@/lib/training-prescriber';
import { startOfDay, differenceInWeeks } from 'date-fns';

export async function GET() {
  try {
    // Determine current week number
    const today = startOfDay(new Date());

    // Find the day entry for today
    const todayEntry = await prisma.dayEntry.findFirst({
      where: {
        date: {
          gte: today,
          lt: new Date(today.getTime() + 24 * 60 * 60 * 1000),
        },
      },
      include: {
        week: true,
      },
    });

    let weekNumber = 1;
    let currentWeek = null;

    if (todayEntry) {
      weekNumber = todayEntry.week.weekNumber;
      currentWeek = todayEntry.week;
    } else {
      // Fall back to calculating from plan start date
      const plan = await prisma.plan.findFirst();
      if (plan) {
        const weeksSinceStart = differenceInWeeks(today, plan.startDate);
        weekNumber = Math.max(1, Math.min(12, weeksSinceStart + 1));
      }

      // Fetch the week record
      currentWeek = await prisma.week.findFirst({
        where: { weekNumber },
      });
    }

    if (!currentWeek) {
      return NextResponse.json(
        { error: 'Week not found' },
        { status: 404 }
      );
    }

    // Fetch all rapid games and compute patterns
    const allGames = await prisma.rapidGame.findMany({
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

    const gameRecords = allGames.map(g => ({
      ...g,
      date: g.date.toISOString(),
    }));

    const plan = await prisma.plan.findFirst();
    const patterns = computePatterns(gameRecords, plan?.currentRapidRating ?? undefined);

    // Prescribe themes based on patterns
    const prescribedThemes = prescribeThemes(patterns, weekNumber);

    // Check if prescribed themes differ from current themes
    const isAdaptive =
      prescribedThemes.basedOn === 'patterns' &&
      (prescribedThemes.themeA !== currentWeek.themeA ||
        prescribedThemes.themeB !== currentWeek.themeB);

    return NextResponse.json({
      weekNumber,
      currentThemes: {
        themeA: currentWeek.themeA,
        themeB: currentWeek.themeB,
        themeARationale: currentWeek.themeARationale ?? null,
        themeBRationale: currentWeek.themeBRationale ?? null,
        isAdaptive: currentWeek.isAdaptive ?? false,
      },
      prescribedThemes: {
        themeA: prescribedThemes.themeA,
        themeB: prescribedThemes.themeB,
        rationaleA: prescribedThemes.rationaleA,
        rationaleB: prescribedThemes.rationaleB,
        basedOn: prescribedThemes.basedOn,
      },
      isAdaptive,
      analyzedGames: patterns.totalAnalyzedGames,
    });
  } catch (error) {
    console.error('Error computing training themes:', error);
    return NextResponse.json(
      { error: 'Failed to compute training themes' },
      { status: 500 }
    );
  }
}
