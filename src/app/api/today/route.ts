import { NextResponse } from 'next/server';
import { prisma } from '@/lib/db';
import { startOfDay, endOfDay } from 'date-fns';
import { DAILY_PUZZLE_TARGET, RAPID_GAME_DAYS, OTB_GAME_DAY } from '@/data/plan-data';
import { computePatterns } from '@/lib/pattern-engine';
import { generateBriefing } from '@/lib/pre-game-briefing';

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

    // Get settings for configurable schedule
    const settings = await prisma.settings.findFirst();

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

    // Generate pre-game briefing from player patterns
    let briefing = null;
    try {
      const allGames = await prisma.rapidGame.findMany({
        orderBy: { date: 'desc' },
        select: {
          id: true, result: true, opening: true, accuracy: true,
          blunders: true, mistakes: true, inaccuracies: true,
          lossReason: true, analyzed: true, opponentRating: true,
          openingAccuracy: true, middlegameAccuracy: true, endgameAccuracy: true,
          criticalMoments: true, clockData: true, blunderTypes: true,
          date: true, timeManagement: true, suggestedReflection: true,
        },
      });

      const gameRecords = allGames.map(g => ({
        ...g,
        date: g.date.toISOString(),
      }));

      const patterns = computePatterns(gameRecords, plan?.currentRapidRating ?? undefined);

      // Extract last game's advice from suggestedReflection JSON
      let lastGameAdvice: string[] | null = null;
      if (allGames.length > 0 && allGames[0].suggestedReflection) {
        try {
          const reflection = JSON.parse(allGames[0].suggestedReflection);
          if (reflection.advice && Array.isArray(reflection.advice)) {
            lastGameAdvice = reflection.advice;
          }
        } catch { /* ignore parse errors */ }
      }

      briefing = generateBriefing(patterns, lastGameAdvice);
    } catch (e) {
      console.error('Error generating briefing:', e);
    }

    // Use DB settings if available, fall back to hardcoded defaults
    const puzzleTarget = settings?.dailyPuzzleTarget ?? DAILY_PUZZLE_TARGET;
    const rapidDays = settings?.rapidGameDays
      ? settings.rapidGameDays.split(',').map(d => d.trim())
      : [...RAPID_GAME_DAYS];
    const otbDay = settings?.otbGameDay ?? OTB_GAME_DAY;
    const openings = settings?.openingRepertoire
      ? settings.openingRepertoire.split(',').map(o => o.trim())
      : undefined;

    return NextResponse.json({
      dayEntry,
      plan,
      streak,
      showTiltWarning,
      recentGames,
      todayRapidGame,
      todayOTBGame,
      dailyPuzzleTarget: puzzleTarget,
      briefing,
      schedule: {
        rapidGameDays: rapidDays,
        otbGameDay: otbDay,
        openings,
      },
    });
  } catch (error) {
    console.error('Error fetching today data:', error);
    return NextResponse.json({ error: 'Failed to fetch today data' }, { status: 500 });
  }
}
