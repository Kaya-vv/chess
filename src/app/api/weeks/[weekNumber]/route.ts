import { NextResponse } from 'next/server';
import { prisma } from '@/lib/db';

export async function GET(
  request: Request,
  { params }: { params: Promise<{ weekNumber: string }> }
) {
  try {
    const { weekNumber } = await params;
    const weekNum = parseInt(weekNumber, 10);

    const week = await prisma.week.findFirst({
      where: { weekNumber: weekNum },
      include: {
        dayEntries: {
          orderBy: { date: 'asc' },
        },
        rapidGames: {
          orderBy: { date: 'asc' },
        },
        otbGame: true,
      },
    });

    if (!week) {
      return NextResponse.json({ error: 'Week not found' }, { status: 404 });
    }

    return NextResponse.json(week);
  } catch (error) {
    console.error('Error fetching week:', error);
    return NextResponse.json({ error: 'Failed to fetch week' }, { status: 500 });
  }
}

export async function PATCH(
  request: Request,
  { params }: { params: Promise<{ weekNumber: string }> }
) {
  try {
    const { weekNumber } = await params;
    const weekNum = parseInt(weekNumber, 10);
    const data = await request.json();

    const week = await prisma.week.findFirst({
      where: { weekNumber: weekNum },
      include: {
        dayEntries: true,
      },
    });

    if (!week) {
      return NextResponse.json({ error: 'Week not found' }, { status: 404 });
    }

    // Update the week record
    const updated = await prisma.week.update({
      where: { id: week.id },
      data,
    });

    // If themes were updated, also update DayEntry.theme for unfilled days
    if (data.themeA || data.themeB) {
      const dayThemeMapping: Record<string, 'A' | 'B'> = {
        Mon: 'A',
        Tue: 'A',
        Wed: 'A',
        Thu: 'B',
        Fri: 'B',
        Sat: 'B',
        Sun: 'B',
      };

      // Update each unfilled day entry with the new theme
      for (const dayEntry of week.dayEntries) {
        if (!dayEntry.completed) {
          const themeType = dayThemeMapping[dayEntry.dayOfWeek];
          const newTheme = themeType === 'A' ? data.themeA : data.themeB;

          if (newTheme) {
            await prisma.dayEntry.update({
              where: { id: dayEntry.id },
              data: { theme: newTheme },
            });
          }
        }
      }
    }

    return NextResponse.json(updated);
  } catch (error) {
    console.error('Error updating week:', error);
    return NextResponse.json({ error: 'Failed to update week' }, { status: 500 });
  }
}
