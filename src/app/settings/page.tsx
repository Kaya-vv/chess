'use client';

import { useEffect, useState } from 'react';
import {
  Settings as SettingsIcon,
  Bell,
  Download,
  Upload,
  Moon,
  Sun,
  Lock,
  Info,
  Globe,
  Loader2,
  CheckCircle2,
  AlertCircle,
  Trophy,
  Calendar,
  Puzzle,
  Swords,
  BookOpen,
  RotateCcw,
} from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Switch } from '@/components/ui/switch';
import { Badge } from '@/components/ui/badge';
import { Alert, AlertDescription } from '@/components/ui/alert';

interface Settings {
  id: string;
  dailyTacticsReminder: boolean;
  rapidGameReminder: boolean;
  otbReviewReminder: boolean;
  reminderTime: string;
  theme: string;
  passcodeEnabled: boolean;
  chessComUsername: string | null;
  dailyPuzzleTarget: number;
  rapidGameDays: string;
  otbGameDay: string | null;
  openingRepertoire: string;
}

interface SyncResult {
  gamesImported: number;
  gamesSkipped: number;
  parseErrors: number;
  nonRapidSkipped: number;
  errors?: string[];
}

export default function SettingsPage() {
  const [settings, setSettings] = useState<Settings | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [syncing, setSyncing] = useState(false);
  const [syncResult, setSyncResult] = useState<SyncResult | null>(null);
  const [syncError, setSyncError] = useState<string | null>(null);
  const [resettingAnalysis, setResettingAnalysis] = useState(false);
  const [resetResult, setResetResult] = useState<{ gamesReset: number; takeawaysDeleted: number } | null>(null);
  const [showResetConfirm, setShowResetConfirm] = useState(false);

  const fetchSettings = async () => {
    try {
      const res = await fetch('/api/settings');
      const data = await res.json();
      setSettings(data);
    } catch (error) {
      console.error('Error fetching settings:', error);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchSettings();
  }, []);

  const updateSetting = async (field: keyof Settings, value: unknown) => {
    if (!settings) return;

    setSaving(true);
    try {
      const res = await fetch('/api/settings', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ [field]: value }),
      });

      if (res.ok) {
        setSettings((prev) => (prev ? { ...prev, [field]: value } : prev));
      }
    } catch (error) {
      console.error('Error updating setting:', error);
    } finally {
      setSaving(false);
    }
  };

  const handleExportJSON = async () => {
    try {
      const res = await fetch('/api/plan');
      const data = await res.json();

      const blob = new Blob([JSON.stringify(data, null, 2)], {
        type: 'application/json',
      });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `chess-tracker-backup-${new Date().toISOString().split('T')[0]}.json`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
    } catch (error) {
      console.error('Error exporting data:', error);
    }
  };

  const handleExportMarkdown = async () => {
    try {
      const res = await fetch('/api/plan');
      const data = await res.json();

      // Generate markdown from the plan data
      let markdown = `# Chess Improvement Plan - Progress Export\n\n`;
      markdown += `**Exported:** ${new Date().toLocaleDateString()}\n\n`;
      markdown += `---\n\n`;

      markdown += `## Current Stats\n\n`;
      markdown += `| Metric | Value |\n`;
      markdown += `|--------|-------|\n`;
      markdown += `| Puzzle Rating | ${data.currentPuzzleRating} |\n`;
      markdown += `| Club Ranking | #${data.currentClubRanking} / ${data.totalClubPlayers} |\n`;
      markdown += `| OTB Record | ${data.otbWins}-${data.otbDraws}-${data.otbLosses} |\n`;
      markdown += `| Wins vs Higher Ranked | ${data.winsVsHigherRanked} |\n\n`;

      markdown += `---\n\n`;

      // Add weekly data
      if (data.weeks) {
        for (const week of data.weeks) {
          markdown += `## Week ${week.weekNumber}\n\n`;
          markdown += `**${week.startDate} - ${week.endDate}**\n\n`;
          markdown += `**Theme A:** ${week.themeA}\n`;
          markdown += `**Theme B:** ${week.themeB}\n\n`;

          if (week.dayEntries) {
            markdown += `### Daily Tactics\n\n`;
            for (const day of week.dayEntries) {
              const checkbox = day.completed ? '[x]' : '[ ]';
              markdown += `- ${checkbox} ${day.dayOfWeek} - ${day.puzzlesDone} puzzles\n`;
            }
            markdown += `\n`;
          }

          if (week.highlightMoment) {
            markdown += `**Highlight:** ${week.highlightMoment}\n\n`;
          }

          markdown += `---\n\n`;
        }
      }

      const blob = new Blob([markdown], { type: 'text/markdown' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `chess-progress-${new Date().toISOString().split('T')[0]}.md`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
    } catch (error) {
      console.error('Error exporting markdown:', error);
    }
  };

  const handleSync = async () => {
    if (!settings?.chessComUsername) return;

    setSyncing(true);
    setSyncError(null);
    setSyncResult(null);

    try {
      const res = await fetch('/api/chess-com/sync', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ username: settings.chessComUsername }),
      });

      const result = await res.json();

      if (!res.ok) {
        setSyncError(result.error || 'Sync failed');
      } else {
        setSyncResult(result);
      }
    } catch (error) {
      setSyncError('Network error. Please try again.');
    } finally {
      setSyncing(false);
    }
  };

  const handleResetAnalysis = async () => {
    setResettingAnalysis(true);
    setResetResult(null);
    try {
      const res = await fetch('/api/games/reset-analysis', { method: 'POST' });
      const result = await res.json();
      if (res.ok) {
        setResetResult(result);
        setShowResetConfirm(false);
      }
    } catch (error) {
      console.error('Error resetting analysis:', error);
    } finally {
      setResettingAnalysis(false);
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-[60vh]">
        <div className="animate-pulse text-muted-foreground">Loading settings...</div>
      </div>
    );
  }

  if (!settings) {
    return (
      <div className="text-center py-12">
        <p className="text-muted-foreground">Unable to load settings.</p>
      </div>
    );
  }

  return (
    <div className="space-y-6 animate-slide-up max-w-2xl">
      {/* Header */}
      <div>
        <h1 className="text-3xl font-bold tracking-tight">Settings</h1>
        <p className="text-muted-foreground">
          Configure your tracker preferences
        </p>
      </div>

      {/* Reminders */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Bell className="w-5 h-5" />
            Reminders
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-6">
          <div className="flex items-center justify-between">
            <div>
              <Label>Daily Tactics Reminder</Label>
              <p className="text-sm text-muted-foreground">
                Remind me to do puzzles every day
              </p>
            </div>
            <Switch
              checked={settings.dailyTacticsReminder}
              onCheckedChange={(checked) =>
                updateSetting('dailyTacticsReminder', checked)
              }
            />
          </div>

          <div className="flex items-center justify-between">
            <div>
              <Label>Rapid Game Reminder</Label>
              <p className="text-sm text-muted-foreground">
                Remind me on Wed/Fri/Sun to play
              </p>
            </div>
            <Switch
              checked={settings.rapidGameReminder}
              onCheckedChange={(checked) =>
                updateSetting('rapidGameReminder', checked)
              }
            />
          </div>

          <div className="flex items-center justify-between">
            <div>
              <Label>OTB Review Reminder</Label>
              <p className="text-sm text-muted-foreground">
                Remind me on Wed to review Tuesday's game
              </p>
            </div>
            <Switch
              checked={settings.otbReviewReminder}
              onCheckedChange={(checked) =>
                updateSetting('otbReviewReminder', checked)
              }
            />
          </div>

          <div className="space-y-2">
            <Label>Reminder Time</Label>
            <Input
              type="time"
              value={settings.reminderTime}
              onChange={(e) => updateSetting('reminderTime', e.target.value)}
              className="w-32"
            />
          </div>

          <div className="p-3 rounded-lg bg-secondary/50 border border-border/50">
            <p className="text-sm text-muted-foreground flex items-start gap-2">
              <Info className="w-4 h-4 mt-0.5 shrink-0" />
              Reminders use browser notifications. Make sure to allow notifications when prompted.
            </p>
          </div>
        </CardContent>
      </Card>

      {/* Training Schedule */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Calendar className="w-5 h-5 text-cyan-400" />
            Training Schedule
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-6">
          {/* Daily Puzzle Target */}
          <div className="space-y-2">
            <Label className="flex items-center gap-2">
              <Puzzle className="w-4 h-4 text-emerald-400" />
              Daily Puzzle Target
            </Label>
            <div className="flex items-center gap-3">
              <Input
                type="number"
                min={1}
                max={100}
                value={settings.dailyPuzzleTarget ?? 15}
                onChange={(e) => {
                  const val = parseInt(e.target.value) || 15;
                  updateSetting('dailyPuzzleTarget', Math.max(1, Math.min(100, val)));
                }}
                className="w-24"
              />
              <span className="text-sm text-muted-foreground">puzzles per day</span>
            </div>
          </div>

          {/* Rapid Game Days */}
          <div className="space-y-2">
            <Label className="flex items-center gap-2">
              <Swords className="w-4 h-4 text-blue-400" />
              Rapid Game Days
            </Label>
            <p className="text-xs text-muted-foreground mb-2">
              Select which days you play rapid games online
            </p>
            <div className="flex flex-wrap gap-2">
              {['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].map((day) => {
                const currentDays = (settings.rapidGameDays || 'Wed,Fri,Sun').split(',').map(d => d.trim());
                const isSelected = currentDays.includes(day);
                return (
                  <Button
                    key={day}
                    size="sm"
                    variant={isSelected ? 'default' : 'outline'}
                    className={isSelected ? 'bg-blue-600 hover:bg-blue-700' : ''}
                    onClick={() => {
                      const newDays = isSelected
                        ? currentDays.filter(d => d !== day)
                        : [...currentDays, day];
                      // Keep in weekday order
                      const ordered = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun']
                        .filter(d => newDays.includes(d));
                      updateSetting('rapidGameDays', ordered.join(','));
                    }}
                  >
                    {day}
                  </Button>
                );
              })}
            </div>
          </div>

          {/* OTB Game Day */}
          <div className="space-y-2">
            <Label className="flex items-center gap-2">
              <Trophy className="w-4 h-4 text-amber-400" />
              OTB Club Night
            </Label>
            <p className="text-xs text-muted-foreground mb-2">
              Which day is your over-the-board club night?
            </p>
            <div className="flex flex-wrap gap-2">
              {['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun', 'None'].map((day) => {
                const currentDay = settings.otbGameDay ?? 'Tue';
                const isSelected = day === 'None' ? !currentDay : currentDay === day;
                return (
                  <Button
                    key={day}
                    size="sm"
                    variant={isSelected ? 'default' : 'outline'}
                    className={isSelected ? 'bg-amber-600 hover:bg-amber-700' : ''}
                    onClick={() => {
                      updateSetting('otbGameDay', day === 'None' ? null : day);
                    }}
                  >
                    {day}
                  </Button>
                );
              })}
            </div>
          </div>

          {/* Opening Repertoire */}
          <div className="space-y-2">
            <Label className="flex items-center gap-2">
              <BookOpen className="w-4 h-4 text-purple-400" />
              Opening Repertoire
            </Label>
            <p className="text-xs text-muted-foreground mb-2">
              Comma-separated list of your main openings
            </p>
            <Input
              value={settings.openingRepertoire || 'Jobava London,Caro-Kann,Semi-Slav'}
              onChange={(e) => updateSetting('openingRepertoire', e.target.value)}
              placeholder="e.g. Jobava London, Caro-Kann, Semi-Slav"
            />
          </div>
        </CardContent>
      </Card>

      {/* Chess.com Integration */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Globe className="w-5 h-5 text-blue-400" />
            Chess.com Integration
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="space-y-2">
            <Label htmlFor="chess-username">Chess.com Username</Label>
            <div className="flex gap-2">
              <Input
                id="chess-username"
                value={settings.chessComUsername || ''}
                onChange={(e) => updateSetting('chessComUsername', e.target.value)}
                placeholder="your-username"
                className="flex-1"
              />
            </div>
            <p className="text-xs text-muted-foreground">
              Used to automatically import your rapid games for analysis.
            </p>
          </div>

          {settings.chessComUsername && (
            <Button
              onClick={handleSync}
              disabled={syncing}
              className="w-full bg-blue-600 hover:bg-blue-700 text-white"
            >
              {syncing ? (
                <>
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                  Syncing Games...
                </>
              ) : (
                <>
                  <Globe className="mr-2 h-4 w-4" />
                  Sync Chess.com Games
                </>
              )}
            </Button>
          )}

          {syncResult && (
            <div className="space-y-2">
              <Alert className="bg-emerald-500/10 border-emerald-500/30 text-emerald-400">
                <CheckCircle2 className="h-4 w-4" />
                <AlertDescription>
                  Imported {syncResult.gamesImported} rapid games
                  {syncResult.gamesSkipped > 0 &&
                    ` (${syncResult.gamesSkipped} duplicates skipped)`}
                </AlertDescription>
              </Alert>

              {(syncResult.nonRapidSkipped > 0 || syncResult.parseErrors > 0) && (
                <p className="text-[10px] text-muted-foreground px-1">
                  Note: {syncResult.nonRapidSkipped || 0} non-rapid games and {syncResult.parseErrors || 0} failed to parse.
                </p>
              )}
            </div>
          )}

          {syncError && (
            <Alert variant="destructive">
              <AlertCircle className="h-4 w-4" />
              <AlertDescription>{syncError}</AlertDescription>
            </Alert>
          )}
        </CardContent>
      </Card>

      {/* Appearance */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Moon className="w-5 h-5" />
            Appearance
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="flex items-center justify-between">
            <div>
              <Label>Theme</Label>
              <p className="text-sm text-muted-foreground">
                Choose light or dark mode
              </p>
            </div>
            <div className="flex items-center gap-2">
              <Button
                variant={settings.theme === 'light' ? 'default' : 'outline'}
                size="sm"
                onClick={() => updateSetting('theme', 'light')}
              >
                <Sun className="w-4 h-4" />
              </Button>
              <Button
                variant={settings.theme === 'dark' ? 'default' : 'outline'}
                size="sm"
                onClick={() => updateSetting('theme', 'dark')}
              >
                <Moon className="w-4 h-4" />
              </Button>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Security */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Lock className="w-5 h-5" />
            Security
            <Badge variant="secondary">Optional</Badge>
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="flex items-center justify-between">
            <div>
              <Label>Passcode Lock</Label>
              <p className="text-sm text-muted-foreground">
                Require a passcode to access the app
              </p>
            </div>
            <Switch
              checked={settings.passcodeEnabled}
              onCheckedChange={(checked) =>
                updateSetting('passcodeEnabled', checked)
              }
            />
          </div>
        </CardContent>
      </Card>

      {/* Data Management */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Download className="w-5 h-5" />
            Data Management
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid gap-3">
            <Button variant="outline" onClick={handleExportJSON}>
              <Download className="w-4 h-4 mr-2" />
              Export as JSON
            </Button>
            <Button variant="outline" onClick={handleExportMarkdown}>
              <Download className="w-4 h-4 mr-2" />
              Export as Markdown
            </Button>
          </div>

          <div className="pt-4 border-t border-border/50">
            <p className="text-sm text-muted-foreground mb-3">
              Import data from a backup file:
            </p>
            <Button variant="outline" disabled>
              <Upload className="w-4 h-4 mr-2" />
              Import JSON Backup
              <Badge variant="secondary" className="ml-2">
                Coming Soon
              </Badge>
            </Button>
          </div>

          <div className="pt-4 border-t border-border/50">
            <p className="text-sm text-muted-foreground mb-2">
              Reset all game analysis data so you can re-run deep analysis with the latest engine improvements. Your games, reflections, and PGNs are kept.
            </p>
            {!showResetConfirm ? (
              <Button
                variant="outline"
                className="border-amber-500/50 text-amber-400 hover:bg-amber-500/10"
                onClick={() => setShowResetConfirm(true)}
              >
                <RotateCcw className="w-4 h-4 mr-2" />
                Reset All Analysis
              </Button>
            ) : (
              <div className="space-y-3 p-3 rounded-lg bg-amber-500/10 border border-amber-500/30">
                <p className="text-sm text-amber-300">
                  This will clear accuracy scores, blunder classifications, critical moments, and reflections for all analyzed games, and remove all auto-generated takeaways. You'll need to re-run deep analysis on each game.
                </p>
                <div className="flex gap-2">
                  <Button
                    variant="destructive"
                    size="sm"
                    disabled={resettingAnalysis}
                    onClick={handleResetAnalysis}
                  >
                    {resettingAnalysis ? (
                      <>
                        <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                        Resetting...
                      </>
                    ) : (
                      'Confirm Reset'
                    )}
                  </Button>
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => setShowResetConfirm(false)}
                  >
                    Cancel
                  </Button>
                </div>
              </div>
            )}

            {resetResult && (
              <Alert className="mt-3 bg-emerald-500/10 border-emerald-500/30 text-emerald-400">
                <CheckCircle2 className="h-4 w-4" />
                <AlertDescription>
                  Reset analysis for {resetResult.gamesReset} game{resetResult.gamesReset !== 1 ? 's' : ''} and removed {resetResult.takeawaysDeleted} auto-generated takeaway{resetResult.takeawaysDeleted !== 1 ? 's' : ''}. Go to Games to re-run deep analysis.
                </AlertDescription>
              </Alert>
            )}
          </div>
        </CardContent>
      </Card>

      {/* About */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Info className="w-5 h-5" />
            About
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="space-y-2 text-sm text-muted-foreground">
            <p>
              <strong className="text-foreground">Chess Progression Tracker</strong>
            </p>
            <p>
              A 12-week chess improvement companion designed to build consistency
              and celebrate progress.
            </p>
            <p className="pt-2">
              Based on your improvement plan: Feb 2 - Apr 27, 2026
            </p>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
