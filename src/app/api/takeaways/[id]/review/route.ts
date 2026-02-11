import { NextResponse } from 'next/server';
import { prisma } from '@/lib/db';
import { computeNextReview, addDays } from '@/lib/spaced-repetition';
import type { ReviewQuality } from '@/lib/spaced-repetition';

export async function PATCH(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    const { quality } = await request.json() as { quality: ReviewQuality };

    if (!['easy', 'hard', 'forgot'].includes(quality)) {
      return NextResponse.json({ error: 'Invalid quality. Must be easy, hard, or forgot.' }, { status: 400 });
    }

    const takeaway = await prisma.takeaway.findUnique({ where: { id } });
    if (!takeaway) {
      return NextResponse.json({ error: 'Takeaway not found' }, { status: 404 });
    }

    const { interval, easeFactor } = computeNextReview(
      takeaway.interval,
      takeaway.easeFactor,
      quality
    );
    const nextReviewDate = addDays(new Date(), interval);

    const updated = await prisma.takeaway.update({
      where: { id },
      data: {
        interval,
        easeFactor,
        nextReviewDate,
        reviewCount: { increment: 1 },
      },
    });

    return NextResponse.json(updated);
  } catch (error) {
    console.error('Error reviewing takeaway:', error);
    return NextResponse.json({ error: 'Failed to review takeaway' }, { status: 500 });
  }
}
