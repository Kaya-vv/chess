import { NextResponse } from 'next/server';
import { prisma } from '@/lib/db';

export async function GET() {
  try {
    const deadStreaks = await prisma.deadStreak.findMany({
      orderBy: { length: 'desc' },
    });

    return NextResponse.json(deadStreaks);
  } catch (error) {
    console.error('Error fetching dead streaks:', error);
    return NextResponse.json({ error: 'Failed to fetch dead streaks' }, { status: 500 });
  }
}

export async function POST(request: Request) {
  try {
    const data = await request.json();

    const deadStreak = await prisma.deadStreak.create({
      data: {
        length: data.length,
        startDate: new Date(data.startDate),
        endDate: new Date(data.endDate),
        reason: data.reason || null,
      },
    });

    return NextResponse.json(deadStreak);
  } catch (error) {
    console.error('Error creating dead streak:', error);
    return NextResponse.json({ error: 'Failed to create dead streak' }, { status: 500 });
  }
}
