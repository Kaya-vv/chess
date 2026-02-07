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
import { getOpeningName } from '@/lib/opening-utils';
import {
  TrendingUp,
  Target,
  Trophy,
  Crown,
  Puzzle,
  Calendar,
  Swords,
  CheckCircle2,
  Brain,
  History,
  AlertCircle,
  Zap,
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
    currentRapidRating: number;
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
  puzzleRatingHistory: { date: string; rating: number }[];
  rapidRatingHistory: { date: string; rating: number }[];
  patterns: {
    openingPerformance: {
      name: string;
      count: number;
      winRate: number;
      avgAccuracy: number | null;
    }[];
    lossReasonDistribution: Record<string, number>;
    weeklyAccuracy: { week: number; avgAccuracy: number | null }[];
    insights: {
      thrownLeads: number;
      timeLosses: number;
      longGameVulnerability: boolean;
      tacticalConsistency: boolean;
    };
  };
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

  const { plan, weeklyStats, overall, heatmapData, puzzleRatingHistory, rapidRatingHistory, patterns } = stats;

  // Calculate progress percentages
  const puzzleProgress = plan ? Math.min(
    100,
    ((plan.currentPuzzleRating - 1600) / ((plan.targetPuzzleRating || 1800) - 1600)) * 100
  ) : 0;

  const rankProgress = plan ? Math.min(
    100,
    ((16 - plan.currentClubRanking) / (16 - (plan.targetClubRanking || 1))) * 100
  ) : 0;

  // Chart data
  const weeklyPuzzleData = weeklyStats.map((w) => ({
    week: `W${w.weekNumber}`,
    puzzles: w.totalPuzzles,
    completion: w.completionRate,
  }));

  // Format rating history data for charts
  const puzzleRatingData =
    puzzleRatingHistory.length > 0
      ? puzzleRatingHistory.map((item, index) => ({
          date: format(parseISO(item.date), 'MMM d'),
          rating: item.rating,
          index,
        }))
      : [{ date: 'Start', rating: plan.currentPuzzleRating, index: 0 }];

  const rapidRatingData =
    rapidRatingHistory.length > 0
      ? rapidRatingHistory.map((item, index) => ({
          date: format(parseISO(item.date), 'MMM d'),
          rating: item.rating,
          index,
        }))
      : [{ date: 'Start', rating: plan.currentRapidRating, index: 0 }];

  // Helper for dynamic domains
  const getDomain = (data: any[], key: string, fallback: [number, number]) => {
    const values = data.map(d => d[key]).filter(v => typeof v === 'number');
    if (values.length === 0) return fallback;
    const min = Math.min(...values);
    const max = Math.max(...values);
    return [Math.max(0, min - 50), max + 50];
  };

  const accuracyChartData = patterns.weeklyAccuracy.map(w => ({
    week: `W${w.week}`,
    accuracy: w.avgAccuracy,
    puzzles: weeklyStats.find(ws => ws.weekNumber === w.week)?.totalPuzzles || 0
  }));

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

        {/* Rating Trends */}
        <div className="grid grid-cols-1 gap-4">
          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="flex items-center gap-2 text-sm font-medium">
                <TrendingUp className="w-4 h-4 text-emerald-500" />
                Puzzle Rating
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="h-[100px]">
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart data={puzzleRatingData}>
                    <XAxis dataKey="date" hide />
                    <YAxis domain={getDomain(puzzleRatingData, 'rating', [1500, 1900])} hide />
                    <Tooltip
                      contentStyle={{ backgroundColor: '#111', border: '1px solid #333', fontSize: '12px' }}
                      formatter={(value: number) => [`${value}`, 'Rating']}
                      labelFormatter={(label) => label}
                    />
                    <Line type="monotone" dataKey="rating" stroke="#22c55e" strokeWidth={2} dot={{ r: 3 }} />
                  </LineChart>
                </ResponsiveContainer>
              </div>
              <div className="mt-2 flex justify-between items-baseline">
                <span className="text-2xl font-bold">{plan.currentPuzzleRating}</span>
                <span className="text-xs text-muted-foreground">Target: {plan.targetPuzzleRating}</span>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="flex items-center gap-2 text-sm font-medium">
                <Zap className="w-4 h-4 text-blue-500" />
                Rapid Rating
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="h-[100px]">
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart data={rapidRatingData}>
                    <XAxis dataKey="date" hide />
                    <YAxis domain={getDomain(rapidRatingData, 'rating', [1000, 1500])} hide />
                    <Tooltip
                      contentStyle={{ backgroundColor: '#111', border: '1px solid #333', fontSize: '12px' }}
                      formatter={(value: number) => [`${value}`, 'Rating']}
                      labelFormatter={(label) => label}
                    />
                    <Line type="monotone" dataKey="rating" stroke="#3b82f6" strokeWidth={2} dot={{ r: 3 }} />
                  </LineChart>
                </ResponsiveContainer>
              </div>
              <div className="mt-2 flex justify-between items-baseline">
                <span className="text-2xl font-bold">{plan.currentRapidRating}</span>
                <span className="text-xs text-muted-foreground">Online Rank</span>
              </div>
            </CardContent>
          </Card>
        </div>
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
                  <th className="text-center py-3 px-2">Rapid</th>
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
                      {week.rapidGamesPlayed > 0 ? (
                        <div className="flex flex-col items-center">
                          <span className="text-xs font-bold">{week.rapidWins}W {week.rapidLosses}L</span>
                          <span className="text-[10px] text-muted-foreground">{week.rapidGamesPlayed} games</span>
                        </div>
                      ) : (
                        <span className="text-muted-foreground">—</span>
                      )}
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

      {/* --- PHASE 3: DEEP PATTERN ANALYTICS --- */}
      <div className="space-y-6">
        <div className="flex items-center gap-2 mt-8">
          <Brain className="w-6 h-6 text-purple-400" />
          <h2 className="text-2xl font-bold tracking-tight">Personalized Pattern Analysis</h2>
        </div>

        <div className="grid lg:grid-cols-3 gap-6">
          {/* Accuracy vs Tactics Correlation */}
          <Card className="lg:col-span-2">
            <CardHeader>
              <CardTitle className="text-lg flex items-center gap-2">
                <History className="w-5 h-5 text-emerald-400" />
                Performance Stability (Accuracy Trend)
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="h-[250px]">
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart data={accuracyChartData}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#333" />
                    <XAxis dataKey="week" stroke="#666" fontSize={12} />
                    <YAxis domain={[0, 100]} stroke="#666" fontSize={12} />
                    <Tooltip
                      contentStyle={{ backgroundColor: '#111', border: '1px solid #333' }}
                    />
                    <Line
                      type="monotone"
                      dataKey="accuracy"
                      name="Avg Accuracy"
                      stroke="#10b981"
                      strokeWidth={3}
                      dot={{ r: 4 }}
                      activeDot={{ r: 4, fill: "#10b981", strokeWidth: 0 }}
                    />
                  </LineChart>
                </ResponsiveContainer>
              </div>
              <p className="text-xs text-muted-foreground mt-4 italic">
                Comparing your online accuracy across all analyzed games.
              </p>
            </CardContent>
          </Card>

          {/* Hyper-Personalized Advice */}
          <Card className="bg-purple-500/5 border-purple-500/20">
            <CardHeader>
              <CardTitle className="text-lg flex items-center gap-2">
                <Target className="w-5 h-5 text-purple-400" />
                Pattern Insights (Beta)
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              {patterns.insights.thrownLeads > 0 && (
                <div className="p-3 rounded-lg bg-rose-500/10 border border-rose-500/20">
                  <p className="text-sm font-bold text-rose-400">Winning Position Decay</p>
                  <p className="text-xs text-rose-300/80 mt-1">
                    You've thrown {patterns.insights.thrownLeads} games where you had a +2.0 lead. Conversion in winning endgames is your #1 bottleneck.
                  </p>
                </div>
              )}
              {patterns.insights.timeLosses > 2 && (
                <div className="p-3 rounded-lg bg-amber-500/10 border border-amber-500/20">
                  <div className="flex items-center gap-2">
                    <AlertCircle className="w-4 h-4 text-amber-400" />
                    <p className="text-sm font-bold text-amber-400">Clock Management Alert</p>
                  </div>
                  <p className="text-xs text-amber-300/80 mt-1">
                    Significant losses by time detected. You are playing superior chess but losing to the clock. Slow down in critical middlegame transitions.
                  </p>
                </div>
              )}
              {patterns.insights.longGameVulnerability && (
                <div className="p-3 rounded-lg bg-blue-500/10 border border-blue-500/20">
                  <p className="text-sm font-bold text-blue-400">Fatigue Factor</p>
                  <p className="text-xs text-blue-300/80 mt-1">
                    Blunder rate triples after move 40. Your concentration slips in long games.
                  </p>
                </div>
              )}
              {patterns.insights.tacticalConsistency ? (
                <div className="p-3 rounded-lg bg-emerald-500/10 border border-emerald-500/20">
                  <p className="text-sm font-bold text-emerald-400">Tactical Readiness</p>
                  <p className="text-xs text-emerald-300/80 mt-1">
                    Your blunder count is dropping! Puzzle training is starting to reflect in your move quality.
                  </p>
                </div>
              ) : (
                <div className="p-2 text-center text-[10px] text-muted-foreground">
                  Continue analyzing games to unlock more insights...
                </div>
              )}
            </CardContent>
          </Card>
        </div>

        {/* Opening Mastery Table */}
        <Card>
          <CardHeader>
            <CardTitle className="text-lg">Opening Mastery (Top 5 Variations)</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="grid md:grid-cols-2 lg:grid-cols-5 gap-4">
              {patterns.openingPerformance.length > 0 ? patterns.openingPerformance.map((op) => (
                <div key={op.name} className="p-4 rounded-xl bg-secondary/20 border border-border/50">
                  <p className="text-xs font-bold text-emerald-400 uppercase tracking-widest truncate" title={getOpeningName(op.name)}>
                    {getOpeningName(op.name)}
                  </p>
                  <div className="flex items-baseline gap-2 mt-2">
                    <span className="text-2xl font-bold">{op.winRate}%</span>
                    <span className="text-xs text-muted-foreground">win rate</span>
                  </div>
                  <div className="mt-3">
                    <div className="flex justify-between text-[10px] mb-1">
                      <span>Accuracy</span>
                      <span className="font-bold">{op.avgAccuracy}%</span>
                    </div>
                    <Progress value={op.avgAccuracy || 0} className="h-1 bg-zinc-800" />
                  </div>
                </div>
              )) : (
                <div className="col-span-5 py-8 text-center text-muted-foreground text-sm">
                  Sync and analyze games to see opening mastery stats.
                </div>
              )}
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
