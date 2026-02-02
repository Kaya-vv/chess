import { NextResponse } from 'next/server';
import { prisma } from '@/lib/db';

export async function GET() {
  try {
    const games = await prisma.oTBGame.findMany({
      orderBy: { date: 'desc' },
      include: {
        week: true,
      },
    });

    return NextResponse.json(games);
  } catch (error) {
    console.error('Error fetching OTB games:', error);
    return NextResponse.json({ error: 'Failed to fetch OTB games' }, { status: 500 });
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

    // Check if an OTB game already exists for this week
    const existingGame = await prisma.oTBGame.findUnique({
      where: { weekId: week.id },
    });

    if (existingGame) {
      // Update existing game
      const updated = await prisma.oTBGame.update({
        where: { id: existingGame.id },
        data: {
          ...data,
          date: new Date(data.date || today),
        },
      });
      return NextResponse.json(updated);
    }

    const game = await prisma.oTBGame.create({
      data: {
        ...data,
        date: new Date(data.date || today),
        weekId: week.id,
      },
    });

    // Update plan stats if it's a win against higher-ranked
    if (game.wasHigherRanked && game.result === 'win') {
      await prisma.plan.updateMany({
        data: {
          winsVsHigherRanked: { increment: 1 },
        },
      });
    }

    // Update OTB record
    const plan = await prisma.plan.findFirst();
    if (plan) {
      const updateData: Record<string, unknown> = {};
      if (game.result === 'win') updateData.otbWins = { increment: 1 };
      if (game.result === 'draw') updateData.otbDraws = { increment: 1 };
      if (game.result === 'loss') updateData.otbLosses = { increment: 1 };

      await prisma.plan.update({
        where: { id: plan.id },
        data: updateData,
      });
    }

    return NextResponse.json(game);
  } catch (error) {
    console.error('Error creating OTB game:', error);
    return NextResponse.json({ error: 'Failed to create OTB game' }, { status: 500 });
  }
}
