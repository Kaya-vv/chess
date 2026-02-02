import { NextResponse } from 'next/server';
import { prisma } from '@/lib/db';

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const search = searchParams.get('search');
    const source = searchParams.get('source');
    const opening = searchParams.get('opening');

    const where: Record<string, unknown> = {};

    if (search) {
      where.content = {
        contains: search,
      };
    }

    if (source) {
      where.source = source;
    }

    if (opening) {
      where.opening = opening;
    }

    const takeaways = await prisma.takeaway.findMany({
      where,
      orderBy: { date: 'desc' },
    });

    return NextResponse.json(takeaways);
  } catch (error) {
    console.error('Error fetching takeaways:', error);
    return NextResponse.json({ error: 'Failed to fetch takeaways' }, { status: 500 });
  }
}

export async function POST(request: Request) {
  try {
    const data = await request.json();

    const takeaway = await prisma.takeaway.create({
      data: {
        ...data,
        date: new Date(data.date || new Date()),
      },
    });

    return NextResponse.json(takeaway);
  } catch (error) {
    console.error('Error creating takeaway:', error);
    return NextResponse.json({ error: 'Failed to create takeaway' }, { status: 500 });
  }
}
