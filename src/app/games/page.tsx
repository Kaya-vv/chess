'use client';

import { useRef, useState, useCallback, useMemo, useEffect } from 'react';
import { format, parseISO } from 'date-fns';
import { Chess } from 'chess.js';
import { useStockfish } from '@/hooks/use-stockfish';
import {
  Trophy,
  Swords,
  Plus,
  Crown,
  ExternalLink,
  Filter,
  Globe,
  AlertTriangle,
  Zap,
  Clock,
  Target,
  Sparkles,
  LoaderCircle,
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
import { getOpeningName } from '@/lib/opening-utils';
import { extractClockData, getMovePhase, describeTimeManagement } from '@/lib/pgn-utils';
import { classifyBlunder } from '@/lib/blunder-classifier';
import { generateReflection } from '@/lib/reflection-generator';
import { getPatternContextForOpening } from '@/lib/pattern-engine';
import type { CriticalMoment, BlunderType, GameAnalysisResult, PhaseAccuracy } from '@/lib/analysis-types';
import type { PlayerPatterns } from '@/lib/pattern-engine';
import confetti from 'canvas-confetti';

// Try to parse structured reflection JSON; return null if it's plain text
interface StructuredReflection {
  headline: string;
  moments: string;
  patternAlert: string | null;
  strengths: string[];
  weaknesses: string[];
  advice: string[];
  timeNote: string | null;
}

function parseStructuredReflection(text: string): StructuredReflection | null {
  try {
    const parsed = JSON.parse(text);
    if (parsed && typeof parsed.headline === 'string') return parsed;
    return null;
  } catch {
    return null;
  }
}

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
  source: string;
  opponentName: string | null;
  opponentRating: number | null;
  timeControl: string | null;
  opening: string | null;
  chessComUrl: string | null;
  accuracy: number | null;
  blunders: number | null;
  mistakes: number | null;
  inaccuracies: number | null;
  timeManagement: string | null;
  keyTakeaway: string | null;
  pgn: string | null;
  link: string | null;
  analyzed: boolean;
  criticalMoment: string | null;
  lossReason: string | null;
  reflection: string | null;
  suggestedReflection: string | null;
  openingAccuracy: number | null;
  middlegameAccuracy: number | null;
  endgameAccuracy: number | null;
  criticalMoments: string | null;
  clockData: string | null;
  blunderTypes: string | null;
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
  suggestedReflection: string | null;
  week: {
    weekNumber: number;
  };
}

export default function GamesPage() {
  const { analyzePosition, newGame, isReady: engineReady, evaluating: engineEvaluating } = useStockfish();
  const [rapidGames, setRapidGames] = useState<RapidGame[]>([]);
  const [analyzingGameId, setAnalyzingGameId] = useState<string | null>(null);
  const [otbGames, setOTBGames] = useState<OTBGame[]>([]);
  const [loading, setLoading] = useState(true);
  const [showRapidModal, setShowRapidModal] = useState(false);
  const [showOTBModal, setShowOTBModal] = useState(false);
  const [filterHigherRanked, setFilterHigherRanked] = useState(false);
  const [patternsData, setPatternsData] = useState<PlayerPatterns | null>(null);
  const [batchAnalyzing, setBatchAnalyzing] = useState(false);
  const [batchProgress, setBatchProgress] = useState({ current: 0, total: 0 });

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
      const [rapidRes, otbRes, patternsRes] = await Promise.all([
        fetch('/api/games/rapid'),
        fetch('/api/games/otb'),
        fetch('/api/patterns'),
      ]);

      const rapidData = await rapidRes.json();
      const otbData = await otbRes.json();
      const patternsJson = await patternsRes.json();

      setRapidGames(rapidData);
      setOTBGames(otbData);
      if (!patternsJson.error) setPatternsData(patternsJson);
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

  const [editingGame, setEditingGame] = useState<RapidGame | null>(null);

  const handleEditReflection = (game: RapidGame) => {
    setEditingGame(game);
    setRapidResult(game.result);
    setRapidCriticalMoment(game.criticalMoment || '');
    setRapidLossReason(game.lossReason || '');
    setRapidReflection(game.reflection || '');
    setShowRapidModal(true);
  };

  const handleUpdateRapidGame = async () => {
    if (!editingGame || !rapidReflection.trim()) return;

    try {
      const res = await fetch(`/api/games/rapid/${editingGame.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          criticalMoment: rapidCriticalMoment || null,
          lossReason: rapidLossReason || null,
          reflection: rapidReflection,
        }),
      });

      if (res.ok) {
        setShowRapidModal(false);
        setEditingGame(null);
        resetRapidForm();
        fetchGames();
      }
    } catch (error) {
      console.error('Error updating rapid game:', error);
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-[60vh]">
        <div className="animate-pulse text-muted-foreground">Loading games...</div>
      </div>
    );
  }
  const handleAcceptSuggestion = async (game: RapidGame) => {
    try {
      // If structured JSON, extract a readable summary for the reflection field
      let reflectionText = game.suggestedReflection || '';
      const structured = parseStructuredReflection(reflectionText);
      if (structured) {
        const parts: string[] = [structured.headline];
        if (structured.moments) parts.push(structured.moments.replace(/\n/g, ' '));
        if (structured.advice.length > 0) parts.push(`Focus: ${structured.advice[0]}`);
        reflectionText = parts.join('. ');
      }

      await fetch(`/api/games/rapid/${game.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          reflection: reflectionText,
          lossReason: game.result === 'loss' ? 'tactics' : 'good_play',
        }),
      });
      fetchGames();
      confetti({
        particleCount: 100,
        spread: 70,
        origin: { y: 0.6 }
      });
    } catch (e) {
      console.error(e);
    }
  };

  const runDeepAnalysis = async (game: RapidGame): Promise<void> => {
    if (!game.pgn || !engineReady) return;

    const chess = new Chess();
    chess.loadPgn(game.pgn);
    const history = chess.history();
    const headers = chess.header();

    // Build FEN list for every position
    const temp = new Chess();
    const fens = [temp.fen()];
    for (const move of history) {
      temp.move(move);
      fens.push(temp.fen());
    }

    // Determine user's color
    const whiteName = (headers.White || '').toLowerCase();
    const userIsWhite = game.opponentName?.toLowerCase() !== whiteName;
    const userColor = userIsWhite ? 'White' : 'Black';

    // Extract clock data from PGN
    const clockData = extractClockData(game.pgn, userIsWhite);

    // Phase-specific tracking
    let blunders = 0, mistakes = 0, inaccuracies = 0;
    let totalCPL = 0;
    const phaseCPL = { opening: { total: 0, count: 0 }, middlegame: { total: 0, count: 0 }, endgame: { total: 0, count: 0 } };
    const blunderTypeMap: Record<BlunderType, number> = {
      hung_piece: 0, missed_tactic: 0, bad_trade: 0, positional: 0, time_pressure: 0
    };
    const criticalMoments: CriticalMoment[] = [];
    let prevEval = 30; // Starting eval (slight white advantage in cp)

    // Evaluate every position
    for (let i = 0; i < fens.length; i++) {
      const result = await analyzePosition(fens[i], 15);
      // Stockfish UCI returns eval from the side-to-move's perspective.
      // Normalize to ALWAYS White's perspective so comparisons work correctly.
      // fens[even] = White to move, fens[odd] = Black to move.
      const rawEval = result.isMate ? (result.score > 0 ? 1000 : -1000) : result.score;
      const currentEval = (i % 2 === 0) ? rawEval : -rawEval;

      if (i > 0) {
        const moveIndex = Math.ceil(i / 2);
        const isUserMove = userIsWhite ? (i % 2 === 1) : (i % 2 === 0);
        const moveSAN = history[i - 1];
        const phase = getMovePhase(moveIndex);

        // Eval swing detection — only flag user moves that WORSEN their position
        if (isUserMove) {
          const loss = userIsWhite ? (prevEval - currentEval) : (currentEval - prevEval);
          if (loss > 150) {
            // Get time spent on this move (if clock data available)
            const moveTime = clockData?.moveTimes.find(
              mt => mt.moveNumber === moveIndex && mt.isUserMove === isUserMove
            );

            const classification = classifyBlunder(
              fens[i - 1], moveSAN, result.bestMove, loss, moveTime?.timeSpent ?? null
            );

            // Convert bestMove from UCI to SAN for readability
            let bestMoveSAN = result.bestMove;
            try {
              const tempChess = new Chess(fens[i - 1]);
              const uciFrom = result.bestMove.slice(0, 2);
              const uciTo = result.bestMove.slice(2, 4);
              const uciPromo = result.bestMove.length > 4 ? result.bestMove[4] : undefined;
              const sanMove = tempChess.move({ from: uciFrom, to: uciTo, promotion: uciPromo });
              if (sanMove) bestMoveSAN = sanMove.san;
            } catch { /* keep UCI if conversion fails */ }

            // Store eval from user's perspective (positive = user winning)
            const userEvalBefore = userIsWhite ? prevEval / 100 : -prevEval / 100;
            const userEvalAfter = userIsWhite ? currentEval / 100 : -currentEval / 100;

            criticalMoments.push({
              moveNumber: moveIndex,
              movePlayed: moveSAN,
              bestMove: bestMoveSAN,
              evalBefore: userEvalBefore,
              evalAfter: userEvalAfter,
              evalSwing: loss / 100,
              isUserMove,
              phase,
              classification,
            });
          }
        }

        if (isUserMove) {
          const userLoss = userIsWhite ? (prevEval - currentEval) : (currentEval - prevEval);
          const cappedLoss = Math.max(0, userLoss);

          if (cappedLoss > 300) {
            blunders++;
            const moveTime = clockData?.moveTimes.find(
              mt => mt.moveNumber === moveIndex && mt.isUserMove
            );
            const bType = classifyBlunder(
              fens[i - 1], moveSAN, result.bestMove, cappedLoss, moveTime?.timeSpent ?? null
            );
            blunderTypeMap[bType]++;
          } else if (cappedLoss > 150) {
            mistakes++;
          } else if (cappedLoss > 70) {
            inaccuracies++;
          }

          totalCPL += cappedLoss;
          phaseCPL[phase].total += cappedLoss;
          phaseCPL[phase].count++;
        }
      }
      prevEval = currentEval;
    }

    // Calculate accuracies
    const userMoveCount = userIsWhite ? Math.ceil(history.length / 2) : Math.floor(history.length / 2);
    const avgLoss = totalCPL / (userMoveCount || 1);
    const accuracy = Math.max(10, Math.min(100, Math.round(100 * Math.exp(-0.004 * avgLoss))));

    const calcPhaseAcc = (phase: { total: number; count: number }) => {
      if (phase.count === 0) return 0;
      const phaseAvgLoss = phase.total / phase.count;
      return Math.max(10, Math.min(100, Math.round(100 * Math.exp(-0.004 * phaseAvgLoss))));
    };

    const phaseAccuracy: PhaseAccuracy = {
      opening: calcPhaseAcc(phaseCPL.opening),
      middlegame: calcPhaseAcc(phaseCPL.middlegame),
      endgame: calcPhaseAcc(phaseCPL.endgame),
    };

    // Sort critical moments by severity, keep top 5
    const sortedMoments = criticalMoments
      .sort((a, b) => b.evalSwing - a.evalSwing)
      .slice(0, 5);

    // Build the primary critical moment string (backwards compatible)
    const primaryCritical = sortedMoments[0];
    const criticalMomentStr = primaryCritical
      ? `Move ${primaryCritical.moveNumber}: You played ${primaryCritical.movePlayed} (your eval: ${primaryCritical.evalBefore > 0 ? '+' : ''}${primaryCritical.evalBefore.toFixed(1)} → ${primaryCritical.evalAfter > 0 ? '+' : ''}${primaryCritical.evalAfter.toFixed(1)}). Better was ${primaryCritical.bestMove}.`
      : 'No critical evaluation swings detected.';

    // Time management description
    const timeManagement = clockData
      ? describeTimeManagement(clockData, history.length)
      : (history.length > 50 ? 'Long endurance game' : history.length < 20 ? 'Quick tactical exchange' : 'Standard length game');

    // Update blunder time spent in clock data
    if (clockData) {
      let blunderTimeTotal = 0;
      for (const m of sortedMoments) {
        if (m.isUserMove) {
          const mt = clockData.moveTimes.find(t => t.moveNumber === m.moveNumber && t.isUserMove);
          if (mt) blunderTimeTotal += mt.timeSpent;
        }
      }
      clockData.timeSpentOnBlunders = Math.round(blunderTimeTotal);
    }

    // Generate personalized reflection using pattern context
    const analysisResult: GameAnalysisResult = {
      result: game.result as 'win' | 'loss' | 'draw',
      accuracy,
      phaseAccuracy,
      blunders,
      mistakes,
      inaccuracies,
      criticalMoments: sortedMoments,
      clockData,
      opening: game.opening || 'Unknown',
      opponentRating: game.opponentRating,
      userColor,
      moveCount: history.length,
      blunderTypes: blunderTypeMap,
      termination: headers.Termination || '',
    };

    // Get cross-game patterns for this opening
    const patternCtx = patternsData && game.opening
      ? getPatternContextForOpening(patternsData, game.opening, game.result)
      : null;

    const reflection = generateReflection(analysisResult, patternCtx);

    // Store structured reflection as JSON for rich UI rendering
    // Falls back to plain text display for older data
    const structuredReflection = JSON.stringify({
      headline: reflection.headline,
      moments: reflection.criticalMomentNarrative,
      patternAlert: reflection.patternAlert,
      strengths: reflection.strengths,
      weaknesses: reflection.weaknesses,
      advice: reflection.advice,
      timeNote: reflection.timeNote,
    });

    // Persist everything
    await fetch(`/api/games/rapid/${game.id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        analyzed: true,
        accuracy,
        blunders,
        mistakes,
        inaccuracies,
        criticalMoment: criticalMomentStr,
        suggestedReflection: structuredReflection,
        reflection: structuredReflection,
        timeManagement,
        openingAccuracy: phaseAccuracy.opening,
        middlegameAccuracy: phaseAccuracy.middlegame,
        endgameAccuracy: phaseAccuracy.endgame,
        criticalMoments: JSON.stringify(sortedMoments),
        clockData: clockData ? JSON.stringify(clockData) : null,
        blunderTypes: JSON.stringify(blunderTypeMap),
      }),
    });

    // Auto-create takeaways from analysis advice
    if (reflection.advice && reflection.advice.length > 0) {
      const dominantBlunderType = Object.entries(blunderTypeMap)
        .sort(([, a], [, b]) => b - a)
        .find(([, count]) => count > 0)?.[0] || null;

      for (const advice of reflection.advice.slice(0, 2)) {
        try {
          // Check for exact content duplicates across ALL games (not just this one)
          const existing = await fetch(`/api/takeaways?search=${encodeURIComponent(advice)}`);
          const existingData = await existing.json();
          const isDuplicate = Array.isArray(existingData) && existingData.some(
            (t: { content: string }) => t.content === advice
          );

          if (!isDuplicate) {
            await fetch('/api/takeaways', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({
                content: advice,
                source: 'analysis',
                opening: game.opening || null,
                mistakeType: dominantBlunderType,
                gameId: game.id,
                gameType: 'rapid',
                date: new Date().toISOString(),
                nextReviewDate: new Date().toISOString(),
              }),
            });
          }
        } catch (e) {
          console.error('Failed to create takeaway:', e);
        }
      }
    }
  };

  const handleDeepAnalysis = async (game: RapidGame) => {
    if (!game.pgn || !engineReady) return;
    setAnalyzingGameId(game.id);
    try {
      await newGame();
      await runDeepAnalysis(game);
      fetchGames();
    } catch (e) {
      console.error(e);
    } finally {
      setAnalyzingGameId(null);
    }
  };

  const handleBatchAnalysis = async () => {
    const unanalyzed = rapidGames.filter(g => !g.analyzed && g.pgn && g.source === 'chess.com');
    if (unanalyzed.length === 0 || !engineReady) return;

    setBatchAnalyzing(true);
    setBatchProgress({ current: 0, total: unanalyzed.length });

    for (let i = 0; i < unanalyzed.length; i++) {
      setBatchProgress({ current: i + 1, total: unanalyzed.length });
      setAnalyzingGameId(unanalyzed[i].id);
      try {
        // Reset Stockfish state between games to prevent hangs
        await newGame();
        await runDeepAnalysis(unanalyzed[i]);
      } catch (e) {
        console.error(`Failed to analyze game ${unanalyzed[i].id}:`, e);
      }
    }

    setAnalyzingGameId(null);
    setBatchAnalyzing(false);
    setBatchProgress({ current: 0, total: 0 });
    fetchGames();
  };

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

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <Card className="bg-blue-500/5 border-blue-500/20">
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium flex items-center gap-2 text-blue-400">
              <Sparkles className="w-4 h-4" />
              Your Weaknesses
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-1">
                <p className="text-[10px] uppercase text-muted-foreground font-bold">Avg Accuracy</p>
                <div className="flex items-center gap-2">
                  <div className="h-2 flex-1 bg-secondary rounded-full overflow-hidden">
                    <div className="h-full bg-emerald-500" style={{ width: `${patternsData?.overallAvgAccuracy ?? 0}%` }} />
                  </div>
                  <span className="text-sm font-bold">{patternsData?.overallAvgAccuracy ?? '—'}%</span>
                </div>
              </div>
              <div className="space-y-1">
                <p className="text-[10px] uppercase text-muted-foreground font-bold">Accuracy Trend</p>
                <div className="flex items-center gap-2">
                  <span className={cn(
                    "text-sm font-bold",
                    patternsData?.accuracyTrend === 'improving' && 'text-emerald-400',
                    patternsData?.accuracyTrend === 'declining' && 'text-rose-400',
                    patternsData?.accuracyTrend === 'stable' && 'text-amber-400',
                  )}>
                    {patternsData?.accuracyTrend === 'improving' ? 'Improving' :
                     patternsData?.accuracyTrend === 'declining' ? 'Declining' :
                     patternsData?.accuracyTrend === 'stable' ? 'Stable' : '—'}
                  </span>
                </div>
              </div>
            </div>

            <div className="space-y-2">
              {patternsData?.top3Weaknesses.map((w: { weakness: string; evidence: string; advice: string }, i: number) => (
                <div key={i} className={cn(
                  "text-xs p-2 rounded border flex items-start gap-2",
                  i === 0 ? "bg-rose-500/10 border-rose-500/10" :
                  i === 1 ? "bg-amber-500/10 border-amber-500/10" :
                  "bg-blue-500/10 border-blue-500/10"
                )}>
                  <AlertTriangle className={cn(
                    "w-3 h-3 mt-0.5 shrink-0",
                    i === 0 ? "text-rose-400" : i === 1 ? "text-amber-400" : "text-blue-400"
                  )} />
                  <div>
                    <p className="font-medium">{w.weakness}</p>
                    <p className="text-muted-foreground mt-0.5">{w.evidence}</p>
                    <p className="mt-1 italic">{w.advice}</p>
                  </div>
                </div>
              ))}
              {(!patternsData || patternsData.top3Weaknesses.length === 0) && (
                <p className="text-xs text-muted-foreground italic">Run deep analysis on your games to see personalized weakness insights.</p>
              )}
            </div>
          </CardContent>
        </Card>

        <Card className="bg-emerald-500/5 border-emerald-500/20">
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium flex items-center gap-2 text-emerald-400">
              <Swords className="w-4 h-4" />
              Opening Performance
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            {(patternsData?.openingStats ?? []).slice(0, 5).map((op: { name: string; winRate: number; wins: number; losses: number; games: number }) => {
              const winColor = op.winRate >= 60 ? 'bg-emerald-500' : op.winRate >= 40 ? 'bg-amber-500' : 'bg-rose-500';
              return (
                <div key={op.name} className="flex items-center justify-between text-xs">
                  <span className="font-medium truncate mr-2">{op.name}</span>
                  <div className="flex items-center gap-2 w-28 shrink-0">
                    <div className="h-1.5 flex-1 bg-secondary rounded-full overflow-hidden flex">
                      <div className={`${winColor} h-full`} style={{ width: `${op.winRate}%` }} />
                    </div>
                    <span className="w-10 text-right opacity-70">{op.wins}-{op.losses}</span>
                  </div>
                </div>
              );
            })}
            {(!patternsData || patternsData.openingStats.length === 0) && (
              <p className="text-xs text-muted-foreground italic">No games analyzed yet.</p>
            )}
            {patternsData && patternsData.totalGames > 0 && (
              <p className="text-[10px] text-muted-foreground italic mt-2">
                Based on {patternsData.totalGames} games ({patternsData.totalAnalyzedGames} analyzed).
              </p>
            )}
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
          {/* Unanalyzed games banner */}
          {(() => {
            const unanalyzedCount = rapidGames.filter(g => !g.analyzed && g.pgn && g.source === 'chess.com').length;
            if (unanalyzedCount === 0 || !engineReady) return null;
            return (
              <div className={cn(
                "rounded-lg p-4 border flex items-center justify-between",
                batchAnalyzing
                  ? "bg-blue-500/10 border-blue-500/30"
                  : "bg-amber-500/10 border-amber-500/30"
              )}>
                <div>
                  <p className="text-sm font-medium">
                    {batchAnalyzing
                      ? `Analyzing game ${batchProgress.current} of ${batchProgress.total}...`
                      : `${unanalyzedCount} game${unanalyzedCount > 1 ? 's' : ''} waiting for analysis`
                    }
                  </p>
                  <p className="text-xs text-muted-foreground mt-0.5">
                    {batchAnalyzing
                      ? 'Stockfish is evaluating every position. This takes ~30s per game.'
                      : 'Run Stockfish analysis to get personalized reflections with specific move feedback.'
                    }
                  </p>
                </div>
                {!batchAnalyzing && (
                  <Button
                    size="sm"
                    className="bg-amber-600 hover:bg-amber-700 text-white shrink-0"
                    disabled={analyzingGameId !== null}
                    onClick={handleBatchAnalysis}
                  >
                    <Zap className="w-4 h-4 mr-2" />
                    Analyze All
                  </Button>
                )}
                {batchAnalyzing && (
                  <LoaderCircle className="w-5 h-5 animate-spin text-blue-400 shrink-0" />
                )}
              </div>
            );
          })()}

          <div className="flex justify-between items-center gap-2">
            <p className="text-sm text-muted-foreground">
              Play on Wed/Fri/Sun. One game per day.
            </p>
            <div className="flex gap-2">
              {rapidGames.some(g => !g.analyzed && g.pgn && g.source === 'chess.com') && engineReady && (
                <Button
                  variant="outline"
                  size="sm"
                  className="text-blue-400 border-blue-500/30 hover:bg-blue-500/10"
                  disabled={batchAnalyzing || analyzingGameId !== null}
                  onClick={handleBatchAnalysis}
                >
                  {batchAnalyzing ? (
                    <>
                      <LoaderCircle className="w-4 h-4 mr-2 animate-spin" />
                      Analyzing {batchProgress.current}/{batchProgress.total}
                    </>
                  ) : (
                    <>
                      <Zap className="w-4 h-4 mr-2" />
                      Analyze All ({rapidGames.filter(g => !g.analyzed && g.pgn && g.source === 'chess.com').length})
                    </>
                  )}
                </Button>
              )}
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
                    onClick={editingGame ? handleUpdateRapidGame : handleAddRapidGame}
                    className="w-full"
                    disabled={!rapidResult || !rapidReflection.trim()}
                  >
                    {editingGame ? 'Update Reflection' : 'Save Game'}
                  </Button>
                </div>
              </DialogContent>
            </Dialog>
            </div>
          </div>

          <div className="grid gap-4">
            {rapidGames.length > 0 ? (
              <div className="space-y-3">
                {rapidGames.map((game) => (
                  <Card key={game.id} className={cn(
                    "card-hover border-l-4",
                    game.result === 'win' ? "border-l-emerald-500" :
                      game.result === 'loss' ? "border-l-rose-500" : "border-l-slate-500"
                  )}>
                    <CardContent className="p-4">
                      <div className="flex items-start gap-4">
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center gap-2 mb-1">
                            <Badge
                              className={cn(
                                'text-[10px] uppercase font-bold tracking-tight px-1.5 py-0',
                                game.result === 'win' && 'bg-emerald-500/10 text-emerald-500 border-emerald-500/20',
                                game.result === 'loss' && 'bg-rose-500/10 text-rose-500 border-rose-500/20',
                                game.result === 'draw' && 'bg-slate-500/10 text-slate-500 border-slate-500/20'
                              )}
                              variant="outline"
                            >
                              {game.result}
                            </Badge>
                            {game.source === 'chess.com' && (
                              <Badge variant="secondary" className="text-[10px] gap-1 px-1.5 py-0 bg-blue-500/10 text-blue-400 border-blue-500/20">
                                <Globe className="w-3 h-3" />
                                CHESS.COM
                              </Badge>
                            )}
                            <span className="text-xs text-muted-foreground ml-auto">
                              Week {game.week.weekNumber} • {format(parseISO(game.date), 'MMM d')}
                            </span>
                          </div>

                          <div className="flex items-center gap-2 mb-2">
                            <p className="font-semibold text-lg">
                              {game.source === 'chess.com' ? `vs ${game.opponentName}` : 'Manual Game'}
                            </p>
                            {game.opponentRating && (
                              <span className="text-sm text-muted-foreground bg-secondary/50 px-1.5 rounded">
                                {game.opponentRating}
                              </span>
                            )}
                          </div>

                          {game.opening && (
                            <p className="text-xs text-muted-foreground mb-2 flex items-center gap-1">
                              <span className="font-medium text-foreground/70">Opening:</span> {getOpeningName(game.opening)}
                            </p>
                          )}

                          {/* Analysis Metrics */}
                          {(game.accuracy !== null || (game.blunders ?? 0) > 0 || (game.mistakes ?? 0) > 0) && (
                            <div className="space-y-2 mb-3">
                              <div className="flex gap-3 flex-wrap">
                                {game.accuracy !== null && (
                                  <div className="flex items-center gap-1 text-xs">
                                    <Target className="w-3 h-3 text-emerald-400" />
                                    <span className="font-bold text-emerald-400">{game.accuracy}%</span>
                                  </div>
                                )}
                                {(game.blunders ?? 0) > 0 && (
                                  <div className="flex items-center gap-1 text-xs px-1.5 py-0.5 rounded bg-rose-500/10 text-rose-400 border border-rose-500/20">
                                    <AlertTriangle className="w-3 h-3" />
                                    <span>{game.blunders} blunders</span>
                                  </div>
                                )}
                                {(game.mistakes ?? 0) > 0 && (
                                  <div className="flex items-center gap-1 text-xs px-1.5 py-0.5 rounded bg-amber-500/10 text-amber-400 border border-amber-500/20">
                                    <Zap className="w-3 h-3" />
                                    <span>{game.mistakes} mistakes</span>
                                  </div>
                                )}
                              </div>
                              {/* Phase accuracy breakdown */}
                              {game.openingAccuracy != null && (
                                <div className="flex gap-2 text-[10px]">
                                  <span className="text-muted-foreground">Opening <span className="font-bold text-foreground/80">{game.openingAccuracy}%</span></span>
                                  <span className="text-muted-foreground">Mid <span className="font-bold text-foreground/80">{game.middlegameAccuracy}%</span></span>
                                  {(game.endgameAccuracy ?? 0) > 0 && (
                                    <span className="text-muted-foreground">End <span className="font-bold text-foreground/80">{game.endgameAccuracy}%</span></span>
                                  )}
                                </div>
                              )}
                            </div>
                          )}

                          {game.timeManagement && (
                            <div className="flex items-center gap-2 text-[10px] text-muted-foreground mb-3 italic">
                              <Clock className="w-3 h-3" />
                              <span>{game.timeManagement}</span>
                            </div>
                          )}

                          {(game.reflection || game.suggestedReflection) ? (
                            (() => {
                              const text = game.reflection || game.suggestedReflection || '';
                              const structured = parseStructuredReflection(text);
                              if (structured) {
                                return (
                                  <div className="rounded-md p-3 border bg-secondary/20 border-border/30">
                                    {/* Headline */}
                                    <p className="text-sm font-semibold text-foreground mb-3">
                                      {structured.headline}
                                    </p>

                                    {/* Key Moments */}
                                    {structured.moments && (
                                      <div className="mb-3 space-y-1.5">
                                        <p className="text-[10px] font-bold uppercase tracking-wider text-rose-400">Key Mistakes</p>
                                        {structured.moments.split('\n').map((line: string, idx: number) => (
                                          <p key={idx} className="text-xs text-foreground/70 pl-2 border-l-2 border-rose-500/30">
                                            {line}
                                          </p>
                                        ))}
                                      </div>
                                    )}

                                    {/* Pattern Alert */}
                                    {structured.patternAlert && (
                                      <div className="mb-3 p-2 rounded bg-amber-500/10 border border-amber-500/20">
                                        <p className="text-xs text-amber-300">
                                          {structured.patternAlert}
                                        </p>
                                      </div>
                                    )}

                                    {/* Strengths & Weaknesses side by side */}
                                    {(structured.strengths.length > 0 || structured.weaknesses.length > 0) && (
                                      <div className="grid grid-cols-2 gap-2 mb-3">
                                        {structured.strengths.length > 0 && (
                                          <div>
                                            <p className="text-[10px] font-bold uppercase tracking-wider text-emerald-400 mb-1">Strengths</p>
                                            {structured.strengths.map((s: string, idx: number) => (
                                              <p key={idx} className="text-[11px] text-foreground/60">+ {s}</p>
                                            ))}
                                          </div>
                                        )}
                                        {structured.weaknesses.length > 0 && (
                                          <div>
                                            <p className="text-[10px] font-bold uppercase tracking-wider text-rose-400 mb-1">To Improve</p>
                                            {structured.weaknesses.map((w: string, idx: number) => (
                                              <p key={idx} className="text-[11px] text-foreground/60">- {w}</p>
                                            ))}
                                          </div>
                                        )}
                                      </div>
                                    )}

                                    {/* Advice */}
                                    {structured.advice.length > 0 && (
                                      <div>
                                        <p className="text-[10px] font-bold uppercase tracking-wider text-blue-400 mb-1">Focus Next Game</p>
                                        {structured.advice.map((a: string, idx: number) => (
                                          <p key={idx} className="text-xs text-blue-200/70">{a}</p>
                                        ))}
                                      </div>
                                    )}

                                    {game.lossReason && (
                                      <Badge variant="outline" className="mt-2 text-[10px] opacity-70">
                                        {GAME_OUTCOME_REASONS.find(r => r.value === game.lossReason)?.label.split(' (')[0]}
                                      </Badge>
                                    )}
                                  </div>
                                );
                              }
                              // Fallback: plain text (old reflections or manually written)
                              return (
                                <div className="bg-secondary/20 rounded-md p-3 border border-border/30">
                                  <p className="text-sm italic text-foreground/80">
                                    "{text}"
                                  </p>
                                  {game.lossReason && (
                                    <Badge variant="outline" className="mt-2 text-[10px] opacity-70">
                                      {GAME_OUTCOME_REASONS.find(r => r.value === game.lossReason)?.label.split(' (')[0]}
                                    </Badge>
                                  )}
                                </div>
                              );
                            })()
                          ) : game.source === 'chess.com' ? (
                            <div className="bg-secondary/10 rounded-md p-3 border border-border/30">
                              <Button
                                variant="ghost"
                                size="sm"
                                className="w-full text-xs text-muted-foreground hover:text-foreground h-8"
                                onClick={() => handleEditReflection(game)}
                              >
                                Add Reflection
                              </Button>
                            </div>
                          ) : (
                            <Button
                              variant="ghost"
                              size="sm"
                              className="w-full mt-2 bg-rose-500/5 text-rose-400 border border-rose-500/20 hover:bg-rose-500/10 hover:text-rose-300 gap-2 h-12 flex-col items-center justify-center animate-pulse"
                              onClick={() => handleEditReflection(game)}
                            >
                              <AlertTriangle className="w-4 h-4" />
                              <span>Reflection required to complete task</span>
                            </Button>
                          )}
                        </div>

                        <div className="flex flex-col gap-2">
                          {(game.link || game.chessComUrl) && (
                            <a
                              href={game.chessComUrl || game.link || ''}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="p-2 rounded-full hover:bg-secondary text-muted-foreground transition-colors"
                            >
                              <ExternalLink className="w-4 h-4" />
                            </a>
                          )}
                          {game.source === 'chess.com' && !game.analyzed && (
                            <Button
                              variant="ghost"
                              size="icon"
                              className="w-8 h-8 text-blue-400 hover:bg-blue-500/10"
                              disabled={!engineReady || analyzingGameId !== null}
                              onClick={() => handleDeepAnalysis(game)}
                              title="Deep Stockfish Analysis"
                            >
                              {analyzingGameId === game.id ? (
                                <LoaderCircle className="w-4 h-4 animate-spin" />
                              ) : (
                                <Zap className="w-4 h-4" />
                              )}
                            </Button>
                          )}
                          {game.reflection && (
                            <Button
                              variant="ghost"
                              size="icon"
                              className="w-8 h-8 opacity-40 hover:opacity-100"
                              onClick={() => handleEditReflection(game)}
                            >
                              <Plus className="w-4 h-4 rotate-45" />
                            </Button>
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
          </div>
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
