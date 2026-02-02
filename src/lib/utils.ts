import { clsx, type ClassValue } from 'clsx';
import { twMerge } from 'tailwind-merge';
import { format, parseISO, isWithinInterval, startOfDay, isSameDay } from 'date-fns';
import { WEEKS_DATA, DAY_THEME_MAPPING } from '@/data/plan-data';

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export function formatDate(date: Date | string, formatStr: string = 'MMM d, yyyy'): string {
  const d = typeof date === 'string' ? parseISO(date) : date;
  return format(d, formatStr);
}

export function getCurrentWeek(): typeof WEEKS_DATA[0] | null {
  const today = startOfDay(new Date());
  return WEEKS_DATA.find(week => {
    const start = parseISO(week.startDate);
    const end = parseISO(week.endDate);
    return isWithinInterval(today, { start, end });
  }) || null;
}

export function getWeekByNumber(weekNumber: number): typeof WEEKS_DATA[0] | null {
  return WEEKS_DATA.find(w => w.weekNumber === weekNumber) || null;
}

export function getTodayTheme(): { theme: string; themeType: 'A' | 'B' } | null {
  const currentWeek = getCurrentWeek();
  if (!currentWeek) return null;

  const dayName = format(new Date(), 'EEE') as keyof typeof DAY_THEME_MAPPING;
  const themeType = DAY_THEME_MAPPING[dayName];
  const theme = themeType === 'A' ? currentWeek.themeA : currentWeek.themeB;

  return { theme, themeType };
}

export function isRapidGameDay(): boolean {
  const dayName = format(new Date(), 'EEE');
  return ['Wed', 'Fri', 'Sun'].includes(dayName);
}

export function isOTBDay(): boolean {
  const dayName = format(new Date(), 'EEE');
  return dayName === 'Tue';
}

export function isReviewDay(): boolean {
  const dayName = format(new Date(), 'EEE');
  return dayName === 'Wed';
}

export function calculateWinRate(wins: number, draws: number, losses: number): number {
  const total = wins + draws + losses;
  if (total === 0) return 0;
  return Math.round((wins / total) * 100);
}

export function formatRecord(wins: number, draws: number, losses: number): string {
  return `${wins}W-${draws}D-${losses}L`;
}

export function getStreakCount(completedDates: Date[]): number {
  if (completedDates.length === 0) return 0;

  const sorted = completedDates.sort((a, b) => b.getTime() - a.getTime());
  const today = startOfDay(new Date());

  let streak = 0;
  let checkDate = today;

  for (const date of sorted) {
    const d = startOfDay(date);
    if (isSameDay(d, checkDate)) {
      streak++;
      checkDate = new Date(checkDate);
      checkDate.setDate(checkDate.getDate() - 1);
    } else if (d < checkDate) {
      break;
    }
  }

  return streak;
}

export function getDayOfWeek(date: Date | string): string {
  const d = typeof date === 'string' ? parseISO(date) : date;
  return format(d, 'EEE');
}

export function generateDateRange(startDate: string, endDate: string): Date[] {
  const dates: Date[] = [];
  const start = parseISO(startDate);
  const end = parseISO(endDate);

  let current = start;
  while (current <= end) {
    dates.push(new Date(current));
    current.setDate(current.getDate() + 1);
  }

  return dates;
}
