'use client';

import { useEffect, useState } from 'react';
import { useParams, useRouter } from 'next/navigation';
import Link from 'next/link';
import { format, parseISO } from 'date-fns';
import {
  ChevronLeft,
  ChevronRight,
  CheckCircle2,
  Circle,
  Trophy,
  Star,
  Puzzle,
  Lightbulb,
  ArrowRight,
  X,
} from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { Progress } from '@/components/ui/progress';
import { Textarea } from '@/components/ui/textarea';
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
}

interface RapidGame {
  id: string;
  date: string;
  result: string;
  keyTakeaway: string | null;
  pgn: string | null;
  link: string | null;
  analyzed: boolean;
}

interface OTBGame {
  id: string;
  date: string;
  opponent: string;
  opponentRating: number | null;
  result: string;
  keyTakeaway: string | null;
  wasHigherRanked: boolean;
  reviewed: boolean;
  reviewNotes: string | null;
}

interface Week {
  id: string;
  weekNumber: number;
  startDate: string;
  endDate: string;
  themeA: string;
  themeB: string;
  themeARationale: string | null;
  themeBRationale: string | null;
  isAdaptive: boolean;
  puzzleStart: number | null;
  puzzleEnd: number | null;
  highlightMoment: string | null;
  dayEntries: DayEntry[];
  rapidGames: RapidGame[];
  otbGame: OTBGame | null;
}

interface PrescribedThemes {
  themeA: string;
  themeB: string;
  rationaleA: string;
  rationaleB: string;
  basedOn: 'patterns' | 'defaults';
}

interface TrainingData {
  weekNumber: number;
  currentThemes: {
    themeA: string;
    themeB: string;
    themeARationale: string | null;
    themeBRationale: string | null;
    isAdaptive: boolean;
  };
  prescribedThemes: PrescribedThemes;
  isAdaptive: boolean;
  analyzedGames: number;
}

export default function WeekPage() {
  const params = useParams();
  const router = useRouter();
  const weekNumber = parseInt(params.weekNumber as string, 10);

  const [week, setWeek] = useState<Week | null>(null);
  const [trainingData, setTrainingData] = useState<TrainingData | null>(null);
  const [loading, setLoading] = useState(true);
  const [highlightMoment, setHighlightMoment] = useState('');
  const [puzzleEnd, setPuzzleEnd] = useState<number | null>(null);
  const [saving, setSaving] = useState(false);
  const [applyingThemes, setApplyingThemes] = useState(false);
  const [showSuggestion, setShowSuggestion] = useState(true);

  const fetchWeek = async () => {
    try {
      const res = await fetch(`/api/weeks/${weekNumber}`);
      if (res.ok) {
        const data = await res.json();
        setWeek(data);
        setHighlightMoment(data.highlightMoment || '');
        setPuzzleEnd(data.puzzleEnd);
      }
    } catch (error) {
      console.error('Error fetching week:', error);
    } finally {
      setLoading(false);
    }
  };

  const fetchTrainingData = async () => {
    try {
      const res = await fetch('/api/training/current-week');
      if (res.ok) {
        const data = await res.json();
        setTrainingData(data);
      }
    } catch (error) {
      console.error('Error fetching training data:', error);
    }
  };

  useEffect(() => {
    fetchWeek();
    fetchTrainingData();
  }, [weekNumber]);

  const handleToggleDay = async (dayId: string, completed: boolean) => {
    try {
      const res = await fetch(`/api/days/${dayId}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ completed: !completed }),
      });

      if (res.ok && !completed) {
        confetti({
          particleCount: 50,
          spread: 60,
          origin: { y: 0.7 },
          colors: ['#22c55e'],
        });
      }

      fetchWeek();
    } catch (error) {
      console.error('Error toggling day:', error);
    }
  };

  const handleSaveWeek = async () => {
    if (!week) return;

    setSaving(true);
    try {
      await fetch(`/api/weeks/${weekNumber}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          highlightMoment,
          puzzleEnd,
        }),
      });
      fetchWeek();
    } catch (error) {
      console.error('Error saving week:', error);
    } finally {
      setSaving(false);
    }
  };

  const handleApplyThemes = async () => {
    if (!week || !trainingData) return;

    setApplyingThemes(true);
    try {
      await fetch(`/api/weeks/${weekNumber}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          themeA: trainingData.prescribedThemes.themeA,
          themeB: trainingData.prescribedThemes.themeB,
          themeARationale: trainingData.prescribedThemes.rationaleA,
          themeBRationale: trainingData.prescribedThemes.rationaleB,
          isAdaptive: true,
        }),
      });
      await fetchWeek();
      await fetchTrainingData();
      setShowSuggestion(false);

      // Celebrate!
      confetti({
        particleCount: 100,
        spread: 70,
        origin: { y: 0.6 },
        colors: ['#06b6d4', '#8b5cf6', '#ec4899'],
      });
    } catch (error) {
      console.error('Error applying themes:', error);
    } finally {
      setApplyingThemes(false);
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-[60vh]">
        <div className="animate-pulse text-muted-foreground">Loading...</div>
      </div>
    );
  }

  if (!week) {
    return (
      <div className="text-center py-12">
        <p className="text-muted-foreground">Week not found.</p>
      </div>
    );
  }

  const completedDays = week.dayEntries.filter((d) => d.completed).length;
  const completionRate = Math.round((completedDays / 7) * 100);
  const totalPuzzles = week.dayEntries.reduce((sum, d) => sum + d.puzzlesDone, 0);

  return (
    <div className="space-y-6 animate-slide-up">
      {/* Header with Navigation */}
      <div className="flex items-center justify-between">
        <div>
          <div className="flex items-center gap-2 mb-1">
            <Button
              variant="ghost"
              size="icon"
              onClick={() => router.push(`/week/${weekNumber - 1}`)}
              disabled={weekNumber <= 1}
            >
              <ChevronLeft className="w-4 h-4" />
            </Button>
            <h1 className="text-3xl font-bold tracking-tight">
              Week {weekNumber}
            </h1>
            <Button
              variant="ghost"
              size="icon"
              onClick={() => router.push(`/week/${weekNumber + 1}`)}
              disabled={weekNumber >= 12}
            >
              <ChevronRight className="w-4 h-4" />
            </Button>
          </div>
          <p className="text-muted-foreground">
            {format(parseISO(week.startDate), 'MMM d')} -{' '}
            {format(parseISO(week.endDate), 'MMM d, yyyy')}
          </p>
        </div>

        {/* Week Navigation Pills */}
        <div className="hidden md:flex gap-1">
          {Array.from({ length: 12 }, (_, i) => i + 1).map((num) => (
            <Link key={num} href={`/week/${num}`}>
              <Button
                variant={num === weekNumber ? 'default' : 'ghost'}
                size="sm"
                className="w-8 h-8 p-0"
              >
                {num}
              </Button>
            </Link>
          ))}
        </div>
      </div>

      {/* Themes */}
      <div className="grid md:grid-cols-2 gap-4">
        <Card className={cn(week.isAdaptive && 'border-cyan-500/20')}>
          <CardHeader className="pb-2">
            <div className="flex items-center justify-between">
              <CardTitle className="text-sm text-muted-foreground uppercase tracking-wider">
                Theme A (Mon-Wed)
              </CardTitle>
              {week.isAdaptive && (
                <Badge variant="outline" className="text-xs border-cyan-500/30 text-cyan-400">
                  Adaptive
                </Badge>
              )}
            </div>
          </CardHeader>
          <CardContent>
            <p className="font-medium">{week.themeA}</p>
            {week.themeARationale && (
              <p className="text-xs text-muted-foreground mt-2">
                {week.themeARationale}
              </p>
            )}
          </CardContent>
        </Card>
        <Card className={cn(week.isAdaptive && 'border-cyan-500/20')}>
          <CardHeader className="pb-2">
            <div className="flex items-center justify-between">
              <CardTitle className="text-sm text-muted-foreground uppercase tracking-wider">
                Theme B (Thu-Sun)
              </CardTitle>
              {week.isAdaptive && (
                <Badge variant="outline" className="text-xs border-cyan-500/30 text-cyan-400">
                  Adaptive
                </Badge>
              )}
            </div>
          </CardHeader>
          <CardContent>
            <p className="font-medium">{week.themeB}</p>
            {week.themeBRationale && (
              <p className="text-xs text-muted-foreground mt-2">
                {week.themeBRationale}
              </p>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Suggested Theme Update Card */}
      {trainingData &&
        trainingData.isAdaptive &&
        trainingData.prescribedThemes.basedOn === 'patterns' &&
        showSuggestion &&
        weekNumber === trainingData.weekNumber && (
          <Card className="border-cyan-500/30 bg-cyan-500/5">
            <CardHeader className="pb-3">
              <div className="flex items-start justify-between">
                <div className="flex items-center gap-2">
                  <Lightbulb className="w-5 h-5 text-cyan-400" />
                  <CardTitle className="text-lg">Suggested Theme Update</CardTitle>
                </div>
                <Button
                  variant="ghost"
                  size="icon"
                  className="h-8 w-8 -mt-1 -mr-1"
                  onClick={() => setShowSuggestion(false)}
                >
                  <X className="w-4 h-4" />
                </Button>
              </div>
              <p className="text-xs text-muted-foreground mt-1">
                Based on your last {trainingData.analyzedGames} analyzed games
              </p>
            </CardHeader>
            <CardContent className="space-y-4">
              {/* Theme A Comparison */}
              <div className="p-4 rounded-lg border border-border/50 bg-background/50">
                <div className="text-xs text-muted-foreground uppercase tracking-wider mb-2">
                  Theme A (Mon-Wed)
                </div>
                <div className="space-y-3">
                  <div>
                    <div className="flex items-center gap-2 mb-1">
                      <div className="text-xs text-muted-foreground">Current:</div>
                      <Badge variant="outline" className="text-xs">
                        {week.themeA}
                      </Badge>
                    </div>
                  </div>
                  <div className="flex items-center gap-2 my-2">
                    <ArrowRight className="w-4 h-4 text-cyan-400" />
                    <div className="h-px flex-1 bg-border" />
                  </div>
                  <div>
                    <div className="font-medium text-cyan-400 mb-1">
                      {trainingData.prescribedThemes.themeA}
                    </div>
                    <p className="text-sm text-muted-foreground">
                      {trainingData.prescribedThemes.rationaleA}
                    </p>
                  </div>
                </div>
              </div>

              {/* Theme B Comparison */}
              <div className="p-4 rounded-lg border border-border/50 bg-background/50">
                <div className="text-xs text-muted-foreground uppercase tracking-wider mb-2">
                  Theme B (Thu-Sun)
                </div>
                <div className="space-y-3">
                  <div>
                    <div className="flex items-center gap-2 mb-1">
                      <div className="text-xs text-muted-foreground">Current:</div>
                      <Badge variant="outline" className="text-xs">
                        {week.themeB}
                      </Badge>
                    </div>
                  </div>
                  <div className="flex items-center gap-2 my-2">
                    <ArrowRight className="w-4 h-4 text-cyan-400" />
                    <div className="h-px flex-1 bg-border" />
                  </div>
                  <div>
                    <div className="font-medium text-cyan-400 mb-1">
                      {trainingData.prescribedThemes.themeB}
                    </div>
                    <p className="text-sm text-muted-foreground">
                      {trainingData.prescribedThemes.rationaleB}
                    </p>
                  </div>
                </div>
              </div>

              {/* Action Buttons */}
              <div className="flex gap-3 pt-2">
                <Button
                  onClick={handleApplyThemes}
                  disabled={applyingThemes}
                  className="flex-1"
                >
                  {applyingThemes ? 'Applying...' : 'Apply Suggested Themes'}
                </Button>
                <Button
                  variant="outline"
                  onClick={() => setShowSuggestion(false)}
                >
                  Keep Current
                </Button>
              </div>
            </CardContent>
          </Card>
        )}

      {/* Progress Summary */}
      <Card>
        <CardContent className="p-4">
          <div className="flex items-center justify-between mb-3">
            <span className="text-sm font-medium">Week Progress</span>
            <span className="text-sm text-muted-foreground">
              {completedDays}/7 days • {totalPuzzles} puzzles
            </span>
          </div>
          <Progress value={completionRate} className="h-2" />
        </CardContent>
      </Card>

      {/* Daily Tactics Grid */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Puzzle className="w-5 h-5" />
            Daily Tactics
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="space-y-2">
            {week.dayEntries.map((day) => (
              <div
                key={day.id}
                className={cn(
                  'flex items-center gap-4 p-3 rounded-lg border transition-all',
                  day.completed
                    ? 'border-primary/30 bg-primary/5'
                    : 'border-border/50 hover:border-border'
                )}
              >
                <button
                  onClick={() => handleToggleDay(day.id, day.completed)}
                  className="flex-shrink-0"
                >
                  {day.completed ? (
                    <CheckCircle2 className="w-6 h-6 text-primary" />
                  ) : (
                    <Circle className="w-6 h-6 text-muted-foreground hover:text-primary transition-colors" />
                  )}
                </button>
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2">
                    <span className="font-medium">{day.dayOfWeek}</span>
                    <span className="text-xs text-muted-foreground">
                      {format(parseISO(day.date), 'MMM d')}
                    </span>
                  </div>
                  <p className="text-sm text-muted-foreground truncate">
                    {day.theme}
                  </p>
                </div>
                <div className="text-right">
                  <span className="text-lg font-mono font-medium">
                    {day.puzzlesDone}
                  </span>
                  <span className="text-xs text-muted-foreground ml-1">
                    puzzles
                  </span>
                </div>
              </div>
            ))}
          </div>
        </CardContent>
      </Card>

      {/* Rapid Games */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center justify-between">
            <span className="flex items-center gap-2">
              <Trophy className="w-5 h-5" />
              Rapid Games
            </span>
            <Link href="/games">
              <Button variant="outline" size="sm">
                Add Game
              </Button>
            </Link>
          </CardTitle>
        </CardHeader>
        <CardContent>
          {week.rapidGames.length > 0 ? (
            <div className="space-y-3">
              {week.rapidGames.map((game, i) => (
                <div
                  key={game.id}
                  className="flex items-center gap-4 p-3 rounded-lg border border-border/50"
                >
                  <Badge
                    className={cn(
                      game.result === 'win' && 'result-win',
                      game.result === 'loss' && 'result-loss',
                      game.result === 'draw' && 'result-draw'
                    )}
                  >
                    {game.result.toUpperCase()}
                  </Badge>
                  <div className="flex-1 min-w-0">
                    <p className="text-sm">
                      Game {i + 1} •{' '}
                      {format(parseISO(game.date), 'EEE, MMM d')}
                    </p>
                    {game.keyTakeaway && (
                      <p className="text-xs text-muted-foreground truncate">
                        {game.keyTakeaway}
                      </p>
                    )}
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <p className="text-sm text-muted-foreground text-center py-4">
              No rapid games logged yet. Play on Wed/Fri/Sun.
            </p>
          )}
        </CardContent>
      </Card>

      {/* OTB Game */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center justify-between">
            <span className="flex items-center gap-2">
              <Star className="w-5 h-5" />
              OTB Club Game
            </span>
            {!week.otbGame && (
              <Link href="/games">
                <Button variant="outline" size="sm">
                  Log OTB Game
                </Button>
              </Link>
            )}
          </CardTitle>
        </CardHeader>
        <CardContent>
          {week.otbGame ? (
            <div className="space-y-3">
              <div className="flex items-center gap-4 p-3 rounded-lg border border-border/50">
                <Badge
                  className={cn(
                    week.otbGame.result === 'win' && 'result-win',
                    week.otbGame.result === 'loss' && 'result-loss',
                    week.otbGame.result === 'draw' && 'result-draw'
                  )}
                >
                  {week.otbGame.result.toUpperCase()}
                </Badge>
                <div className="flex-1">
                  <p className="font-medium">
                    vs {week.otbGame.opponent}
                    {week.otbGame.opponentRating && (
                      <span className="text-muted-foreground ml-2 text-sm">
                        ({week.otbGame.opponentRating})
                      </span>
                    )}
                  </p>
                  {week.otbGame.wasHigherRanked && (
                    <Badge variant="success" className="mt-1">
                      <Trophy className="w-3 h-3 mr-1" />
                      Higher-ranked opponent
                    </Badge>
                  )}
                </div>
              </div>
              {week.otbGame.keyTakeaway && (
                <div className="p-3 rounded-lg bg-secondary/50">
                  <p className="text-xs text-muted-foreground uppercase tracking-wider mb-1">
                    Key Takeaway
                  </p>
                  <p className="text-sm">{week.otbGame.keyTakeaway}</p>
                </div>
              )}
            </div>
          ) : (
            <p className="text-sm text-muted-foreground text-center py-4">
              No OTB game logged yet. Game day is Tuesday.
            </p>
          )}
        </CardContent>
      </Card>

      {/* Week Summary */}
      <Card>
        <CardHeader>
          <CardTitle>Week Summary</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div>
            <label className="text-sm font-medium">Puzzle Rating (End of Week)</label>
            <Input
              type="number"
              placeholder="Enter rating..."
              value={puzzleEnd || ''}
              onChange={(e) =>
                setPuzzleEnd(e.target.value ? parseInt(e.target.value) : null)
              }
              className="mt-2"
            />
          </div>
          <div>
            <label className="text-sm font-medium">Highlight Reel Moment</label>
            <Textarea
              placeholder="What was your best win or moment this week?"
              value={highlightMoment}
              onChange={(e) => setHighlightMoment(e.target.value)}
              className="mt-2"
            />
          </div>
          <Button onClick={handleSaveWeek} disabled={saving}>
            {saving ? 'Saving...' : 'Save Summary'}
          </Button>
        </CardContent>
      </Card>
    </div>
  );
}
