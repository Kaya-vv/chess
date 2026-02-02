'use client';

import { useEffect, useState } from 'react';
import { format, parseISO } from 'date-fns';
import { Skull, Calendar, Flame } from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { cn } from '@/lib/utils';

interface DeadStreak {
  id: string;
  length: number;
  startDate: string;
  endDate: string;
  reason: string | null;
  createdAt: string;
}

interface StreakGraveyardProps {
  className?: string;
}

export function StreakGraveyard({ className }: StreakGraveyardProps) {
  const [deadStreaks, setDeadStreaks] = useState<DeadStreak[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetchDeadStreaks = async () => {
      try {
        const res = await fetch('/api/streaks');
        const data = await res.json();
        setDeadStreaks(data);
      } catch (error) {
        console.error('Error fetching dead streaks:', error);
      } finally {
        setLoading(false);
      }
    };

    fetchDeadStreaks();
  }, []);

  if (loading) {
    return (
      <Card className={cn('opacity-60', className)}>
        <CardHeader className="pb-3">
          <CardTitle className="flex items-center gap-2 text-lg text-muted-foreground">
            <Skull className="w-5 h-5" />
            Streak Graveyard
          </CardTitle>
        </CardHeader>
        <CardContent>
          <p className="text-sm text-muted-foreground animate-pulse">Loading...</p>
        </CardContent>
      </Card>
    );
  }

  if (deadStreaks.length === 0) {
    return (
      <Card className={cn('border-emerald-500/20 bg-emerald-500/5', className)}>
        <CardHeader className="pb-3">
          <CardTitle className="flex items-center gap-2 text-lg text-emerald-400">
            <Flame className="w-5 h-5" />
            Streak Graveyard
          </CardTitle>
        </CardHeader>
        <CardContent>
          <p className="text-sm text-muted-foreground">
            No broken streaks yet. Keep it that way!
          </p>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card className={cn('border-zinc-700/50 bg-zinc-900/50', className)}>
      <CardHeader className="pb-3">
        <CardTitle className="flex items-center gap-2 text-lg text-zinc-400">
          <Skull className="w-5 h-5" />
          Streak Graveyard
          <span className="text-sm font-normal text-zinc-500">
            ({deadStreaks.length} fallen)
          </span>
        </CardTitle>
      </CardHeader>
      <CardContent>
        <div className="space-y-3">
          {deadStreaks.map((streak) => (
            <Tombstone key={streak.id} streak={streak} />
          ))}
        </div>
      </CardContent>
    </Card>
  );
}

function Tombstone({ streak }: { streak: DeadStreak }) {
  const startDate = parseISO(streak.startDate);
  const endDate = parseISO(streak.endDate);

  return (
    <div className="relative p-4 rounded-lg bg-zinc-800/50 border border-zinc-700/50 group hover:bg-zinc-800/70 transition-colors">
      {/* Crossed out effect */}
      <div className="absolute inset-0 flex items-center justify-center pointer-events-none opacity-10">
        <div className="w-full h-0.5 bg-zinc-500 rotate-[-3deg]" />
      </div>

      <div className="flex items-center gap-4">
        {/* Streak length badge */}
        <div className="flex flex-col items-center justify-center w-16 h-16 rounded-lg bg-zinc-900 border border-zinc-700">
          <span className="text-2xl font-bold text-zinc-400 stat-number">
            {streak.length}
          </span>
          <span className="text-xs text-zinc-500">days</span>
        </div>

        {/* Details */}
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2 text-zinc-400">
            <Calendar className="w-4 h-4 text-zinc-500" />
            <span className="text-sm">
              {format(startDate, 'MMM d')} - {format(endDate, 'MMM d, yyyy')}
            </span>
          </div>
          {streak.reason && (
            <p className="text-xs text-zinc-500 mt-1 line-clamp-1">
              "{streak.reason}"
            </p>
          )}
        </div>

        {/* RIP marker */}
        <div className="text-zinc-600 text-xs font-mono">
          R.I.P.
        </div>
      </div>
    </div>
  );
}
