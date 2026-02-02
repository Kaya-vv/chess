'use client';

import { useEffect, useState } from 'react';
import { format, parseISO } from 'date-fns';
import {
  BarChart,
  Bar,
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  Cell,
} from 'recharts';
import {
  TrendingUp,
  Target,
  Trophy,
  Crown,
  Puzzle,
  Calendar,
  Swords,
  CheckCircle2,
} from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Progress } from '@/components/ui/progress';
import { Badge } from '@/components/ui/badge';
import { cn } from '@/lib/utils';
import { StreakGraveyard } from '@/components/StreakGraveyard';

interface WeeklyStat {
  weekNumber: number;
  startDate: string;
  endDate: string;
  themeA: string;
  themeB: string;
  totalPuzzles: number;
  completedDays: number;
  completionRate: number;
  puzzleStart: number | null;
  puzzleEnd: number | null;
  puzzleDelta: number | null;
  rapidWins: number;
  rapidLosses: number;
  rapidGamesPlayed: number;
  otbResult: string | null;
  otbWasHigherRanked: boolean;
  highlightMoment: string | null;
}

interface HeatmapEntry {
  date: string;
  completed: boolean;
  puzzlesDone: number;
}

interface StatsData {
  plan: {
    currentPuzzleRating: number;
    targetPuzzleRating: number;
    currentClubRanking: number;
    targetClubRanking: number;
    totalClubPlayers: number;
    winsVsHigherRanked: number;
    otbWins: number;
    otbDraws: number;
    otbLosses: number;
  };
  weeklyStats: WeeklyStat[];
  overall: {
    totalPuzzlesDone: number;
    totalCompletedDays: number;
    totalDays: number;
    completionRate: number;
  };
  heatmapData: HeatmapEntry[];
  puzzleRatingHistory: { week: number; rating: number }[];
}

export default function DashboardPage() {
  const [stats, setStats] = useState<StatsData | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetchStats = async () => {
      try {
        const res = await fetch('/api/stats');
        const data = await res.json();
        setStats(data);
      } catch (error) {
        console.error('Error fetching stats:', error);
      } finally {
        setLoading(false);
      }
    };

    fetchStats();
  }, []);

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-[60vh]">
        <div className="animate-pulse text-muted-foreground">Loading stats...</div>
      </div>
    );
  }

  if (!stats) {
    return (
      <div className="text-center py-12">
        <p className="text-muted-foreground">Unable to load statistics.</p>
      </div>
    );
  }

  const { plan, weeklyStats, overall, heatmapData, puzzleRatingHistory } = stats;

  // Calculate progress percentages
  const puzzleProgress = Math.min(
    100,
    ((plan.currentPuzzleRating - 1605) / (plan.targetPuzzleRating - 1605)) * 100
  );
  const rankProgress = Math.min(
    100,
    ((16 - plan.currentClubRanking) / (16 - plan.targetClubRanking)) * 100
  );

  // Chart data
  const weeklyPuzzleData = weeklyStats.map((w) => ({
    week: `W${w.weekNumber}`,
    puzzles: w.totalPuzzles,
    completion: w.completionRate,
  }));

  const ratingChartData =
    puzzleRatingHistory.length > 0
      ? puzzleRatingHistory
      : [{ week: 0, rating: 1605 }];

  return (
    <div className="space-y-6 animate-slide-up">
      {/* Header */}
      <div>
        <h1 className="text-3xl font-bold tracking-tight">Dashboard</h1>
        <p className="text-muted-foreground">Your 12-week progress overview</p>
      </div>

      {/* Key Metrics */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <Card className="card-hover">
          <CardContent className="p-4">
            <div className="flex items-start justify-between">
              <div>
                <p className="text-sm text-muted-foreground">Puzzle Rating</p>
                <p className="text-3xl font-bold stat-number mt-1">
                  {plan.currentPuzzleRating}
                </p>
                <p className="text-xs text-muted-foreground mt-1">
                  Target: {plan.targetPuzzleRating}
                </p>
              </div>
              <div className="p-2 rounded-lg bg-primary/10">
                <Puzzle className="w-5 h-5 text-primary" />
              </div>
            </div>
            <Progress value={puzzleProgress} className="mt-3 h-1.5" />
          </CardContent>
        </Card>

        <Card className="card-hover">
          <CardContent className="p-4">
            <div className="flex items-start justify-between">
              <div>
                <p className="text-sm text-muted-foreground">Club Ranking</p>
                <p className="text-3xl font-bold stat-number mt-1">
                  #{plan.currentClubRanking}
                </p>
                <p className="text-xs text-muted-foreground mt-1">
                  Target: Top {plan.targetClubRanking}
                </p>
              </div>
              <div className="p-2 rounded-lg bg-amber-500/10">
                <Crown className="w-5 h-5 text-amber-500" />
              </div>
            </div>
            <Progress value={rankProgress} className="mt-3 h-1.5" />
          </CardContent>
        </Card>

        <Card className="card-hover">
          <CardContent className="p-4">
            <div className="flex items-start justify-between">
              <div>
                <p className="text-sm text-muted-foreground">OTB Record</p>
                <p className="text-3xl font-bold stat-number mt-1">
                  {plan.otbWins}-{plan.otbDraws}-{plan.otbLosses}
                </p>
                <p className="text-xs text-muted-foreground mt-1">
                  {plan.otbWins + plan.otbDraws + plan.otbLosses > 0
                    ? `${Math.round((plan.otbWins / (plan.otbWins + plan.otbDraws + plan.otbLosses)) * 100)}% win rate`
                    : 'No games yet'}
                </p>
              </div>
              <div className="p-2 rounded-lg bg-blue-500/10">
                <Swords className="w-5 h-5 text-blue-500" />
              </div>
            </div>
          </CardContent>
        </Card>

        <Card className="card-hover">
          <CardContent className="p-4">
            <div className="flex items-start justify-between">
              <div>
                <p className="text-sm text-muted-foreground">vs Higher Ranked</p>
                <p className="text-3xl font-bold stat-number mt-1">
                  {plan.winsVsHigherRanked}
                </p>
                <p className="text-xs text-muted-foreground mt-1">
                  Wins against top players
                </p>
              </div>
              <div className="p-2 rounded-lg bg-emerald-500/10">
                <Trophy className="w-5 h-5 text-emerald-500" />
              </div>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Completion & Progress */}
      <div className="grid lg:grid-cols-2 gap-6">
        {/* Heatmap */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-lg">
              <Calendar className="w-5 h-5" />
              Tactics Completion
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="space-y-2">
              <div className="flex justify-between text-sm text-muted-foreground mb-4">
                <span>{overall.totalCompletedDays} days completed</span>
                <span>{overall.completionRate}% completion rate</span>
              </div>

              {/* Heatmap Grid */}
              <div className="grid grid-cols-7 gap-1">
                {['M', 'T', 'W', 'T', 'F', 'S', 'S'].map((day, i) => (
                  <div
                    key={i}
                    className="text-xs text-center text-muted-foreground pb-1"
                  >
                    {day}
                  </div>
                ))}
                {heatmapData.map((entry, i) => {
                  const level = entry.completed
                    ? Math.min(5, Math.ceil(entry.puzzlesDone / 5))
                    : 0;
                  return (
                    <div
                      key={i}
                      className={cn(
                        'aspect-square rounded-sm',
                        `heatmap-${level}`
                      )}
                      title={`${format(parseISO(entry.date), 'MMM d')}: ${entry.puzzlesDone} puzzles`}
                    />
                  );
                })}
              </div>

              {/* Legend */}
              <div className="flex items-center justify-end gap-1 mt-4">
                <span className="text-xs text-muted-foreground mr-2">Less</span>
                {[0, 1, 2, 3, 4, 5].map((level) => (
                  <div
                    key={level}
                    className={cn('w-3 h-3 rounded-sm', `heatmap-${level}`)}
                  />
                ))}
                <span className="text-xs text-muted-foreground ml-2">More</span>
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Puzzle Rating Chart */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-lg">
              <TrendingUp className="w-5 h-5" />
              Puzzle Rating Trend
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="h-[200px]">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={ratingChartData}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#333" />
                  <XAxis
                    dataKey="week"
                    tickFormatter={(v) => `W${v}`}
                    stroke="#666"
                    fontSize={12}
                  />
                  <YAxis
                    domain={[1500, 1900]}
                    stroke="#666"
                    fontSize={12}
                  />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: '#111',
                      border: '1px solid #333',
                      borderRadius: '8px',
                    }}
                    formatter={(value: number) => [value, 'Rating']}
                  />
                  <Line
                    type="monotone"
                    dataKey="rating"
                    stroke="#22c55e"
                    strokeWidth={2}
                    dot={{ fill: '#22c55e', r: 4 }}
                    activeDot={{ r: 6 }}
                  />
                </LineChart>
              </ResponsiveContainer>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Weekly Puzzles Chart & Streak Graveyard */}
      <div className="grid lg:grid-cols-3 gap-6">
        <Card className="lg:col-span-2">
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-lg">
              <Target className="w-5 h-5" />
              Weekly Puzzles Completed
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="h-[200px]">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={weeklyPuzzleData}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#333" />
                  <XAxis dataKey="week" stroke="#666" fontSize={12} />
                  <YAxis stroke="#666" fontSize={12} />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: '#111',
                      border: '1px solid #333',
                      borderRadius: '8px',
                    }}
                  />
                  <Bar dataKey="puzzles" fill="#22c55e" radius={[4, 4, 0, 0]}>
                    {weeklyPuzzleData.map((entry, index) => (
                      <Cell
                        key={index}
                        fill={entry.puzzles > 0 ? '#22c55e' : '#333'}
                      />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>
          </CardContent>
        </Card>

        <StreakGraveyard />
      </div>

      {/* Weekly Summary Table */}
      <Card>
        <CardHeader>
          <CardTitle className="text-lg">Weekly Summary</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-border">
                  <th className="text-left py-3 px-2">Week</th>
                  <th className="text-left py-3 px-2">Theme A</th>
                  <th className="text-left py-3 px-2">Theme B</th>
                  <th className="text-center py-3 px-2">Days</th>
                  <th className="text-center py-3 px-2">Puzzles</th>
                  <th className="text-center py-3 px-2">OTB</th>
                </tr>
              </thead>
              <tbody>
                {weeklyStats.map((week) => (
                  <tr
                    key={week.weekNumber}
                    className="border-b border-border/50 hover:bg-secondary/30"
                  >
                    <td className="py-3 px-2 font-medium">
                      Week {week.weekNumber}
                    </td>
                    <td className="py-3 px-2 text-muted-foreground text-xs max-w-[150px] truncate">
                      {week.themeA}
                    </td>
                    <td className="py-3 px-2 text-muted-foreground text-xs max-w-[150px] truncate">
                      {week.themeB}
                    </td>
                    <td className="py-3 px-2 text-center">
                      <Badge
                        variant={
                          week.completedDays === 7
                            ? 'success'
                            : week.completedDays > 0
                            ? 'secondary'
                            : 'outline'
                        }
                      >
                        {week.completedDays}/7
                      </Badge>
                    </td>
                    <td className="py-3 px-2 text-center font-mono">
                      {week.totalPuzzles}
                    </td>
                    <td className="py-3 px-2 text-center">
                      {week.otbResult ? (
                        <Badge
                          className={cn(
                            week.otbResult === 'win' && 'result-win',
                            week.otbResult === 'loss' && 'result-loss',
                            week.otbResult === 'draw' && 'result-draw'
                          )}
                        >
                          {week.otbResult.charAt(0).toUpperCase()}
                          {week.otbWasHigherRanked && '★'}
                        </Badge>
                      ) : (
                        <span className="text-muted-foreground">—</span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
