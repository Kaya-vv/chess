'use client';

import { useEffect, useState, useRef } from 'react';
import { format, isAfter, setHours, setMinutes } from 'date-fns';
import {
  Puzzle,
  CheckCircle2,
  Clock,
  Swords,
  Crown,
  AlertTriangle,
  ClipboardList,
  Circle,
  PartyPopper,
  Edit2,
  Save,
  X,
  Zap,
  Plus,
  Minus,
  Target,
  Brain,
  TrendingUp,
  TrendingDown,
  Crosshair,
  BookOpen,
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
import { StreakBadge, StreakMilestone } from '@/components/StreakBadge';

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
    themeARationale: string | null;
    themeBRationale: string | null;
    isAdaptive: boolean;
  };
}

interface Plan {
  currentPuzzleRating: number;
  targetPuzzleRating: number;
  currentRapidRating: number;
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

interface BriefingItem {
  icon: 'target' | 'swords' | 'clock' | 'brain' | 'trending';
  label: string;
  message: string;
  priority: number;
}

interface PreGameBriefing {
  items: BriefingItem[];
  hasData: boolean;
}

interface Schedule {
  rapidGameDays: string[];
  otbGameDay: string | null;
  openings?: string[];
}

interface TodayData {
  dayEntry: DayEntry | null;
  plan: Plan | null;
  streak: number;
  showTiltWarning: boolean;
  todayRapidGame: RapidGame | null;
  todayOTBGame: OTBGame | null;
  dailyPuzzleTarget: number;
  briefing: PreGameBriefing | null;
  schedule?: Schedule;
}

interface ChecklistItemProps {
  checked: boolean;
  label: string;
  sublabel?: string;
  progress?: string;
  onClick?: () => void;
  clickable?: boolean;
}

function ChecklistItem({ checked, label, sublabel, progress, onClick, clickable = false }: ChecklistItemProps) {
  return (
    <div
      className={cn(
        "flex items-start gap-3 p-3 rounded-lg transition-colors",
        checked ? "bg-emerald-500/10" : "bg-secondary/30",
        clickable && !checked && "cursor-pointer hover:bg-secondary/50"
      )}
      onClick={!checked && clickable ? onClick : undefined}
    >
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

  // Edit mode states for ratings
  const [editingPuzzleRating, setEditingPuzzleRating] = useState(false);
  const [editingRapidRating, setEditingRapidRating] = useState(false);
  const [editingClubRank, setEditingClubRank] = useState(false);
  const [tempPuzzleRating, setTempPuzzleRating] = useState(0);
  const [tempRapidRating, setTempRapidRating] = useState(0);
  const [tempClubRank, setTempClubRank] = useState(0);
  const [updatingRating, setUpdatingRating] = useState(false);

  // Takeaway review states
  const [dueTakeaways, setDueTakeaways] = useState<Array<{
    id: string;
    content: string;
    source: string;
    opening: string | null;
    mistakeType: string | null;
  }>>([]);
  const [reviewingTakeaway, setReviewingTakeaway] = useState<string | null>(null);

  // Quick-add game states
  const [addingRapidGame, setAddingRapidGame] = useState(false);
  const [addingOTBGame, setAddingOTBGame] = useState(false);
  const [otbOpponent, setOtbOpponent] = useState('');
  const [otbOpponentRating, setOtbOpponentRating] = useState('');
  const [otbHigherRanked, setOtbHigherRanked] = useState(false);

  // Refs for scrolling to sections
  const rapidGameSectionRef = useRef<HTMLDivElement>(null);
  const otbGameSectionRef = useRef<HTMLDivElement>(null);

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

  const fetchDueTakeaways = async () => {
    try {
      const res = await fetch('/api/takeaways/due');
      const data = await res.json();
      if (Array.isArray(data)) setDueTakeaways(data);
    } catch (error) {
      console.error('Error fetching due takeaways:', error);
    }
  };

  const handleReviewTakeaway = async (id: string, quality: 'easy' | 'hard' | 'forgot') => {
    setReviewingTakeaway(id);
    try {
      await fetch(`/api/takeaways/${id}/review`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ quality }),
      });
      setDueTakeaways(prev => prev.filter(t => t.id !== id));
    } catch (error) {
      console.error('Error reviewing takeaway:', error);
    } finally {
      setReviewingTakeaway(null);
    }
  };

  useEffect(() => {
    fetchData();
    fetchDueTakeaways();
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

  const handleUpdateRating = async (field: string, value: number) => {
    setUpdatingRating(true);
    try {
      const res = await fetch('/api/plan', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ [field]: value }),
      });

      if (res.ok) {
        fetchData();
        // Reset edit modes
        setEditingPuzzleRating(false);
        setEditingRapidRating(false);
        setEditingClubRank(false);
      }
    } catch (error) {
      console.error('Error updating rating:', error);
    } finally {
      setUpdatingRating(false);
    }
  };

  const handleQuickAddRapidGame = async (result: string) => {
    setAddingRapidGame(true);
    try {
      const res = await fetch('/api/games/rapid', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ result, analyzed: false }),
      });

      if (res.ok) {
        fetchData();
      }
    } catch (error) {
      console.error('Error adding rapid game:', error);
    } finally {
      setAddingRapidGame(false);
    }
  };

  const handleQuickAddOTBGame = async (result: string) => {
    if (!otbOpponent.trim()) return;

    setAddingOTBGame(true);
    try {
      const res = await fetch('/api/games/otb', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          result,
          opponent: otbOpponent,
          opponentRating: otbOpponentRating ? parseInt(otbOpponentRating) : null,
          wasHigherRanked: otbHigherRanked,
        }),
      });

      if (res.ok) {
        setOtbOpponent('');
        setOtbOpponentRating('');
        setOtbHigherRanked(false);
        fetchData();
      }
    } catch (error) {
      console.error('Error adding OTB game:', error);
    } finally {
      setAddingOTBGame(false);
    }
  };

  const handleToggleOTBReview = async () => {
    if (!data?.todayOTBGame) return;

    try {
      const res = await fetch('/api/games/otb', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          reviewed: !data.todayOTBGame.reviewed,
        }),
      });

      if (res.ok) {
        fetchData();
      }
    } catch (error) {
      console.error('Error toggling OTB review:', error);
    }
  };

  const today = new Date();
  const dayName = format(today, 'EEEE');
  const dateStr = format(today, 'MMMM d, yyyy');
  const dayAbbrev = format(today, 'EEE'); // "Mon", "Tue", etc.

  // Use schedule from DB if available, fall back to hardcoded defaults
  const rapidDays = data?.schedule?.rapidGameDays ?? ['Wed', 'Fri', 'Sun'];
  const otbDay = data?.schedule?.otbGameDay ?? 'Tue';

  const isRapidDay = rapidDays.includes(dayAbbrev);
  const isOTBDay = otbDay ? dayAbbrev === otbDay : false;
  // Review day = day after OTB day
  const daysOfWeek = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
  const otbIndex = otbDay ? daysOfWeek.indexOf(otbDay) : -1;
  const reviewDayAbbrev = otbIndex >= 0 ? daysOfWeek[(otbIndex + 1) % 7] : null;
  const isReviewDay = reviewDayAbbrev ? dayAbbrev === reviewDayAbbrev : false;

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

  // Determine which theme rationale to show (A for Mon-Wed, B for Thu-Sun)
  const isThemeADay = ['Mon', 'Tue', 'Wed'].includes(dayAbbrev);
  const themeRationale = dayEntry?.week
    ? isThemeADay
      ? dayEntry.week.themeARationale
      : dayEntry.week.themeBRationale
    : null;

  // Check if all tasks are complete
  const allTasksComplete = puzzleTargetReached &&
    (!isRapidDay || !!todayRapidGame) &&
    (!isOTBDay || !!todayOTBGame) &&
    (!isReviewDay || todayOTBGame?.reviewed);

  // Check if streak is at risk (after 8 PM and day not complete)
  const currentHour = today.getHours();
  const isLateInDay = currentHour >= 20; // 8 PM or later
  const streakAtRisk = Boolean(
    isLateInDay &&
    streak !== undefined &&
    streak > 0 &&
    dayEntry &&
    !dayEntry.completed
  );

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
          <div className="flex flex-col items-end gap-1">
            <StreakBadge streak={streak} showWarning={streakAtRisk} />
            <StreakMilestone streak={streak} />
          </div>
        )}
      </div>

      {/* Quick Stats */}
      <div className="grid grid-cols-2 lg:grid-cols-5 gap-4">
        {/* Puzzle Rating Card */}
        <Card className="card-hover">
          <CardContent className="p-4">
            {editingPuzzleRating ? (
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <div className="p-2 rounded-lg bg-primary/10">
                    <Puzzle className="w-5 h-5 text-primary" />
                  </div>
                  <p className="text-2xl font-bold stat-number">
                    {tempPuzzleRating}
                  </p>
                </div>
                <div className="grid grid-cols-2 gap-1">
                  <Button size="sm" variant="outline" onClick={() => setTempPuzzleRating(tempPuzzleRating - 5)}>
                    <Minus className="w-3 h-3 mr-1" />5
                  </Button>
                  <Button size="sm" variant="outline" onClick={() => setTempPuzzleRating(tempPuzzleRating + 5)}>
                    <Plus className="w-3 h-3 mr-1" />5
                  </Button>
                  <Button size="sm" variant="outline" onClick={() => setTempPuzzleRating(tempPuzzleRating - 10)}>
                    <Minus className="w-3 h-3 mr-1" />10
                  </Button>
                  <Button size="sm" variant="outline" onClick={() => setTempPuzzleRating(tempPuzzleRating + 10)}>
                    <Plus className="w-3 h-3 mr-1" />10
                  </Button>
                </div>
                <div className="flex gap-1">
                  <Button
                    size="sm"
                    className="flex-1"
                    onClick={() => handleUpdateRating('currentPuzzleRating', tempPuzzleRating)}
                    disabled={updatingRating}
                  >
                    <Save className="w-3 h-3 mr-1" />Save
                  </Button>
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => setEditingPuzzleRating(false)}
                    disabled={updatingRating}
                  >
                    <X className="w-3 h-3" />
                  </Button>
                </div>
              </div>
            ) : (
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <div className="p-2 rounded-lg bg-primary/10">
                    <Puzzle className="w-5 h-5 text-primary" />
                  </div>
                  <Button
                    size="sm"
                    variant="ghost"
                    className="h-6 px-2"
                    onClick={() => {
                      setTempPuzzleRating(plan?.currentPuzzleRating || 1605);
                      setEditingPuzzleRating(true);
                    }}
                  >
                    <Edit2 className="w-3 h-3" />
                  </Button>
                </div>
                <div>
                  <p className="text-2xl font-bold stat-number">
                    {plan?.currentPuzzleRating || 1605}
                  </p>
                  <p className="text-xs text-muted-foreground">Puzzle Rating</p>
                </div>
              </div>
            )}
          </CardContent>
        </Card>

        {/* Rapid Rating Card */}
        <Card className="card-hover">
          <CardContent className="p-4">
            {editingRapidRating ? (
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <div className="p-2 rounded-lg bg-blue-500/10">
                    <Zap className="w-5 h-5 text-blue-500" />
                  </div>
                  <p className="text-2xl font-bold stat-number">
                    {tempRapidRating}
                  </p>
                </div>
                <div className="grid grid-cols-2 gap-1">
                  <Button size="sm" variant="outline" onClick={() => setTempRapidRating(tempRapidRating - 10)}>
                    <Minus className="w-3 h-3 mr-1" />10
                  </Button>
                  <Button size="sm" variant="outline" onClick={() => setTempRapidRating(tempRapidRating + 10)}>
                    <Plus className="w-3 h-3 mr-1" />10
                  </Button>
                  <Button size="sm" variant="outline" onClick={() => setTempRapidRating(tempRapidRating - 25)}>
                    <Minus className="w-3 h-3 mr-1" />25
                  </Button>
                  <Button size="sm" variant="outline" onClick={() => setTempRapidRating(tempRapidRating + 25)}>
                    <Plus className="w-3 h-3 mr-1" />25
                  </Button>
                </div>
                <div className="flex gap-1">
                  <Button
                    size="sm"
                    className="flex-1"
                    onClick={() => handleUpdateRating('currentRapidRating', tempRapidRating)}
                    disabled={updatingRating}
                  >
                    <Save className="w-3 h-3 mr-1" />Save
                  </Button>
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => setEditingRapidRating(false)}
                    disabled={updatingRating}
                  >
                    <X className="w-3 h-3" />
                  </Button>
                </div>
              </div>
            ) : (
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <div className="p-2 rounded-lg bg-blue-500/10">
                    <Zap className="w-5 h-5 text-blue-500" />
                  </div>
                  <Button
                    size="sm"
                    variant="ghost"
                    className="h-6 px-2"
                    onClick={() => {
                      setTempRapidRating(plan?.currentRapidRating || 1200);
                      setEditingRapidRating(true);
                    }}
                  >
                    <Edit2 className="w-3 h-3" />
                  </Button>
                </div>
                <div>
                  <p className="text-2xl font-bold stat-number">
                    {plan?.currentRapidRating || 1200}
                  </p>
                  <p className="text-xs text-muted-foreground">Rapid Rating</p>
                </div>
              </div>
            )}
          </CardContent>
        </Card>

        {/* Club Rank Card */}
        <Card className="card-hover">
          <CardContent className="p-4">
            {editingClubRank ? (
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <div className="p-2 rounded-lg bg-amber-500/10">
                    <Crown className="w-5 h-5 text-amber-500" />
                  </div>
                  <p className="text-2xl font-bold stat-number">
                    #{tempClubRank}
                  </p>
                </div>
                <div className="grid grid-cols-2 gap-1">
                  <Button size="sm" variant="outline" onClick={() => setTempClubRank(Math.max(1, tempClubRank - 1))}>
                    <Minus className="w-3 h-3 mr-1" />1
                  </Button>
                  <Button size="sm" variant="outline" onClick={() => setTempClubRank(tempClubRank + 1)}>
                    <Plus className="w-3 h-3 mr-1" />1
                  </Button>
                </div>
                <div className="flex gap-1">
                  <Button
                    size="sm"
                    className="flex-1"
                    onClick={() => handleUpdateRating('currentClubRanking', tempClubRank)}
                    disabled={updatingRating}
                  >
                    <Save className="w-3 h-3 mr-1" />Save
                  </Button>
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => setEditingClubRank(false)}
                    disabled={updatingRating}
                  >
                    <X className="w-3 h-3" />
                  </Button>
                </div>
              </div>
            ) : (
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <div className="p-2 rounded-lg bg-amber-500/10">
                    <Crown className="w-5 h-5 text-amber-500" />
                  </div>
                  <Button
                    size="sm"
                    variant="ghost"
                    className="h-6 px-2"
                    onClick={() => {
                      setTempClubRank(plan?.currentClubRanking || 16);
                      setEditingClubRank(true);
                    }}
                  >
                    <Edit2 className="w-3 h-3" />
                  </Button>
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
            )}
          </CardContent>
        </Card>

        {/* Wins vs Higher Ranked */}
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

        {/* OTB Record */}
        <Card className="card-hover">
          <CardContent className="p-4">
            <div className="flex items-center gap-3">
              <div className="p-2 rounded-lg bg-purple-500/10">
                <Swords className="w-5 h-5 text-purple-500" />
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
                {themeRationale && dayEntry.week.isAdaptive && (
                  <p className="text-xs text-cyan-400/80 mt-2 flex items-start gap-1">
                    <Crosshair className="w-3 h-3 mt-0.5 shrink-0" />
                    <span>Focus area: {themeRationale}</span>
                  </p>
                )}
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
                  clickable={true}
                  onClick={() => {
                    rapidGameSectionRef.current?.scrollIntoView({
                      behavior: 'smooth',
                      block: 'center',
                    });
                  }}
                />
              )}

              {/* OTB Game - Tuesday only */}
              {isOTBDay && (
                <ChecklistItem
                  checked={!!todayOTBGame}
                  label="Play OTB game at club"
                  clickable={true}
                  onClick={() => {
                    otbGameSectionRef.current?.scrollIntoView({
                      behavior: 'smooth',
                      block: 'center',
                    });
                  }}
                />
              )}

              {/* OTB Review - Wednesday only */}
              {isReviewDay && (
                <ChecklistItem
                  checked={!!todayOTBGame?.reviewed}
                  label="Review this week's OTB game"
                  sublabel="Your brain first, then engine"
                  clickable={true}
                  onClick={handleToggleOTBReview}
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

      {/* Review Takeaways - spaced repetition */}
      {dueTakeaways.length > 0 && (
        <Card className="border-purple-500/30 bg-purple-500/5">
          <CardHeader className="pb-3">
            <CardTitle className="text-lg flex items-center gap-2">
              <BookOpen className="w-5 h-5 text-purple-400" />
              Review Takeaways
              <Badge variant="secondary" className="ml-auto text-xs bg-purple-500/10 text-purple-400 border-purple-500/20">
                {dueTakeaways.length} due
              </Badge>
            </CardTitle>
            <p className="text-xs text-muted-foreground">
              Lessons from your games. Review to reinforce learning.
            </p>
          </CardHeader>
          <CardContent className="space-y-3">
            {dueTakeaways.map((takeaway) => (
              <div
                key={takeaway.id}
                className="p-3 rounded-lg border border-purple-500/20 bg-background/50 space-y-2"
              >
                <p className="text-sm font-medium">"{takeaway.content}"</p>
                <div className="flex items-center gap-2 flex-wrap">
                  <Badge variant="outline" className="text-[10px]">
                    {takeaway.source}
                  </Badge>
                  {takeaway.opening && (
                    <Badge variant="outline" className="text-[10px]">
                      {takeaway.opening}
                    </Badge>
                  )}
                  {takeaway.mistakeType && (
                    <Badge variant="outline" className="text-[10px]">
                      {takeaway.mistakeType}
                    </Badge>
                  )}
                </div>
                <div className="flex gap-2 pt-1">
                  <Button
                    size="sm"
                    variant="outline"
                    className="flex-1 text-emerald-400 border-emerald-500/30 hover:bg-emerald-500/10 h-8 text-xs"
                    disabled={reviewingTakeaway === takeaway.id}
                    onClick={() => handleReviewTakeaway(takeaway.id, 'easy')}
                  >
                    Got it
                  </Button>
                  <Button
                    size="sm"
                    variant="outline"
                    className="flex-1 text-amber-400 border-amber-500/30 hover:bg-amber-500/10 h-8 text-xs"
                    disabled={reviewingTakeaway === takeaway.id}
                    onClick={() => handleReviewTakeaway(takeaway.id, 'hard')}
                  >
                    Need practice
                  </Button>
                  <Button
                    size="sm"
                    variant="outline"
                    className="flex-1 text-rose-400 border-rose-500/30 hover:bg-rose-500/10 h-8 text-xs"
                    disabled={reviewingTakeaway === takeaway.id}
                    onClick={() => handleReviewTakeaway(takeaway.id, 'forgot')}
                  >
                    Forgot
                  </Button>
                </div>
              </div>
            ))}
          </CardContent>
        </Card>
      )}

      {/* Pre-Game Briefing - shows on game days when pattern data is available */}
      {(isRapidDay || isOTBDay) && data?.briefing?.hasData && data.briefing.items.length > 0 && (
        <Card className="border-cyan-500/30 bg-cyan-500/5">
          <CardHeader className="pb-3">
            <CardTitle className="text-lg flex items-center gap-2">
              <Crosshair className="w-5 h-5 text-cyan-400" />
              Pre-Game Briefing
            </CardTitle>
            <p className="text-xs text-muted-foreground">
              Personalized from your last {data.briefing.items.length > 0 ? 'analyzed games' : ''}. Read this before you play.
            </p>
          </CardHeader>
          <CardContent className="space-y-3">
            {data.briefing.items.map((item, i) => {
              const iconMap = {
                target: <Target className="w-4 h-4 text-rose-400" />,
                swords: <Swords className="w-4 h-4 text-amber-400" />,
                clock: <Clock className="w-4 h-4 text-blue-400" />,
                brain: <Brain className="w-4 h-4 text-purple-400" />,
                trending: data?.briefing?.items[i]?.label === 'Momentum'
                  ? <TrendingUp className="w-4 h-4 text-emerald-400" />
                  : <TrendingDown className="w-4 h-4 text-rose-400" />,
              };
              const borderColors = {
                target: 'border-rose-500/20',
                swords: 'border-amber-500/20',
                clock: 'border-blue-500/20',
                brain: 'border-purple-500/20',
                trending: 'border-emerald-500/20',
              };
              return (
                <div key={i} className={cn("p-3 rounded-lg border bg-background/50", borderColors[item.icon])}>
                  <div className="flex items-start gap-3">
                    <div className="mt-0.5 shrink-0">{iconMap[item.icon]}</div>
                    <div>
                      <p className="text-xs font-bold uppercase text-muted-foreground mb-0.5">{item.label}</p>
                      <p className="text-sm">{item.message}</p>
                    </div>
                  </div>
                </div>
              );
            })}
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

      {/* Quick-Add Game Sections */}
      {isRapidDay && !todayRapidGame && (
        <Card ref={rapidGameSectionRef} className="border-blue-500/30 bg-blue-500/5">
          <CardHeader className="pb-3">
            <CardTitle className="text-lg flex items-center gap-2">
              <Clock className="w-5 h-5 text-blue-500" />
              Quick-Add Rapid Game
            </CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-sm text-muted-foreground mb-3">
              Log today's rapid game result:
            </p>
            <div className="flex gap-2">
              <Button
                className="flex-1 bg-emerald-600 hover:bg-emerald-700"
                onClick={() => handleQuickAddRapidGame('win')}
                disabled={addingRapidGame}
              >
                {addingRapidGame ? 'Adding...' : 'Win'}
              </Button>
              <Button
                className="flex-1 bg-gray-600 hover:bg-gray-700"
                onClick={() => handleQuickAddRapidGame('draw')}
                disabled={addingRapidGame}
              >
                {addingRapidGame ? 'Adding...' : 'Draw'}
              </Button>
              <Button
                className="flex-1 bg-red-600 hover:bg-red-700"
                onClick={() => handleQuickAddRapidGame('loss')}
                disabled={addingRapidGame}
              >
                {addingRapidGame ? 'Adding...' : 'Loss'}
              </Button>
            </div>
          </CardContent>
        </Card>
      )}

      {isOTBDay && !todayOTBGame && (
        <Card ref={otbGameSectionRef} className="border-amber-500/30 bg-amber-500/5">
          <CardHeader className="pb-3">
            <CardTitle className="text-lg flex items-center gap-2">
              <Crown className="w-5 h-5 text-amber-500" />
              Quick-Add OTB Game
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            <div className="space-y-2">
              <label className="text-sm font-medium">Opponent Name</label>
              <Input
                placeholder="John Doe"
                value={otbOpponent}
                onChange={(e) => setOtbOpponent(e.target.value)}
              />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-2">
                <label className="text-sm font-medium">Rating (optional)</label>
                <Input
                  type="number"
                  placeholder="1800"
                  value={otbOpponentRating}
                  onChange={(e) => setOtbOpponentRating(e.target.value)}
                />
              </div>
              <div className="space-y-2">
                <label className="text-sm font-medium">Higher Ranked?</label>
                <div className="flex items-center h-10">
                  <input
                    type="checkbox"
                    checked={otbHigherRanked}
                    onChange={(e) => setOtbHigherRanked(e.target.checked)}
                    className="w-4 h-4"
                  />
                  <span className="ml-2 text-sm text-muted-foreground">Yes</span>
                </div>
              </div>
            </div>
            <div className="flex gap-2">
              <Button
                className="flex-1 bg-emerald-600 hover:bg-emerald-700"
                onClick={() => handleQuickAddOTBGame('win')}
                disabled={addingOTBGame || !otbOpponent.trim()}
              >
                {addingOTBGame ? 'Adding...' : 'Win'}
              </Button>
              <Button
                className="flex-1 bg-gray-600 hover:bg-gray-700"
                onClick={() => handleQuickAddOTBGame('draw')}
                disabled={addingOTBGame || !otbOpponent.trim()}
              >
                {addingOTBGame ? 'Adding...' : 'Draw'}
              </Button>
              <Button
                className="flex-1 bg-red-600 hover:bg-red-700"
                onClick={() => handleQuickAddOTBGame('loss')}
                disabled={addingOTBGame || !otbOpponent.trim()}
              >
                {addingOTBGame ? 'Adding...' : 'Loss'}
              </Button>
            </div>
          </CardContent>
        </Card>
      )}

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
