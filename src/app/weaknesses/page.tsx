'use client';

import { useEffect, useState } from 'react';
import {
  Target,
  AlertTriangle,
  Clock,
  Swords,
  TrendingUp,
  TrendingDown,
  Minus,
  Brain,
  Zap,
  Shield,
  Crown,
} from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Progress } from '@/components/ui/progress';
import { cn } from '@/lib/utils';
import type { PlayerPatterns } from '@/lib/pattern-engine';
import { LineChart, Line, ResponsiveContainer } from 'recharts';

interface Snapshot {
  weekNumber: number;
  patterns: PlayerPatterns;
  computedAt: string;
}

export default function WeaknessesPage() {
  const [patterns, setPatterns] = useState<PlayerPatterns | null>(null);
  const [snapshots, setSnapshots] = useState<Snapshot[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    Promise.all([
      fetch('/api/patterns').then(res => res.json()),
      fetch('/api/patterns/snapshot').then(res => res.json()),
    ])
      .then(([patternData, snapshotData]) => {
        if (!patternData.error) setPatterns(patternData);
        if (Array.isArray(snapshotData)) setSnapshots(snapshotData);
      })
      .catch(console.error)
      .finally(() => setLoading(false));
  }, []);

  if (loading) {
    return (
      <div className="space-y-6 animate-slide-up">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Weaknesses</h1>
          <p className="text-muted-foreground">Loading your patterns...</p>
        </div>
      </div>
    );
  }

  if (!patterns || patterns.totalAnalyzedGames === 0) {
    return (
      <div className="space-y-6 animate-slide-up">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Weaknesses</h1>
          <p className="text-muted-foreground">Your personalized weakness analysis</p>
        </div>
        <Card>
          <CardContent className="p-8 text-center">
            <Target className="w-12 h-12 mx-auto text-muted-foreground mb-4" />
            <p className="text-muted-foreground">No analyzed games yet.</p>
            <p className="text-sm text-muted-foreground mt-1">
              Go to Games and run deep analysis on your Chess.com games to see personalized weakness insights.
            </p>
          </CardContent>
        </Card>
      </div>
    );
  }

  const trendIcon = patterns.accuracyTrend === 'improving'
    ? <TrendingUp className="w-4 h-4 text-emerald-400" />
    : patterns.accuracyTrend === 'declining'
      ? <TrendingDown className="w-4 h-4 text-rose-400" />
      : <Minus className="w-4 h-4 text-amber-400" />;

  const blunderTypeLabels: Record<string, { label: string; icon: typeof Zap; color: string }> = {
    hung_piece: { label: 'Hanging Pieces', icon: AlertTriangle, color: 'text-rose-400' },
    missed_tactic: { label: 'Missed Tactics', icon: Zap, color: 'text-amber-400' },
    bad_trade: { label: 'Bad Trades', icon: Swords, color: 'text-orange-400' },
    positional: { label: 'Positional Errors', icon: Brain, color: 'text-purple-400' },
    time_pressure: { label: 'Time Pressure', icon: Clock, color: 'text-blue-400' },
  };

  const totalBlunders = Object.values(patterns.blundersByType).reduce((a, b) => a + b, 0);
  const totalPhaseBlunders = patterns.blundersByPhase.opening + patterns.blundersByPhase.middlegame + patterns.blundersByPhase.endgame;

  return (
    <div className="space-y-6 animate-slide-up">
      {/* Header */}
      <div>
        <div className="flex items-center gap-3">
          <h1 className="text-3xl font-bold tracking-tight">Weaknesses</h1>
          {patterns.ratingBracketLabel && (
            <Badge variant="outline" className="text-xs border-emerald-500/30 text-emerald-400">
              {patterns.ratingBracketLabel} Player ({patterns.userRating})
            </Badge>
          )}
        </div>
        <p className="text-muted-foreground">
          Based on {patterns.totalAnalyzedGames} analyzed games out of {patterns.totalGames} total
        </p>
      </div>

      {/* Trend Summary */}
      {snapshots.length >= 2 && (
        <Card className="border-cyan-500/20">
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium flex items-center gap-2">
              <TrendingUp className="w-4 h-4 text-cyan-400" />
              Trend (last {Math.min(snapshots.length, 4)} weeks)
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-2">
            {(['opening', 'middlegame', 'endgame'] as const).map(phase => {
              const recent = snapshots.slice(-4);
              const values = recent.map(s => Math.round(s.patterns.phaseAccuracies?.[phase] || 0));
              const first = values[0];
              const last = values[values.length - 1];
              const diff = last - first;
              const arrow = diff > 3 ? ' \u2191\u2191' : diff > 0 ? ' \u2191' : diff < -3 ? ' \u2193\u2193' : diff < 0 ? ' \u2193' : ' \u2192';
              const color = diff > 3 ? 'text-emerald-400' : diff > 0 ? 'text-emerald-400/70' : diff < -3 ? 'text-rose-400' : diff < 0 ? 'text-rose-400/70' : 'text-amber-400';
              return (
                <div key={phase} className="flex items-center gap-2 text-sm">
                  <span className="capitalize w-24 text-muted-foreground">{phase}:</span>
                  <span className="text-muted-foreground">{values.join('% \u2192 ')}%</span>
                  <span className={cn("font-bold", color)}>{arrow}</span>
                </div>
              );
            })}
          </CardContent>
        </Card>
      )}

      {/* Overview Stats Row */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <Card>
          <CardContent className="p-4 text-center">
            <p className="text-[10px] uppercase text-muted-foreground font-bold mb-1">Avg Accuracy</p>
            <p className="text-2xl font-bold">{patterns.overallAvgAccuracy}%</p>
            <div className="flex items-center justify-center gap-1 mt-1">
              {trendIcon}
              <span className="text-xs text-muted-foreground capitalize">{patterns.accuracyTrend}</span>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4 text-center">
            <p className="text-[10px] uppercase text-muted-foreground font-bold mb-1">Weakest Phase</p>
            <p className="text-2xl font-bold capitalize">{patterns.weakestPhase}</p>
            <p className="text-xs text-muted-foreground mt-1">
              {patterns.phaseAccuracies[patterns.weakestPhase]
                ? `${Math.round(patterns.phaseAccuracies[patterns.weakestPhase])}% avg`
                : ''}
            </p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4 text-center">
            <p className="text-[10px] uppercase text-muted-foreground font-bold mb-1">Time Loss Rate</p>
            <div className="flex items-center justify-center gap-2">
              <p className="text-2xl font-bold">{patterns.timeLossRate}%</p>
              {snapshots.length >= 2 && (
                <ResponsiveContainer width={50} height={20}>
                  <LineChart data={snapshots.map(s => ({ week: s.weekNumber, value: s.patterns.timeLossRate || 0 }))}>
                    <Line type="monotone" dataKey="value" stroke="#f43f5e" strokeWidth={1.5} dot={false} />
                  </LineChart>
                </ResponsiveContainer>
              )}
            </div>
            <p className="text-xs text-muted-foreground mt-1">of losses from clock</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4 text-center">
            <p className="text-[10px] uppercase text-muted-foreground font-bold mb-1">Avg Time Trouble</p>
            <p className="text-2xl font-bold">
              {patterns.avgTimeTroubleMove ? `Move ${patterns.avgTimeTroubleMove}` : 'None'}
            </p>
            <p className="text-xs text-muted-foreground mt-1">
              {patterns.avgTimeTroubleMove ? 'when clock gets critical' : 'good time management'}
            </p>
          </CardContent>
        </Card>
      </div>

      {/* Top 3 Weaknesses */}
      <Card className="border-rose-500/20">
        <CardHeader>
          <CardTitle className="text-lg flex items-center gap-2">
            <AlertTriangle className="w-5 h-5 text-rose-400" />
            Your Top Weaknesses
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          {patterns.top3Weaknesses.length === 0 ? (
            <p className="text-sm text-muted-foreground">Not enough analyzed data to identify patterns yet.</p>
          ) : (
            patterns.top3Weaknesses.map((w, i) => (
              <div key={i} className={cn(
                "p-4 rounded-lg border",
                i === 0 ? "bg-rose-500/5 border-rose-500/20" :
                i === 1 ? "bg-amber-500/5 border-amber-500/20" :
                "bg-blue-500/5 border-blue-500/20"
              )}>
                <div className="flex items-start gap-3">
                  <Badge variant="outline" className={cn(
                    "text-xs shrink-0 mt-0.5",
                    i === 0 ? "border-rose-500/30 text-rose-400" :
                    i === 1 ? "border-amber-500/30 text-amber-400" :
                    "border-blue-500/30 text-blue-400"
                  )}>
                    #{i + 1}
                  </Badge>
                  <div className="space-y-1">
                    <p className="font-semibold">{w.weakness}</p>
                    <p className="text-sm text-muted-foreground">{w.evidence}</p>
                    <p className="text-sm italic mt-2">{w.advice}</p>
                  </div>
                </div>
              </div>
            ))
          )}
        </CardContent>
      </Card>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {/* Phase Accuracy Breakdown */}
        <Card>
          <CardHeader>
            <CardTitle className="text-sm font-medium flex items-center gap-2">
              <Target className="w-4 h-4 text-emerald-400" />
              Phase Accuracy
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            {(['opening', 'middlegame', 'endgame'] as const).map(phase => {
              const acc = Math.round(patterns.phaseAccuracies[phase] || 0);
              const isWeakest = phase === patterns.weakestPhase;
              const color = acc >= 75 ? 'bg-emerald-500' : acc >= 60 ? 'bg-amber-500' : 'bg-rose-500';
              const trendData = snapshots.length >= 2
                ? snapshots.map(s => ({ week: s.weekNumber, value: Math.round(s.patterns.phaseAccuracies?.[phase] || 0) }))
                : null;
              return (
                <div key={phase} className="space-y-1">
                  <div className="flex justify-between text-sm">
                    <span className={cn("capitalize", isWeakest && "text-rose-400 font-semibold")}>
                      {phase} {isWeakest && '(weakest)'}
                    </span>
                    <div className="flex items-center gap-2">
                      {trendData && (
                        <ResponsiveContainer width={60} height={20}>
                          <LineChart data={trendData}>
                            <Line type="monotone" dataKey="value" stroke="#22c55e" strokeWidth={1.5} dot={false} />
                          </LineChart>
                        </ResponsiveContainer>
                      )}
                      <span className="font-bold">{acc}%</span>
                    </div>
                  </div>
                  <div className="h-2 bg-secondary rounded-full overflow-hidden">
                    <div className={`h-full ${color} rounded-full transition-all`} style={{ width: `${acc}%` }} />
                  </div>
                  <p className="text-[10px] text-muted-foreground">
                    {patterns.blundersByPhase[phase]} blunders in this phase
                  </p>
                </div>
              );
            })}
          </CardContent>
        </Card>

        {/* Blunder Type Distribution */}
        <Card>
          <CardHeader>
            <CardTitle className="text-sm font-medium flex items-center gap-2">
              <Zap className="w-4 h-4 text-amber-400" />
              What Causes Your Blunders
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            {totalBlunders === 0 ? (
              <p className="text-sm text-muted-foreground">No blunder data yet. Run deep analysis on your games.</p>
            ) : (
              Object.entries(patterns.blundersByType)
                .sort(([, a], [, b]) => b - a)
                .filter(([, count]) => count > 0)
                .map(([type, count]) => {
                  const info = blunderTypeLabels[type] || { label: type, icon: AlertTriangle, color: 'text-muted-foreground' };
                  const Icon = info.icon;
                  const percent = Math.round((count / totalBlunders) * 100);
                  return (
                    <div key={type} className="flex items-center gap-3">
                      <Icon className={cn("w-4 h-4 shrink-0", info.color)} />
                      <div className="flex-1 space-y-1">
                        <div className="flex justify-between text-sm">
                          <span>{info.label}</span>
                          <span className="text-muted-foreground">{count} ({percent}%)</span>
                        </div>
                        <div className="h-1.5 bg-secondary rounded-full overflow-hidden">
                          <div className="h-full bg-foreground/30 rounded-full" style={{ width: `${percent}%` }} />
                        </div>
                      </div>
                    </div>
                  );
                })
            )}
          </CardContent>
        </Card>

        {/* Opening Report Card */}
        <Card className="md:col-span-2">
          <CardHeader>
            <CardTitle className="text-sm font-medium flex items-center gap-2">
              <Swords className="w-4 h-4 text-blue-400" />
              Opening Report Card
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="text-[10px] uppercase text-muted-foreground border-b border-border/50">
                    <th className="text-left py-2 font-medium">Opening</th>
                    <th className="text-center py-2 font-medium">Games</th>
                    <th className="text-center py-2 font-medium">Win Rate</th>
                    <th className="text-center py-2 font-medium">Avg Accuracy</th>
                    <th className="text-left py-2 font-medium">Verdict</th>
                  </tr>
                </thead>
                <tbody>
                  {patterns.openingStats.slice(0, 10).map((op) => {
                    const verdict = op.winRate >= 60 ? 'Keep playing' :
                      op.winRate >= 40 ? 'Needs work' :
                      op.games >= 5 ? 'Consider dropping' : 'Too few games';
                    const verdictColor = op.winRate >= 60 ? 'text-emerald-400' :
                      op.winRate >= 40 ? 'text-amber-400' : 'text-rose-400';

                    return (
                      <tr key={op.name} className="border-b border-border/20">
                        <td className="py-2 font-medium max-w-[200px] truncate">{op.name}</td>
                        <td className="py-2 text-center text-muted-foreground">{op.games}</td>
                        <td className="py-2 text-center">
                          <span className={cn(
                            "font-bold",
                            op.winRate >= 60 ? "text-emerald-400" :
                            op.winRate >= 40 ? "text-amber-400" : "text-rose-400"
                          )}>
                            {op.winRate}%
                          </span>
                        </td>
                        <td className="py-2 text-center text-muted-foreground">
                          {op.avgAccuracy ? `${op.avgAccuracy}%` : '—'}
                        </td>
                        <td className={cn("py-2 text-xs", verdictColor)}>
                          {verdict}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </CardContent>
        </Card>

        {/* Performance by Rating */}
        <Card>
          <CardHeader>
            <CardTitle className="text-sm font-medium flex items-center gap-2">
              <Crown className="w-4 h-4 text-amber-400" />
              Performance by Opponent Strength
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            {[
              { label: 'vs Higher Rated', data: patterns.performanceByRatingDiff.vsHigher, icon: TrendingUp },
              { label: 'vs Equal Rated', data: patterns.performanceByRatingDiff.vsEqual, icon: Minus },
              { label: 'vs Lower Rated', data: patterns.performanceByRatingDiff.vsLower, icon: TrendingDown },
            ].map(({ label, data, icon: Icon }) => (
              <div key={label} className="flex items-center gap-3">
                <Icon className="w-4 h-4 text-muted-foreground shrink-0" />
                <div className="flex-1">
                  <div className="flex justify-between text-sm mb-1">
                    <span>{label}</span>
                    <span className="text-muted-foreground">{data.games} games</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <div className="h-2 flex-1 bg-secondary rounded-full overflow-hidden">
                      <div
                        className={cn(
                          "h-full rounded-full",
                          data.winRate >= 50 ? "bg-emerald-500" : "bg-rose-500"
                        )}
                        style={{ width: `${data.winRate}%` }}
                      />
                    </div>
                    <span className="text-sm font-bold w-10 text-right">{data.winRate}%</span>
                  </div>
                </div>
              </div>
            ))}
          </CardContent>
        </Card>

        {/* Blunders by Phase */}
        <Card>
          <CardHeader>
            <CardTitle className="text-sm font-medium flex items-center gap-2">
              <Shield className="w-4 h-4 text-purple-400" />
              Where Blunders Happen
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            {totalPhaseBlunders === 0 ? (
              <p className="text-sm text-muted-foreground">No blunder phase data yet.</p>
            ) : (
              (['opening', 'middlegame', 'endgame'] as const).map(phase => {
                const count = patterns.blundersByPhase[phase];
                const percent = Math.round((count / totalPhaseBlunders) * 100);
                return (
                  <div key={phase} className="flex items-center gap-3">
                    <span className="capitalize text-sm w-24">{phase}</span>
                    <div className="flex-1 h-2 bg-secondary rounded-full overflow-hidden">
                      <div className="h-full bg-rose-500/70 rounded-full" style={{ width: `${percent}%` }} />
                    </div>
                    <span className="text-sm text-muted-foreground w-16 text-right">{count} ({percent}%)</span>
                  </div>
                );
              })
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
