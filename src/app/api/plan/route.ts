import { NextResponse } from 'next/server';
import { prisma } from '@/lib/db';

export async function GET() {
  try {
    const plan = await prisma.plan.findFirst({
      include: {
        weeks: {
          orderBy: { weekNumber: 'asc' },
          include: {
            dayEntries: {
              orderBy: { date: 'asc' },
            },
            rapidGames: {
              orderBy: { date: 'asc' },
            },
            otbGame: true,
          },
        },
      },
    });

    if (!plan) {
      return NextResponse.json({ error: 'Plan not found' }, { status: 404 });
    }

    return NextResponse.json(plan);
  } catch (error) {
    console.error('Error fetching plan:', error);
    return NextResponse.json({ error: 'Failed to fetch plan' }, { status: 500 });
  }
}

export async function PATCH(request: Request) {
  try {
    const data = await request.json();
    const plan = await prisma.plan.findFirst();

    if (!plan) {
      return NextResponse.json({ error: 'Plan not found' }, { status: 404 });
    }

    const updated = await prisma.plan.update({
      where: { id: plan.id },
      data,
    });

    // If puzzle rating was updated, also update the current week's puzzleEnd
    if (data.currentPuzzleRating !== undefined || data.currentRapidRating !== undefined) {
      const today = new Date();

      // Find the current week
      const currentWeek = await prisma.week.findFirst({
        where: {
          planId: plan.id,
          startDate: { lte: today },
          endDate: { gte: today },
        },
      });

      if (currentWeek) {
        const updateData: any = {};
        if (data.currentPuzzleRating !== undefined) {
          updateData.puzzleEnd = data.currentPuzzleRating;
          updateData.puzzleStart = currentWeek.puzzleStart ?? data.currentPuzzleRating;
        }
        if (data.currentRapidRating !== undefined) {
          updateData.rapidEnd = data.currentRapidRating;
          updateData.rapidStart = currentWeek.rapidStart ?? data.currentRapidRating;
        }

        await prisma.week.update({
          where: { id: currentWeek.id },
          data: updateData,
        });

        // ALSO update today's DayEntry for daily resolution history
        if (data.currentPuzzleRating !== undefined) {
          const startOfToday = new Date();
          startOfToday.setHours(0, 0, 0, 0);

          const todayEntry = await prisma.dayEntry.findFirst({
            where: {
              weekId: currentWeek.id,
              date: {
                gte: startOfToday,
                lt: new Date(startOfToday.getTime() + 24 * 60 * 60 * 1000)
              }
            }
          });

          if (todayEntry) {
            await prisma.dayEntry.update({
              where: { id: todayEntry.id },
              data: { puzzleRating: data.currentPuzzleRating }
            });
          }
        }
      }
    }

    return NextResponse.json(updated);
  } catch (error) {
    console.error('Error updating plan:', error);
    return NextResponse.json({ error: 'Failed to update plan' }, { status: 500 });
  }
}
