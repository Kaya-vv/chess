import { NextResponse } from 'next/server';
import { prisma } from '@/lib/db';
import { DAILY_PUZZLE_TARGET } from '@/data/plan-data';

export async function PATCH(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    const data = await request.json();

    // Auto-complete if puzzle target reached
    if (data.puzzlesDone !== undefined && data.puzzlesDone >= DAILY_PUZZLE_TARGET) {
      data.completed = true;
    }

    const updated = await prisma.dayEntry.update({
      where: { id },
      data,
    });

    return NextResponse.json(updated);
  } catch (error) {
    console.error('Error updating day entry:', error);
    return NextResponse.json({ error: 'Failed to update day entry' }, { status: 500 });
  }
}

export async function GET(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;

    const dayEntry = await prisma.dayEntry.findUnique({
      where: { id },
      include: {
        week: true,
      },
    });

    if (!dayEntry) {
      return NextResponse.json({ error: 'Day entry not found' }, { status: 404 });
    }

    return NextResponse.json(dayEntry);
  } catch (error) {
    console.error('Error fetching day entry:', error);
    return NextResponse.json({ error: 'Failed to fetch day entry' }, { status: 500 });
  }
}
