import { NextResponse } from 'next/server';
import { prisma } from '@/lib/db';
import { startOfDay } from '@/lib/spaced-repetition';

export async function GET() {
  try {
    const today = startOfDay(new Date());

    const dueTakeaways = await prisma.takeaway.findMany({
      where: {
        OR: [
          { nextReviewDate: { lte: today } },
          { nextReviewDate: null },
        ],
      },
      orderBy: { date: 'asc' },
      take: 5,
    });

    return NextResponse.json(dueTakeaways);
  } catch (error) {
    console.error('Error fetching due takeaways:', error);
    return NextResponse.json({ error: 'Failed to fetch due takeaways' }, { status: 500 });
  }
}
