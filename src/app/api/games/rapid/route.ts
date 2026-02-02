import { NextResponse } from 'next/server';
import { prisma } from '@/lib/db';

export async function GET() {
  try {
    const games = await prisma.rapidGame.findMany({
      orderBy: { date: 'desc' },
      include: {
        week: true,
      },
    });

    return NextResponse.json(games);
  } catch (error) {
    console.error('Error fetching rapid games:', error);
    return NextResponse.json({ error: 'Failed to fetch rapid games' }, { status: 500 });
  }
}

export async function POST(request: Request) {
  try {
    const data = await request.json();

    // Find the current week
    const today = new Date();
    const week = await prisma.week.findFirst({
      where: {
        startDate: { lte: today },
        endDate: { gte: today },
      },
    });

    if (!week) {
      return NextResponse.json({ error: 'No active week found' }, { status: 400 });
    }

    const game = await prisma.rapidGame.create({
      data: {
        ...data,
        date: new Date(data.date || today),
        weekId: week.id,
      },
    });

    return NextResponse.json(game);
  } catch (error) {
    console.error('Error creating rapid game:', error);
    return NextResponse.json({ error: 'Failed to create rapid game' }, { status: 500 });
  }
}
