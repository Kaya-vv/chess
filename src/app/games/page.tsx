'use client';

import { useEffect, useState } from 'react';
import { format, parseISO } from 'date-fns';
import {
  Trophy,
  Swords,
  Plus,
  Crown,
  ExternalLink,
  Filter,
} from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import { Textarea } from '@/components/ui/textarea';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Checkbox } from '@/components/ui/checkbox';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog';
import { cn } from '@/lib/utils';
import confetti from 'canvas-confetti';

const GAME_OUTCOME_REASONS = [
  { value: 'tactics', label: 'Tactics (missed tactic or got outplayed)' },
  { value: 'time', label: 'Time trouble' },
  { value: 'opening', label: 'Opening preparation' },
  { value: 'endgame', label: 'Endgame technique' },
  { value: 'opponent_blunder', label: 'Opponent blundered' },
  { value: 'good_play', label: 'Good positional play' },
];

interface RapidGame {
  id: string;
  date: string;
  result: string;
  keyTakeaway: string | null;
  pgn: string | null;
  link: string | null;
  analyzed: boolean;
  criticalMoment: string | null;
  lossReason: string | null;
  reflection: string | null;
  week: {
    weekNumber: number;
  };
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
  criticalMoment: string | null;
  lossReason: string | null;
  reflection: string | null;
  week: {
    weekNumber: number;
  };
}

export default function GamesPage() {
  const [rapidGames, setRapidGames] = useState<RapidGame[]>([]);
  const [otbGames, setOTBGames] = useState<OTBGame[]>([]);
  const [loading, setLoading] = useState(true);
  const [showRapidModal, setShowRapidModal] = useState(false);
  const [showOTBModal, setShowOTBModal] = useState(false);
  const [filterHigherRanked, setFilterHigherRanked] = useState(false);

  // Rapid game form state
  const [rapidResult, setRapidResult] = useState<string>('');
  const [rapidTakeaway, setRapidTakeaway] = useState('');
  const [rapidLink, setRapidLink] = useState('');
  const [rapidPgn, setRapidPgn] = useState('');
  const [rapidCriticalMoment, setRapidCriticalMoment] = useState('');
  const [rapidLossReason, setRapidLossReason] = useState('');
  const [rapidReflection, setRapidReflection] = useState('');

  // OTB game form state
  const [otbOpponent, setOTBOpponent] = useState('');
  const [otbRating, setOTBRating] = useState('');
  const [otbResult, setOTBResult] = useState<string>('');
  const [otbTakeaway, setOTBTakeaway] = useState('');
  const [otbHigherRanked, setOTBHigherRanked] = useState(false);
  const [otbCriticalMoment, setOTBCriticalMoment] = useState('');
  const [otbLossReason, setOTBLossReason] = useState('');
  const [otbReflection, setOTBReflection] = useState('');

  const fetchGames = async () => {
    try {
      const [rapidRes, otbRes] = await Promise.all([
        fetch('/api/games/rapid'),
        fetch('/api/games/otb'),
      ]);

      const rapidData = await rapidRes.json();
      const otbData = await otbRes.json();

      setRapidGames(rapidData);
      setOTBGames(otbData);
    } catch (error) {
      console.error('Error fetching games:', error);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchGames();
  }, []);

  const handleAddRapidGame = async () => {
    if (!rapidResult || !rapidReflection.trim()) return;

    try {
      const res = await fetch('/api/games/rapid', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          result: rapidResult,
          keyTakeaway: rapidTakeaway || null,
          link: rapidLink || null,
          pgn: rapidPgn || null,
          criticalMoment: rapidCriticalMoment || null,
          lossReason: rapidLossReason || null,
          reflection: rapidReflection,
        }),
      });

      if (res.ok) {
        if (rapidResult === 'win') {
          confetti({
            particleCount: 100,
            spread: 70,
            origin: { y: 0.6 },
          });
        }
        setShowRapidModal(false);
        resetRapidForm();
        fetchGames();
      }
    } catch (error) {
      console.error('Error adding rapid game:', error);
    }
  };

  const handleAddOTBGame = async () => {
    if (!otbOpponent || !otbResult || !otbReflection.trim()) return;

    try {
      const res = await fetch('/api/games/otb', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          opponent: otbOpponent,
          opponentRating: otbRating ? parseInt(otbRating) : null,
          result: otbResult,
          keyTakeaway: otbTakeaway || null,
          wasHigherRanked: otbHigherRanked,
          criticalMoment: otbCriticalMoment || null,
          lossReason: otbLossReason || null,
          reflection: otbReflection,
        }),
      });

      if (res.ok) {
        if (otbResult === 'win' && otbHigherRanked) {
          // Big celebration for beating higher-ranked!
          confetti({
            particleCount: 200,
            spread: 100,
            origin: { y: 0.6 },
            colors: ['#22c55e', '#fbbf24', '#f97316'],
          });
        } else if (otbResult === 'win') {
          confetti({
            particleCount: 100,
            spread: 70,
            origin: { y: 0.6 },
          });
        }
        setShowOTBModal(false);
        resetOTBForm();
        fetchGames();
      }
    } catch (error) {
      console.error('Error adding OTB game:', error);
    }
  };

  const resetRapidForm = () => {
    setRapidResult('');
    setRapidTakeaway('');
    setRapidLink('');
    setRapidPgn('');
    setRapidCriticalMoment('');
    setRapidLossReason('');
    setRapidReflection('');
  };

  const resetOTBForm = () => {
    setOTBOpponent('');
    setOTBRating('');
    setOTBResult('');
    setOTBTakeaway('');
    setOTBHigherRanked(false);
    setOTBCriticalMoment('');
    setOTBLossReason('');
    setOTBReflection('');
  };

  const filteredOTBGames = filterHigherRanked
    ? otbGames.filter((g) => g.wasHigherRanked)
    : otbGames;

  // Calculate stats
  const rapidWins = rapidGames.filter((g) => g.result === 'win').length;
  const rapidLosses = rapidGames.filter((g) => g.result === 'loss').length;
  const otbWins = otbGames.filter((g) => g.result === 'win').length;
  const otbLosses = otbGames.filter((g) => g.result === 'loss').length;
  const higherRankedWins = otbGames.filter(
    (g) => g.wasHigherRanked && g.result === 'win'
  ).length;

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-[60vh]">
        <div className="animate-pulse text-muted-foreground">Loading games...</div>
      </div>
    );
  }

  return (
    <div className="space-y-6 animate-slide-up">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Games</h1>
          <p className="text-muted-foreground">
            Track your rapid and OTB matches
          </p>
        </div>
      </div>

      {/* Quick Stats */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <Card>
          <CardContent className="p-4">
            <p className="text-sm text-muted-foreground">Rapid Games</p>
            <p className="text-2xl font-bold stat-number">
              {rapidWins}-{rapidGames.length - rapidWins - rapidLosses}-{rapidLosses}
            </p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <p className="text-sm text-muted-foreground">OTB Games</p>
            <p className="text-2xl font-bold stat-number">
              {otbWins}-{otbGames.length - otbWins - otbLosses}-{otbLosses}
            </p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <p className="text-sm text-muted-foreground">vs Higher Ranked</p>
            <p className="text-2xl font-bold stat-number text-emerald-500">
              {higherRankedWins}
            </p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <p className="text-sm text-muted-foreground">Total Games</p>
            <p className="text-2xl font-bold stat-number">
              {rapidGames.length + otbGames.length}
            </p>
          </CardContent>
        </Card>
      </div>

      {/* Tabs */}
      <Tabs defaultValue="rapid" className="space-y-4">
        <TabsList>
          <TabsTrigger value="rapid" className="gap-2">
            <Swords className="w-4 h-4" />
            Rapid ({rapidGames.length})
          </TabsTrigger>
          <TabsTrigger value="otb" className="gap-2">
            <Crown className="w-4 h-4" />
            OTB ({otbGames.length})
          </TabsTrigger>
        </TabsList>

        {/* Rapid Games Tab */}
        <TabsContent value="rapid" className="space-y-4">
          <div className="flex justify-between items-center">
            <p className="text-sm text-muted-foreground">
              Play on Wed/Fri/Sun. One game per day.
            </p>
            <Dialog open={showRapidModal} onOpenChange={setShowRapidModal}>
              <DialogTrigger asChild>
                <Button>
                  <Plus className="w-4 h-4 mr-2" />
                  Add Rapid Game
                </Button>
              </DialogTrigger>
              <DialogContent className="max-h-[90vh] overflow-y-auto">
                <DialogHeader>
                  <DialogTitle>Log Rapid Game</DialogTitle>
                </DialogHeader>
                <div className="space-y-4 pt-4">
                  <div className="space-y-2">
                    <Label>Result *</Label>
                    <Select value={rapidResult} onValueChange={setRapidResult}>
                      <SelectTrigger>
                        <SelectValue placeholder="Select result" />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="win">Win</SelectItem>
                        <SelectItem value="draw">Draw</SelectItem>
                        <SelectItem value="loss">Loss</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>

                  {/* Post-Game Reflection Section */}
                  <div className="p-4 rounded-lg bg-secondary/30 border border-border/50 space-y-4">
                    <p className="text-sm font-medium text-muted-foreground">
                      Post-Game Reflection (Required)
                    </p>

                    <div className="space-y-2">
                      <Label>Critical Moment</Label>
                      <Input
                        placeholder="e.g., Move 23 - missed the knight fork"
                        value={rapidCriticalMoment}
                        onChange={(e) => setRapidCriticalMoment(e.target.value)}
                      />
                      <p className="text-xs text-muted-foreground">
                        What was the turning point of the game?
                      </p>
                    </div>

                    <div className="space-y-2">
                      <Label>Why did you {rapidResult || 'win/lose'}?</Label>
                      <Select value={rapidLossReason} onValueChange={setRapidLossReason}>
                        <SelectTrigger>
                          <SelectValue placeholder="Select primary reason" />
                        </SelectTrigger>
                        <SelectContent>
                          {GAME_OUTCOME_REASONS.map((reason) => (
                            <SelectItem key={reason.value} value={reason.value}>
                              {reason.label}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>

                    <div className="space-y-2">
                      <Label>What's the lesson? *</Label>
                      <Textarea
                        placeholder="One concrete thing to remember from this game..."
                        value={rapidReflection}
                        onChange={(e) => setRapidReflection(e.target.value)}
                        className="min-h-[80px]"
                      />
                      <p className="text-xs text-muted-foreground">
                        This forces deeper analysis - you can't save without it!
                      </p>
                    </div>
                  </div>

                  <div className="space-y-2">
                    <Label>Chess.com Link (optional)</Label>
                    <Input
                      placeholder="https://chess.com/game/..."
                      value={rapidLink}
                      onChange={(e) => setRapidLink(e.target.value)}
                    />
                  </div>
                  <Button
                    onClick={handleAddRapidGame}
                    className="w-full"
                    disabled={!rapidResult || !rapidReflection.trim()}
                  >
                    Save Game
                  </Button>
                </div>
              </DialogContent>
            </Dialog>
          </div>

          {rapidGames.length > 0 ? (
            <div className="space-y-3">
              {rapidGames.map((game) => (
                <Card key={game.id} className="card-hover">
                  <CardContent className="p-4">
                    <div className="flex items-center gap-4">
                      <Badge
                        className={cn(
                          'text-sm',
                          game.result === 'win' && 'result-win',
                          game.result === 'loss' && 'result-loss',
                          game.result === 'draw' && 'result-draw'
                        )}
                      >
                        {game.result.toUpperCase()}
                      </Badge>
                      <div className="flex-1 min-w-0">
                        <p className="font-medium">
                          Week {game.week.weekNumber} •{' '}
                          {format(parseISO(game.date), 'EEE, MMM d')}
                        </p>
                        {game.keyTakeaway && (
                          <p className="text-sm text-muted-foreground mt-1 line-clamp-2">
                            {game.keyTakeaway}
                          </p>
                        )}
                      </div>
                      {game.link && (
                        <a
                          href={game.link}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="text-muted-foreground hover:text-foreground"
                        >
                          <ExternalLink className="w-4 h-4" />
                        </a>
                      )}
                    </div>
                  </CardContent>
                </Card>
              ))}
            </div>
          ) : (
            <Card>
              <CardContent className="p-8 text-center">
                <Swords className="w-12 h-12 mx-auto text-muted-foreground mb-4" />
                <p className="text-muted-foreground">
                  No rapid games logged yet.
                </p>
                <p className="text-sm text-muted-foreground mt-1">
                  Click "Add Rapid Game" to log your first game.
                </p>
              </CardContent>
            </Card>
          )}
        </TabsContent>

        {/* OTB Games Tab */}
        <TabsContent value="otb" className="space-y-4">
          <div className="flex justify-between items-center">
            <div className="flex items-center gap-4">
              <p className="text-sm text-muted-foreground">
                Club game every Tuesday.
              </p>
              <label className="flex items-center gap-2 text-sm">
                <Checkbox
                  checked={filterHigherRanked}
                  onCheckedChange={(checked) =>
                    setFilterHigherRanked(checked as boolean)
                  }
                />
                <Filter className="w-3 h-3" />
                Higher-ranked only
              </label>
            </div>
            <Dialog open={showOTBModal} onOpenChange={setShowOTBModal}>
              <DialogTrigger asChild>
                <Button>
                  <Plus className="w-4 h-4 mr-2" />
                  Add OTB Game
                </Button>
              </DialogTrigger>
              <DialogContent className="max-h-[90vh] overflow-y-auto">
                <DialogHeader>
                  <DialogTitle>Log OTB Club Game</DialogTitle>
                </DialogHeader>
                <div className="space-y-4 pt-4">
                  <div className="space-y-2">
                    <Label>Opponent Name *</Label>
                    <Input
                      placeholder="Enter opponent name"
                      value={otbOpponent}
                      onChange={(e) => setOTBOpponent(e.target.value)}
                    />
                  </div>
                  <div className="space-y-2">
                    <Label>Opponent Rating (optional)</Label>
                    <Input
                      type="number"
                      placeholder="e.g., 1650"
                      value={otbRating}
                      onChange={(e) => setOTBRating(e.target.value)}
                    />
                  </div>
                  <div className="space-y-2">
                    <Label>Result *</Label>
                    <Select value={otbResult} onValueChange={setOTBResult}>
                      <SelectTrigger>
                        <SelectValue placeholder="Select result" />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="win">Win</SelectItem>
                        <SelectItem value="draw">Draw</SelectItem>
                        <SelectItem value="loss">Loss</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                  <div className="flex items-center gap-2">
                    <Checkbox
                      id="higherRanked"
                      checked={otbHigherRanked}
                      onCheckedChange={(checked) =>
                        setOTBHigherRanked(checked as boolean)
                      }
                    />
                    <Label htmlFor="higherRanked" className="font-normal">
                      Higher-ranked opponent (ranked above #16)
                    </Label>
                  </div>

                  {/* Post-Game Reflection Section */}
                  <div className="p-4 rounded-lg bg-secondary/30 border border-border/50 space-y-4">
                    <p className="text-sm font-medium text-muted-foreground">
                      Post-Game Reflection (Required)
                    </p>

                    <div className="space-y-2">
                      <Label>Critical Moment</Label>
                      <Input
                        placeholder="e.g., Move 31 - the endgame was drawn but I pushed too hard"
                        value={otbCriticalMoment}
                        onChange={(e) => setOTBCriticalMoment(e.target.value)}
                      />
                      <p className="text-xs text-muted-foreground">
                        What was the turning point of the game?
                      </p>
                    </div>

                    <div className="space-y-2">
                      <Label>Why did you {otbResult || 'win/lose'}?</Label>
                      <Select value={otbLossReason} onValueChange={setOTBLossReason}>
                        <SelectTrigger>
                          <SelectValue placeholder="Select primary reason" />
                        </SelectTrigger>
                        <SelectContent>
                          {GAME_OUTCOME_REASONS.map((reason) => (
                            <SelectItem key={reason.value} value={reason.value}>
                              {reason.label}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>

                    <div className="space-y-2">
                      <Label>What's the lesson? *</Label>
                      <Textarea
                        placeholder="One concrete thing to remember from this game..."
                        value={otbReflection}
                        onChange={(e) => setOTBReflection(e.target.value)}
                        className="min-h-[80px]"
                      />
                      <p className="text-xs text-muted-foreground">
                        This forces deeper analysis - you can't save without it!
                      </p>
                    </div>
                  </div>

                  <Button
                    onClick={handleAddOTBGame}
                    className="w-full"
                    disabled={!otbOpponent || !otbResult || !otbReflection.trim()}
                  >
                    Save Game
                  </Button>
                </div>
              </DialogContent>
            </Dialog>
          </div>

          {filteredOTBGames.length > 0 ? (
            <div className="space-y-3">
              {filteredOTBGames.map((game) => (
                <Card key={game.id} className="card-hover">
                  <CardContent className="p-4">
                    <div className="flex items-center gap-4">
                      <Badge
                        className={cn(
                          'text-sm',
                          game.result === 'win' && 'result-win',
                          game.result === 'loss' && 'result-loss',
                          game.result === 'draw' && 'result-draw'
                        )}
                      >
                        {game.result.toUpperCase()}
                      </Badge>
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-2">
                          <p className="font-medium">vs {game.opponent}</p>
                          {game.opponentRating && (
                            <span className="text-sm text-muted-foreground">
                              ({game.opponentRating})
                            </span>
                          )}
                          {game.wasHigherRanked && (
                            <Badge variant="success" className="text-xs">
                              <Trophy className="w-3 h-3 mr-1" />
                              Higher
                            </Badge>
                          )}
                        </div>
                        <p className="text-sm text-muted-foreground">
                          Week {game.week.weekNumber} •{' '}
                          {format(parseISO(game.date), 'EEE, MMM d')}
                        </p>
                        {game.keyTakeaway && (
                          <p className="text-sm text-muted-foreground mt-1 line-clamp-2">
                            {game.keyTakeaway}
                          </p>
                        )}
                      </div>
                    </div>
                  </CardContent>
                </Card>
              ))}
            </div>
          ) : (
            <Card>
              <CardContent className="p-8 text-center">
                <Crown className="w-12 h-12 mx-auto text-muted-foreground mb-4" />
                <p className="text-muted-foreground">
                  {filterHigherRanked
                    ? 'No games against higher-ranked opponents yet.'
                    : 'No OTB games logged yet.'}
                </p>
                <p className="text-sm text-muted-foreground mt-1">
                  Club game is every Tuesday. Log your results here.
                </p>
              </CardContent>
            </Card>
          )}
        </TabsContent>
      </Tabs>
    </div>
  );
}
