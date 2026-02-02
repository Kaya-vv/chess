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

    return NextResponse.json(updated);
  } catch (error) {
    console.error('Error updating plan:', error);
    return NextResponse.json({ error: 'Failed to update plan' }, { status: 500 });
  }
}
