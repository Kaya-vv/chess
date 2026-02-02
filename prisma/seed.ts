import { PrismaClient } from '@prisma/client';
import { addDays, format, parseISO } from 'date-fns';

const prisma = new PrismaClient();

const WEEKS_DATA = [
  {
    weekNumber: 1,
    startDate: '2026-02-02',
    endDate: '2026-02-08',
    themeA: 'Pins (absolute and relative)',
    themeB: 'Forks (especially knight and queen forks)',
  },
  {
    weekNumber: 2,
    startDate: '2026-02-09',
    endDate: '2026-02-15',
    themeA: 'Discovered attacks (including discovered checks)',
    themeB: 'Deflection (luring pieces away from key squares)',
  },
  {
    weekNumber: 3,
    startDate: '2026-02-16',
    endDate: '2026-02-22',
    themeA: 'Removal of defender (destroying the guardian)',
    themeB: 'Overloaded pieces (defenders with too many jobs)',
  },
  {
    weekNumber: 4,
    startDate: '2026-02-23',
    endDate: '2026-03-01',
    themeA: 'Skewers (the reverse pin)',
    themeB: 'Zwischenzug / In-between moves (intermediate tactics)',
  },
  {
    weekNumber: 5,
    startDate: '2026-03-02',
    endDate: '2026-03-08',
    themeA: 'Back rank tactics (advanced versions)',
    themeB: 'Double attacks (creating multiple threats)',
  },
  {
    weekNumber: 6,
    startDate: '2026-03-09',
    endDate: '2026-03-15',
    themeA: 'Trapped pieces (no escape squares)',
    themeB: 'Attacking the king (basic king attacks)',
  },
  {
    weekNumber: 7,
    startDate: '2026-03-16',
    endDate: '2026-03-22',
    themeA: 'Checkmate patterns (smothered mate, back rank mate, etc.)',
    themeB: 'Greek gift sacrifice (Bxh7+ patterns)',
  },
  {
    weekNumber: 8,
    startDate: '2026-03-23',
    endDate: '2026-03-29',
    themeA: 'Mixed combinations (review of all patterns)',
    themeB: 'Advanced tactics (2-3 move combinations)',
  },
  {
    weekNumber: 9,
    startDate: '2026-03-30',
    endDate: '2026-04-05',
    themeA: 'Pawn breaks (undermining pawn structures)',
    themeB: 'Exploiting weak squares',
  },
  {
    weekNumber: 10,
    startDate: '2026-04-06',
    endDate: '2026-04-12',
    themeA: 'Knight outposts and domination',
    themeB: 'Bishop pair advantage',
  },
  {
    weekNumber: 11,
    startDate: '2026-04-13',
    endDate: '2026-04-19',
    themeA: 'Piece sacrifices for attack',
    themeB: 'Exchange sacrifices (rook for minor piece)',
  },
  {
    weekNumber: 12,
    startDate: '2026-04-20',
    endDate: '2026-04-26',
    themeA: 'Complex multi-move combinations',
    themeB: 'Final review - hardest puzzles (1600+ rated)',
  },
];

const DAY_THEME_MAPPING: Record<string, 'A' | 'B'> = {
  Mon: 'A',
  Tue: 'A',
  Wed: 'A',
  Thu: 'B',
  Fri: 'B',
  Sat: 'B',
  Sun: 'B',
};

async function main() {
  console.log('Seeding database...');

  // Clear existing data
  await prisma.dayEntry.deleteMany();
  await prisma.rapidGame.deleteMany();
  await prisma.oTBGame.deleteMany();
  await prisma.week.deleteMany();
  await prisma.plan.deleteMany();
  await prisma.review.deleteMany();
  await prisma.settings.deleteMany();

  // Create the plan
  const plan = await prisma.plan.create({
    data: {
      startDate: new Date('2026-02-02'),
      endDate: new Date('2026-04-27'),
      targetPuzzleRating: 1805,
      targetClubRanking: 12,
      currentPuzzleRating: 1605,
      currentRapidRating: 1200,
      currentClubRanking: 16,
      totalClubPlayers: 50,
      winsVsHigherRanked: 0,
      otbWins: 0,
      otbDraws: 0,
      otbLosses: 0,
    },
  });

  console.log(`Created plan: ${plan.id}`);

  // Create weeks and day entries
  for (const weekData of WEEKS_DATA) {
    const week = await prisma.week.create({
      data: {
        weekNumber: weekData.weekNumber,
        startDate: new Date(weekData.startDate),
        endDate: new Date(weekData.endDate),
        themeA: weekData.themeA,
        themeB: weekData.themeB,
        planId: plan.id,
      },
    });

    console.log(`Created week ${weekData.weekNumber}`);

    // Create day entries for this week
    const startDate = parseISO(weekData.startDate);
    for (let i = 0; i < 7; i++) {
      const date = addDays(startDate, i);
      const dayOfWeek = format(date, 'EEE');
      const themeType = DAY_THEME_MAPPING[dayOfWeek];
      const theme = themeType === 'A' ? weekData.themeA : weekData.themeB;

      await prisma.dayEntry.create({
        data: {
          date,
          dayOfWeek,
          theme,
          puzzlesDone: 0,
          completed: false,
          weekId: week.id,
        },
      });
    }
  }

  // Create review checkpoints
  await prisma.review.createMany({
    data: [
      { reviewType: 'week4', completed: false },
      { reviewType: 'week8', completed: false },
      { reviewType: 'final', completed: false },
    ],
  });

  console.log('Created review checkpoints');

  // Create default settings
  await prisma.settings.create({
    data: {
      dailyTacticsReminder: true,
      rapidGameReminder: true,
      otbReviewReminder: true,
      reminderTime: '09:00',
      theme: 'dark',
      passcodeEnabled: false,
    },
  });

  console.log('Created default settings');

  console.log('Seeding completed!');
}

main()
  .then(async () => {
    await prisma.$disconnect();
  })
  .catch(async (e) => {
    console.error(e);
    await prisma.$disconnect();
    process.exit(1);
  });
