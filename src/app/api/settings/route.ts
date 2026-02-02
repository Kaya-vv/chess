import { NextResponse } from 'next/server';
import { prisma } from '@/lib/db';

export async function GET() {
  try {
    const settings = await prisma.settings.findFirst();

    if (!settings) {
      // Create default settings if none exist
      const newSettings = await prisma.settings.create({
        data: {
          dailyTacticsReminder: true,
          rapidGameReminder: true,
          otbReviewReminder: true,
          reminderTime: '09:00',
          theme: 'dark',
          passcodeEnabled: false,
        },
      });
      return NextResponse.json(newSettings);
    }

    return NextResponse.json(settings);
  } catch (error) {
    console.error('Error fetching settings:', error);
    return NextResponse.json({ error: 'Failed to fetch settings' }, { status: 500 });
  }
}

export async function PATCH(request: Request) {
  try {
    const data = await request.json();
    const settings = await prisma.settings.findFirst();

    if (!settings) {
      return NextResponse.json({ error: 'Settings not found' }, { status: 404 });
    }

    const updated = await prisma.settings.update({
      where: { id: settings.id },
      data,
    });

    return NextResponse.json(updated);
  } catch (error) {
    console.error('Error updating settings:', error);
    return NextResponse.json({ error: 'Failed to update settings' }, { status: 500 });
  }
}
