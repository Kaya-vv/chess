import { NextResponse } from 'next/server';
import { prisma } from '@/lib/db';
import { getOpeningName } from '@/lib/opening-utils';
import { subMonths } from 'date-fns';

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

    // --- PHASE 3.6: Daily Resolution Trends ---
    const puzzleRatingHistory: { date: string; rating: number }[] = [];
    const rapidRatingHistory: { date: string; rating: number }[] = [];

    // Add week-start anchors to ensure lines
    weeks.forEach(w => {
      if (w.puzzleStart) puzzleRatingHistory.push({ date: w.startDate.toISOString(), rating: w.puzzleStart });
      if (w.rapidStart) rapidRatingHistory.push({ date: w.startDate.toISOString(), rating: w.rapidStart });
    });

    // Add daily puzzle ratings
    allDayEntries.forEach(entry => {
      // Use any to avoid build errors if prisma client is old
      const rating = (entry as any).puzzleRating;
      if (rating) {
        puzzleRatingHistory.push({ date: entry.date.toISOString(), rating });
      }
    });

    // Daily Rapid Rating (from RapidGame records)
    const allRapidGames = weeks.flatMap((w) => w.rapidGames).sort((a, b) => new Date(a.date).getTime() - new Date(b.date).getTime()) as any[];

    // Add rapid game ratings
    allRapidGames.forEach(g => {
      if (g.userRating) {
        rapidRatingHistory.push({ date: new Date(g.date).toISOString(), rating: g.userRating });
      }
    });

    // Final sorting and dedup
    const sortAndDedup = (arr: { date: string; rating: number }[]) => {
      // Sort by date, then filter out duplicates for the same date (keeping the last one)
      const sorted = arr.sort((a, b) => a.date.localeCompare(b.date));
      const deduped: { [date: string]: { date: string; rating: number } } = {};
      sorted.forEach(item => {
        const dateKey = item.date.split('T')[0]; // Use only date part for deduping
        deduped[dateKey] = item; // Keep the last entry for a given date
      });
      return Object.values(deduped).sort((a, b) => a.date.localeCompare(b.date));
    };

    const finalPuzzleHistory = sortAndDedup(puzzleRatingHistory);
    const finalRapidHistory = sortAndDedup(rapidRatingHistory);
    const analyzedRapidGames = allRapidGames.filter(g => g.analyzed && g.accuracy !== null);

    // 1. Opening Performance
    const openingStats: Record<string, { count: number; wins: number; totalAccuracy: number }> = {};
    allRapidGames.forEach(g => {
      if (!g.opening) return;
      const name = getOpeningName(g.opening);
      if (!openingStats[name]) openingStats[name] = { count: 0, wins: 0, totalAccuracy: 0 };
      openingStats[name].count++;
      if (g.result === 'win') openingStats[name].wins++;
      if (typeof g.accuracy === 'number') openingStats[name].totalAccuracy += g.accuracy;
    });

    const openingPerformance = Object.entries(openingStats)
      .map(([name, stats]) => ({
        name,
        count: stats.count,
        winRate: Math.round((stats.wins / stats.count) * 100),
        avgAccuracy: stats.count > 0 ? Math.round(stats.totalAccuracy / stats.count) : null,
      }))
      .sort((a, b) => b.count - a.count)
      .slice(0, 5);

    // 2. Loss Reason Distribution
    const lossReasonCounts: Record<string, number> = {};
    allRapidGames.filter(g => g.result === 'loss' && g.lossReason).forEach(g => {
      const reason = g.lossReason!;
      lossReasonCounts[reason] = (lossReasonCounts[reason] || 0) + 1;
    });

    // 3. Advantage Decay (Personalized Pattern)
    // Detect games where user had a massive lead in the critical moment but lost
    const thrownLeads = allRapidGames.filter(g =>
      g.result === 'loss' &&
      g.criticalMoment?.toLowerCase().includes('swing from') &&
      parseFloat(g.criticalMoment.split('from')[1]) > 2.0
    ).length;

    // 4. Weekly Accuracy Trend
    const weeklyAccuracy = weeks.map(w => {
      const analyzed = (w.rapidGames as any[]).filter(g => g.accuracy !== null);
      return {
        week: w.weekNumber,
        avgAccuracy: analyzed.length > 0
          ? Math.round(analyzed.reduce((sum, g) => sum + (g.accuracy || 0), 0) / analyzed.length)
          : null
      };
    });

    // 5. Time Pressure Correlation
    const timeLosses = allRapidGames.filter(g => g.result === 'loss' && g.lossReason === 'time').length;
    const highMoveLosses = allRapidGames.filter(g => g.result === 'loss' && (g.pgn?.split(' ').length || 0) > 80).length;

    // Fallback if no history yet (FORCE at least 2 points for a line)
    if (finalPuzzleHistory.length < 2) {
      const initialRating = plan.currentPuzzleRating || 1200;
      if (finalPuzzleHistory.length === 0) {
        finalPuzzleHistory.push({ date: subMonths(new Date(), 1).toISOString(), rating: initialRating - 50 });
      }
      finalPuzzleHistory.push({ date: new Date().toISOString(), rating: initialRating });
    }
    if (finalRapidHistory.length < 2) {
      const initialRating = plan.currentRapidRating || 1200;
      if (finalRapidHistory.length === 0) {
        finalRapidHistory.push({ date: subMonths(new Date(), 1).toISOString(), rating: initialRating - 20 });
      }
      finalRapidHistory.push({ date: new Date().toISOString(), rating: initialRating });
    }

    // Safe Plan Object with defaults for progress bars
    const safePlan = plan ? {
      ...JSON.parse(JSON.stringify(plan)),
      currentPuzzleRating: plan.currentPuzzleRating || 1600,
      targetPuzzleRating: plan.targetPuzzleRating || 1800,
      currentClubRanking: plan.currentClubRanking || 16,
      targetClubRanking: plan.targetClubRanking || 1,
    } : null;

    return NextResponse.json({
      plan: safePlan,
      weeklyStats,
      overall: {
        totalPuzzlesDone,
        totalCompletedDays,
        totalDays,
        completionRate: totalDays > 0 ? Math.round((totalCompletedDays / totalDays) * 100) : 0,
      },
      heatmapData,
      puzzleRatingHistory: finalPuzzleHistory,
      rapidRatingHistory: finalRapidHistory,
      patterns: {
        openingPerformance,
        lossReasonDistribution: lossReasonCounts,
        weeklyAccuracy,
        insights: {
          thrownLeads,
          timeLosses,
          longGameVulnerability: highMoveLosses > 2,
          tacticalConsistency: analyzedRapidGames.length > 0 &&
            (analyzedRapidGames.filter(g => (g.blunders || 0) === 0).length / analyzedRapidGames.length) > 0.5
        }
      }
    });
  } catch (error) {
    console.error('Error fetching stats:', error);
    return NextResponse.json({ error: 'Failed to fetch stats' }, { status: 500 });
  }
}
