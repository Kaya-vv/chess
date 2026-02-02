'use client';

import { Flame, Award, Medal, Trophy } from 'lucide-react';
import { cn } from '@/lib/utils';

interface StreakBadgeProps {
  streak: number;
  showWarning?: boolean;
  className?: string;
}

export function StreakBadge({ streak, showWarning, className }: StreakBadgeProps) {
  if (streak <= 0) return null;

  const getBadgeLevel = () => {
    if (streak >= 30) return 'gold';
    if (streak >= 14) return 'silver';
    if (streak >= 7) return 'bronze';
    return 'none';
  };

  const level = getBadgeLevel();

  const getBadgeIcon = () => {
    switch (level) {
      case 'gold':
        return <Trophy className="w-5 h-5" />;
      case 'silver':
        return <Medal className="w-5 h-5" />;
      case 'bronze':
        return <Award className="w-5 h-5" />;
      default:
        return <Flame className="w-5 h-5" />;
    }
  };

  const getBadgeStyles = () => {
    switch (level) {
      case 'gold':
        return 'bg-amber-500/10 border-amber-500/30 text-amber-400';
      case 'silver':
        return 'bg-slate-400/10 border-slate-400/30 text-slate-300';
      case 'bronze':
        return 'bg-orange-700/10 border-orange-700/30 text-orange-500';
      default:
        return 'bg-orange-500/10 border-orange-500/20 text-orange-500';
    }
  };

  const getBadgeLabel = () => {
    switch (level) {
      case 'gold':
        return 'Gold';
      case 'silver':
        return 'Silver';
      case 'bronze':
        return 'Bronze';
      default:
        return null;
    }
  };

  const badgeLabel = getBadgeLabel();

  return (
    <div className={cn('space-y-1', className)}>
      <div
        className={cn(
          'flex items-center gap-2 px-4 py-2 rounded-full border',
          getBadgeStyles(),
          showWarning && 'animate-pulse'
        )}
      >
        {getBadgeIcon()}
        <span className="font-bold stat-number">
          {streak} day streak
        </span>
        {badgeLabel && (
          <span className="text-xs font-medium opacity-80">
            {badgeLabel}
          </span>
        )}
      </div>
      {showWarning && (
        <p className="text-xs text-amber-400 text-center animate-pulse">
          Last chance to keep your streak today!
        </p>
      )}
    </div>
  );
}

export function StreakMilestone({ streak }: { streak: number }) {
  const getNextMilestone = () => {
    if (streak < 7) return { days: 7 - streak, level: 'Bronze' };
    if (streak < 14) return { days: 14 - streak, level: 'Silver' };
    if (streak < 30) return { days: 30 - streak, level: 'Gold' };
    return null;
  };

  const nextMilestone = getNextMilestone();

  if (!nextMilestone) return null;

  return (
    <p className="text-xs text-muted-foreground">
      {nextMilestone.days} days to {nextMilestone.level} badge
    </p>
  );
}
