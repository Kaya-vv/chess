import { NextResponse } from 'next/server';
import { prisma } from '@/lib/db';

export async function GET() {
  try {
    const plan = await prisma.plan.findFirst();

    if (!plan) {
      return NextResponse.json({ error: 'Plan not found' }, { status: 404 });
    }

    // Get all weeks with their data
    const weeks = await prisma.week.findMany({
      orderBy: { weekNumber: 'asc' },
      include: {
        dayEntries: true,
        rapidGames: true,
        otbGame: true,
      },
    });

    // Calculate weekly stats
    const weeklyStats = weeks.map((week) => {
      const totalPuzzles = week.dayEntries.reduce((sum, d) => sum + d.puzzlesDone, 0);
      const completedDays = week.dayEntries.filter((d) => d.completed).length;
      const rapidWins = week.rapidGames.filter((g) => g.result === 'win').length;
      const rapidLosses = week.rapidGames.filter((g) => g.result === 'loss').length;

      return {
        weekNumber: week.weekNumber,
        startDate: week.startDate,
        endDate: week.endDate,
        themeA: week.themeA,
        themeB: week.themeB,
        totalPuzzles,
        completedDays,
        completionRate: Math.round((completedDays / 7) * 100),
        puzzleStart: week.puzzleStart,
        puzzleEnd: week.puzzleEnd,
        puzzleDelta: week.puzzleEnd && week.puzzleStart ? week.puzzleEnd - week.puzzleStart : null,
        rapidWins,
        rapidLosses,
        rapidGamesPlayed: week.rapidGames.length,
        otbResult: week.otbGame?.result || null,
        otbWasHigherRanked: week.otbGame?.wasHigherRanked || false,
        highlightMoment: week.highlightMoment,
      };
    });

    // Calculate overall stats
    const allDayEntries = weeks.flatMap((w) => w.dayEntries);
    const totalPuzzlesDone = allDayEntries.reduce((sum, d) => sum + d.puzzlesDone, 0);
    const totalCompletedDays = allDayEntries.filter((d) => d.completed).length;
    const totalDays = allDayEntries.length;

    // Heatmap data (for 12 weeks, 7 days each)
    const heatmapData = allDayEntries.map((entry) => ({
      date: entry.date,
      completed: entry.completed,
      puzzlesDone: entry.puzzlesDone,
    }));

    // Puzzle rating over time
    const puzzleRatingHistory = weeks
      .filter((w) => w.puzzleEnd !== null)
      .map((w) => ({
        week: w.weekNumber,
        rating: w.puzzleEnd,
      }));

    return NextResponse.json({
      plan: {
        currentPuzzleRating: plan.currentPuzzleRating,
        targetPuzzleRating: plan.targetPuzzleRating,
        currentClubRanking: plan.currentClubRanking,
        targetClubRanking: plan.targetClubRanking,
        totalClubPlayers: plan.totalClubPlayers,
        winsVsHigherRanked: plan.winsVsHigherRanked,
        otbWins: plan.otbWins,
        otbDraws: plan.otbDraws,
        otbLosses: plan.otbLosses,
      },
      weeklyStats,
      overall: {
        totalPuzzlesDone,
        totalCompletedDays,
        totalDays,
        completionRate: totalDays > 0 ? Math.round((totalCompletedDays / totalDays) * 100) : 0,
      },
      heatmapData,
      puzzleRatingHistory,
    });
  } catch (error) {
    console.error('Error fetching stats:', error);
    return NextResponse.json({ error: 'Failed to fetch stats' }, { status: 500 });
  }
}
