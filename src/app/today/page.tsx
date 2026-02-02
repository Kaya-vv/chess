'use client';

import { useEffect, useState, useRef } from 'react';
import { format } from 'date-fns';
import {
  Flame,
  Puzzle,
  CheckCircle2,
  Clock,
  Swords,
  Crown,
  AlertTriangle,
  ClipboardList,
  Circle,
  PartyPopper,
} from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { Progress } from '@/components/ui/progress';
import { Textarea } from '@/components/ui/textarea';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { cn } from '@/lib/utils';
import confetti from 'canvas-confetti';

interface DayEntry {
  id: string;
  date: string;
  dayOfWeek: string;
  theme: string;
  puzzlesDone: number;
  notes: string | null;
  completed: boolean;
  week: {
    weekNumber: number;
    themeA: string;
    themeB: string;
  };
}

interface Plan {
  currentPuzzleRating: number;
  targetPuzzleRating: number;
  currentClubRanking: number;
  targetClubRanking: number;
  totalClubPlayers: number;
  winsVsHigherRanked: number;
  otbWins: number;
  otbDraws: number;
  otbLosses: number;
}

interface RapidGame {
  id: string;
  date: string;
  result: string;
}

interface OTBGame {
  id: string;
  weekId: string;
  result: string;
  reviewed: boolean;
}

interface TodayData {
  dayEntry: DayEntry | null;
  plan: Plan | null;
  streak: number;
  showTiltWarning: boolean;
  todayRapidGame: RapidGame | null;
  todayOTBGame: OTBGame | null;
  dailyPuzzleTarget: number;
}

interface ChecklistItemProps {
  checked: boolean;
  label: string;
  sublabel?: string;
  progress?: string;
}

function ChecklistItem({ checked, label, sublabel, progress }: ChecklistItemProps) {
  return (
    <div className={cn(
      "flex items-start gap-3 p-3 rounded-lg transition-colors",
      checked ? "bg-emerald-500/10" : "bg-secondary/30"
    )}>
      {checked ? (
        <CheckCircle2 className="w-5 h-5 text-emerald-500 mt-0.5 flex-shrink-0" />
      ) : (
        <Circle className="w-5 h-5 text-muted-foreground mt-0.5 flex-shrink-0" />
      )}
      <div className="flex-1 min-w-0">
        <div className="flex items-center justify-between gap-2">
          <p className={cn(
            "font-medium",
            checked && "text-emerald-400"
          )}>
            {label}
          </p>
          {progress && (
            <span className={cn(
              "text-sm font-mono",
              checked ? "text-emerald-400" : "text-muted-foreground"
            )}>
              {progress}
            </span>
          )}
        </div>
        {sublabel && (
          <p className="text-sm text-muted-foreground mt-0.5">{sublabel}</p>
        )}
      </div>
    </div>
  );
}

export default function TodayPage() {
  const [data, setData] = useState<TodayData | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [puzzleCount, setPuzzleCount] = useState(0);
  const [notes, setNotes] = useState('');
  const [showTiltModal, setShowTiltModal] = useState(false);
  const hasTriggeredCelebration = useRef(false);

  const dailyTarget = data?.dailyPuzzleTarget || 15;

  const fetchData = async () => {
    try {
      const res = await fetch('/api/today');
      const json = await res.json();
      setData(json);
      setPuzzleCount(json.dayEntry?.puzzlesDone || 0);
      setNotes(json.dayEntry?.notes || '');
      if (json.showTiltWarning) {
        setShowTiltModal(true);
      }
    } catch (error) {
      console.error('Error fetching today data:', error);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
  }, []);

  // Auto-celebration when reaching puzzle target
  useEffect(() => {
    if (
      puzzleCount >= dailyTarget &&
      !hasTriggeredCelebration.current &&
      data?.dayEntry &&
      !data.dayEntry.completed
    ) {
      hasTriggeredCelebration.current = true;
      // Trigger confetti
      confetti({
        particleCount: 100,
        spread: 70,
        origin: { y: 0.6 },
        colors: ['#22c55e', '#16a34a', '#15803d'],
      });
      // Auto-save as complete
      handleSave(true);
    }
  }, [puzzleCount, dailyTarget, data?.dayEntry?.completed]);

  const handleSave = async (markComplete = false) => {
    if (!data?.dayEntry) return;

    setSaving(true);
    try {
      const res = await fetch(`/api/days/${data.dayEntry.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          puzzlesDone: puzzleCount,
          notes,
          completed: markComplete ? true : data.dayEntry.completed,
        }),
      });

      if (res.ok) {
        if (markComplete && !data.dayEntry.completed) {
          // Celebration confetti!
          confetti({
            particleCount: 100,
            spread: 70,
            origin: { y: 0.6 },
            colors: ['#22c55e', '#16a34a', '#15803d'],
          });
        }
        fetchData();
      }
    } catch (error) {
      console.error('Error saving:', error);
    } finally {
      setSaving(false);
    }
  };

  const today = new Date();
  const dayName = format(today, 'EEEE');
  const dateStr = format(today, 'MMMM d, yyyy');

  const isRapidDay = ['Wednesday', 'Friday', 'Sunday'].includes(dayName);
  const isOTBDay = dayName === 'Tuesday';
  const isReviewDay = dayName === 'Wednesday';

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-[60vh]">
        <div className="animate-pulse text-muted-foreground">Loading...</div>
      </div>
    );
  }

  const { dayEntry, plan, streak, todayRapidGame, todayOTBGame } = data || {};
  const puzzleProgress = Math.min((puzzleCount / dailyTarget) * 100, 100);
  const puzzleTargetReached = puzzleCount >= dailyTarget;

  // Determine theme name (simplified)
  const themeName = dayEntry?.theme?.split(' ')[0] || 'tactic';

  // Check if all tasks are complete
  const allTasksComplete = puzzleTargetReached &&
    (!isRapidDay || !!todayRapidGame) &&
    (!isOTBDay || !!todayOTBGame) &&
    (!isReviewDay || todayOTBGame?.reviewed);

  return (
    <div className="space-y-6 animate-slide-up">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">{dayName}</h1>
          <p className="text-muted-foreground">{dateStr}</p>
        </div>

        {/* Streak Badge */}
        {streak !== undefined && streak > 0 && (
          <div className="flex items-center gap-2 px-4 py-2 rounded-full bg-orange-500/10 border border-orange-500/20">
            <Flame className="w-5 h-5 text-orange-500" />
            <span className="font-bold text-orange-500 stat-number">
              {streak} day streak
            </span>
          </div>
        )}
      </div>

      {/* Quick Stats */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <Card className="card-hover">
          <CardContent className="p-4">
            <div className="flex items-center gap-3">
              <div className="p-2 rounded-lg bg-primary/10">
                <Puzzle className="w-5 h-5 text-primary" />
              </div>
              <div>
                <p className="text-2xl font-bold stat-number">
                  {plan?.currentPuzzleRating || 1605}
                </p>
                <p className="text-xs text-muted-foreground">Puzzle Rating</p>
              </div>
            </div>
          </CardContent>
        </Card>

        <Card className="card-hover">
          <CardContent className="p-4">
            <div className="flex items-center gap-3">
              <div className="p-2 rounded-lg bg-amber-500/10">
                <Crown className="w-5 h-5 text-amber-500" />
              </div>
              <div>
                <p className="text-2xl font-bold stat-number">
                  #{plan?.currentClubRanking || 16}
                </p>
                <p className="text-xs text-muted-foreground">
                  Club Rank / {plan?.totalClubPlayers || 50}
                </p>
              </div>
            </div>
          </CardContent>
        </Card>

        <Card className="card-hover">
          <CardContent className="p-4">
            <div className="flex items-center gap-3">
              <div className="p-2 rounded-lg bg-emerald-500/10">
                <Swords className="w-5 h-5 text-emerald-500" />
              </div>
              <div>
                <p className="text-2xl font-bold stat-number">
                  {plan?.winsVsHigherRanked || 0}
                </p>
                <p className="text-xs text-muted-foreground">vs Higher Ranked</p>
              </div>
            </div>
          </CardContent>
        </Card>

        <Card className="card-hover">
          <CardContent className="p-4">
            <div className="flex items-center gap-3">
              <div className="p-2 rounded-lg bg-blue-500/10">
                <Swords className="w-5 h-5 text-blue-500" />
              </div>
              <div>
                <p className="text-2xl font-bold stat-number">
                  {plan?.otbWins || 0}-{plan?.otbDraws || 0}-{plan?.otbLosses || 0}
                </p>
                <p className="text-xs text-muted-foreground">OTB Record</p>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Today's Checklist Card */}
      {dayEntry ? (
        <Card className={cn(
          'border-2',
          allTasksComplete && 'border-emerald-500/50 bg-emerald-500/5'
        )}>
          <CardHeader className="pb-4">
            <div className="flex items-center justify-between">
              <div>
                <CardTitle className="flex items-center gap-2">
                  <ClipboardList className="w-5 h-5 text-primary" />
                  Today's Checklist
                </CardTitle>
                <p className="text-sm text-muted-foreground mt-1">
                  Week {dayEntry.week.weekNumber} &bull; {dayName}
                </p>
              </div>
              {allTasksComplete && (
                <Badge variant="success" className="gap-1">
                  <PartyPopper className="w-3 h-3" />
                  Day Complete!
                </Badge>
              )}
            </div>
          </CardHeader>
          <CardContent className="space-y-6">
            {/* Progress Bar */}
            <div className="space-y-2">
              <div className="flex items-center justify-between text-sm">
                <span className="text-muted-foreground">Puzzle Progress</span>
                <span className={cn(
                  "font-mono font-medium",
                  puzzleTargetReached ? "text-emerald-400" : "text-foreground"
                )}>
                  {puzzleCount}/{dailyTarget} puzzles
                </span>
              </div>
              <Progress
                value={puzzleProgress}
                className={cn(
                  "h-3",
                  puzzleTargetReached && "[&>div]:bg-emerald-500"
                )}
              />
              {puzzleTargetReached && (
                <p className="text-sm text-emerald-400 font-medium flex items-center gap-1">
                  <CheckCircle2 className="w-4 h-4" />
                  Target reached!
                </p>
              )}
            </div>

            {/* Checklist Items */}
            <div className="space-y-2">
              {/* Puzzle Task - Always shown */}
              <ChecklistItem
                checked={puzzleTargetReached}
                label={`Complete ${dailyTarget} ${themeName} puzzles`}
                progress={`${puzzleCount}/${dailyTarget}`}
              />

              {/* Rapid Game - Wed/Fri/Sun only */}
              {isRapidDay && (
                <ChecklistItem
                  checked={!!todayRapidGame}
                  label="Play 1 rapid game"
                  sublabel="Analyze it afterwards"
                />
              )}

              {/* OTB Game - Tuesday only */}
              {isOTBDay && (
                <ChecklistItem
                  checked={!!todayOTBGame}
                  label="Play OTB game at club"
                />
              )}

              {/* OTB Review - Wednesday only */}
              {isReviewDay && (
                <ChecklistItem
                  checked={!!todayOTBGame?.reviewed}
                  label="Review this week's OTB game"
                  sublabel="Your brain first, then engine"
                />
              )}
            </div>

            {/* Puzzle Input */}
            <div className="space-y-3 pt-2 border-t border-border/50">
              <label className="text-sm font-medium">Add Puzzles</label>
              <div className="flex items-center gap-3">
                <Button
                  variant="outline"
                  size="icon"
                  onClick={() => setPuzzleCount(Math.max(0, puzzleCount - 5))}
                  disabled={saving}
                >
                  -5
                </Button>
                <Input
                  type="number"
                  value={puzzleCount}
                  onChange={(e) => setPuzzleCount(parseInt(e.target.value) || 0)}
                  className="w-24 text-center text-lg font-mono"
                  min={0}
                />
                <Button
                  variant="outline"
                  size="icon"
                  onClick={() => setPuzzleCount(puzzleCount + 5)}
                  disabled={saving}
                >
                  +5
                </Button>
                <Button
                  variant="outline"
                  size="icon"
                  onClick={() => setPuzzleCount(puzzleCount + 10)}
                  disabled={saving}
                >
                  +10
                </Button>
              </div>
            </div>

            {/* Notes */}
            <div className="space-y-3">
              <label className="text-sm font-medium">Notes (optional)</label>
              <Textarea
                placeholder="Any insights or observations from today's puzzles..."
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                className="min-h-[80px]"
              />
            </div>

            {/* Action Buttons */}
            <div className="flex flex-col sm:flex-row gap-3">
              <Button
                onClick={() => handleSave(false)}
                variant="secondary"
                disabled={saving}
                className="flex-1"
              >
                {saving ? 'Saving...' : 'Save Progress'}
              </Button>
              <Button
                onClick={() => handleSave(true)}
                variant={dayEntry.completed ? 'outline' : 'success'}
                disabled={saving}
                className="flex-1"
              >
                <CheckCircle2 className="w-4 h-4 mr-2" />
                {dayEntry.completed ? 'Already Complete!' : 'Mark Complete'}
              </Button>
            </div>
          </CardContent>
        </Card>
      ) : (
        <Card>
          <CardContent className="p-8 text-center">
            <p className="text-muted-foreground">
              No training scheduled for today, or the plan hasn't started yet.
            </p>
          </CardContent>
        </Card>
      )}

      {/* Day Reminders */}
      <div className="grid md:grid-cols-2 gap-4">
        {isRapidDay && (
          <Card className="border-blue-500/30 bg-blue-500/5">
            <CardContent className="p-4">
              <div className="flex items-start gap-3">
                <div className="p-2 rounded-lg bg-blue-500/10">
                  <Clock className="w-5 h-5 text-blue-500" />
                </div>
                <div>
                  <p className="font-medium text-blue-400">Rapid Game Day</p>
                  <p className="text-sm text-muted-foreground">
                    Play ONE rapid game on Chess.com. Analyze it deeply afterwards.
                  </p>
                </div>
              </div>
            </CardContent>
          </Card>
        )}

        {isOTBDay && (
          <Card className="border-amber-500/30 bg-amber-500/5">
            <CardContent className="p-4">
              <div className="flex items-start gap-3">
                <div className="p-2 rounded-lg bg-amber-500/10">
                  <Crown className="w-5 h-5 text-amber-500" />
                </div>
                <div>
                  <p className="font-medium text-amber-400">OTB Club Night</p>
                  <p className="text-sm text-muted-foreground">
                    Good luck at the club! Log your game result after.
                  </p>
                </div>
              </div>
            </CardContent>
          </Card>
        )}

        {isReviewDay && (
          <Card className="border-purple-500/30 bg-purple-500/5">
            <CardContent className="p-4">
              <div className="flex items-start gap-3">
                <div className="p-2 rounded-lg bg-purple-500/10">
                  <Puzzle className="w-5 h-5 text-purple-500" />
                </div>
                <div>
                  <p className="font-medium text-purple-400">Review Day</p>
                  <p className="text-sm text-muted-foreground">
                    Review this week's OTB game. Your brain first, then engine.
                  </p>
                </div>
              </div>
            </CardContent>
          </Card>
        )}
      </div>

      {/* Tilt Guard Modal */}
      <Dialog open={showTiltModal} onOpenChange={setShowTiltModal}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2 text-amber-500">
              <AlertTriangle className="w-5 h-5" />
              Tilt Warning
            </DialogTitle>
            <DialogDescription className="space-y-4 pt-4">
              <p>
                You've had a couple of tough games recently. That's completely normal.
              </p>
              <p className="font-medium">
                Remember: <span className="text-foreground">No blitz spam.</span>
              </p>
              <div className="p-4 rounded-lg bg-secondary/50 border border-border/50">
                <p className="text-sm">
                  Try one of these instead:
                </p>
                <ul className="mt-2 space-y-1 text-sm text-muted-foreground">
                  <li>- Do some puzzles (they're actually fun)</li>
                  <li>- Take a walk and clear your head</li>
                  <li>- Watch a master game in your openings</li>
                  <li>- Come back tomorrow with fresh eyes</li>
                </ul>
              </div>
            </DialogDescription>
          </DialogHeader>
          <div className="flex justify-end">
            <Button onClick={() => setShowTiltModal(false)}>
              Got it, thanks
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
