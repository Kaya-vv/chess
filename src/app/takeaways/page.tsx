'use client';

import { useEffect, useState } from 'react';
import { format, parseISO } from 'date-fns';
import {
  BookOpen,
  Search,
  Plus,
  Clock,
  CheckCircle2,
} from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { Textarea } from '@/components/ui/textarea';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { cn } from '@/lib/utils';

interface Takeaway {
  id: string;
  content: string;
  source: string;
  tags: string | null;
  opening: string | null;
  mistakeType: string | null;
  gameId: string | null;
  gameType: string | null;
  date: string;
  nextReviewDate: string | null;
  interval: number;
  easeFactor: number;
  reviewCount: number;
}

const SOURCE_FILTERS = [
  { value: 'all', label: 'All' },
  { value: 'rapid', label: 'Rapid' },
  { value: 'otb', label: 'OTB' },
  { value: 'puzzle', label: 'Puzzle' },
  { value: 'analysis', label: 'Analysis' },
];

export default function TakeawaysPage() {
  const [takeaways, setTakeaways] = useState<Takeaway[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [sourceFilter, setSourceFilter] = useState('all');
  const [openingFilter, setOpeningFilter] = useState('all');
  const [showAddModal, setShowAddModal] = useState(false);
  const [reviewingId, setReviewingId] = useState<string | null>(null);

  // Add form state
  const [newContent, setNewContent] = useState('');
  const [newSource, setNewSource] = useState('analysis');
  const [newOpening, setNewOpening] = useState('');
  const [newMistakeType, setNewMistakeType] = useState('');

  const fetchTakeaways = async () => {
    try {
      const params = new URLSearchParams();
      if (searchQuery) params.set('search', searchQuery);
      if (sourceFilter !== 'all') params.set('source', sourceFilter);
      if (openingFilter !== 'all') params.set('opening', openingFilter);

      const res = await fetch(`/api/takeaways?${params.toString()}`);
      const data = await res.json();
      if (Array.isArray(data)) setTakeaways(data);
    } catch (error) {
      console.error('Error fetching takeaways:', error);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchTakeaways();
  }, [sourceFilter, openingFilter]);

  // Debounced search
  useEffect(() => {
    const timer = setTimeout(() => {
      fetchTakeaways();
    }, 300);
    return () => clearTimeout(timer);
  }, [searchQuery]);

  const handleAddTakeaway = async () => {
    if (!newContent.trim()) return;

    try {
      const res = await fetch('/api/takeaways', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          content: newContent,
          source: newSource,
          opening: newOpening || null,
          mistakeType: newMistakeType || null,
          date: new Date().toISOString(),
          nextReviewDate: new Date().toISOString(),
        }),
      });

      if (res.ok) {
        setShowAddModal(false);
        setNewContent('');
        setNewSource('analysis');
        setNewOpening('');
        setNewMistakeType('');
        fetchTakeaways();
      }
    } catch (error) {
      console.error('Error adding takeaway:', error);
    }
  };

  const handleReview = async (id: string, quality: 'easy' | 'hard' | 'forgot') => {
    setReviewingId(id);
    try {
      await fetch(`/api/takeaways/${id}/review`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ quality }),
      });
      fetchTakeaways();
    } catch (error) {
      console.error('Error reviewing takeaway:', error);
    } finally {
      setReviewingId(null);
    }
  };

  // Get unique openings for filter
  const uniqueOpenings = [...new Set(takeaways.map(t => t.opening).filter(Boolean))] as string[];

  // Stats
  const totalCount = takeaways.length;
  const dueNow = takeaways.filter(t => {
    if (!t.nextReviewDate) return true;
    return new Date(t.nextReviewDate) <= new Date();
  }).length;
  const reviewed = takeaways.filter(t => t.reviewCount > 0).length;

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-[60vh]">
        <div className="animate-pulse text-muted-foreground">Loading takeaways...</div>
      </div>
    );
  }

  return (
    <div className="space-y-6 animate-slide-up">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Takeaways</h1>
          <p className="text-muted-foreground">
            Lessons from your games, reinforced through spaced repetition
          </p>
        </div>
        <Dialog open={showAddModal} onOpenChange={setShowAddModal}>
          <DialogTrigger asChild>
            <Button>
              <Plus className="w-4 h-4 mr-2" />
              Add Takeaway
            </Button>
          </DialogTrigger>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>Add Takeaway</DialogTitle>
            </DialogHeader>
            <div className="space-y-4 pt-4">
              <div className="space-y-2">
                <label className="text-sm font-medium">Lesson *</label>
                <Textarea
                  placeholder="What did you learn? Be specific and actionable..."
                  value={newContent}
                  onChange={(e) => setNewContent(e.target.value)}
                  className="min-h-[80px]"
                />
              </div>
              <div className="space-y-2">
                <label className="text-sm font-medium">Source</label>
                <Select value={newSource} onValueChange={setNewSource}>
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="rapid">Rapid Game</SelectItem>
                    <SelectItem value="otb">OTB Game</SelectItem>
                    <SelectItem value="puzzle">Puzzle</SelectItem>
                    <SelectItem value="analysis">Analysis</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-2">
                  <label className="text-sm font-medium">Opening (optional)</label>
                  <Input
                    placeholder="e.g., Caro-Kann"
                    value={newOpening}
                    onChange={(e) => setNewOpening(e.target.value)}
                  />
                </div>
                <div className="space-y-2">
                  <label className="text-sm font-medium">Mistake type (optional)</label>
                  <Input
                    placeholder="e.g., hung piece"
                    value={newMistakeType}
                    onChange={(e) => setNewMistakeType(e.target.value)}
                  />
                </div>
              </div>
              <Button
                onClick={handleAddTakeaway}
                className="w-full"
                disabled={!newContent.trim()}
              >
                Save Takeaway
              </Button>
            </div>
          </DialogContent>
        </Dialog>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-3 gap-4">
        <Card className="card-hover">
          <CardContent className="p-4 flex items-center gap-3">
            <div className="p-2 rounded-lg bg-purple-500/10">
              <BookOpen className="w-5 h-5 text-purple-400" />
            </div>
            <div>
              <p className="text-2xl font-bold">{totalCount}</p>
              <p className="text-xs text-muted-foreground">Total</p>
            </div>
          </CardContent>
        </Card>
        <Card className="card-hover">
          <CardContent className="p-4 flex items-center gap-3">
            <div className="p-2 rounded-lg bg-amber-500/10">
              <Clock className="w-5 h-5 text-amber-400" />
            </div>
            <div>
              <p className="text-2xl font-bold">{dueNow}</p>
              <p className="text-xs text-muted-foreground">Due Now</p>
            </div>
          </CardContent>
        </Card>
        <Card className="card-hover">
          <CardContent className="p-4 flex items-center gap-3">
            <div className="p-2 rounded-lg bg-emerald-500/10">
              <CheckCircle2 className="w-5 h-5 text-emerald-400" />
            </div>
            <div>
              <p className="text-2xl font-bold">{reviewed}</p>
              <p className="text-xs text-muted-foreground">Reviewed</p>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Search and Filters */}
      <div className="flex flex-col sm:flex-row gap-3">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
          <Input
            placeholder="Search takeaways..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="pl-10"
          />
        </div>
        <div className="flex gap-2">
          {SOURCE_FILTERS.map((filter) => (
            <Button
              key={filter.value}
              variant={sourceFilter === filter.value ? 'default' : 'outline'}
              size="sm"
              onClick={() => setSourceFilter(filter.value)}
              className="text-xs"
            >
              {filter.label}
            </Button>
          ))}
        </div>
      </div>

      {/* Opening filter */}
      {uniqueOpenings.length > 0 && (
        <div className="flex gap-2 flex-wrap">
          <Button
            variant={openingFilter === 'all' ? 'secondary' : 'ghost'}
            size="sm"
            onClick={() => setOpeningFilter('all')}
            className="text-xs h-7"
          >
            All openings
          </Button>
          {uniqueOpenings.map((opening) => (
            <Button
              key={opening}
              variant={openingFilter === opening ? 'secondary' : 'ghost'}
              size="sm"
              onClick={() => setOpeningFilter(opening)}
              className="text-xs h-7"
            >
              {opening}
            </Button>
          ))}
        </div>
      )}

      {/* Takeaway List */}
      {takeaways.length > 0 ? (
        <div className="space-y-3">
          {takeaways.map((takeaway) => {
            const isDue = !takeaway.nextReviewDate || new Date(takeaway.nextReviewDate) <= new Date();

            return (
              <Card key={takeaway.id} className={cn(
                "card-hover border-l-4",
                isDue ? "border-l-purple-500" : "border-l-border"
              )}>
                <CardContent className="p-4">
                  <div className="flex items-start justify-between gap-4">
                    <div className="flex-1 min-w-0 space-y-2">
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
                        <span className="text-[10px] text-muted-foreground ml-auto">
                          {format(parseISO(takeaway.date), 'MMM d')}
                        </span>
                      </div>
                      <div className="flex items-center gap-3 text-[10px] text-muted-foreground">
                        <span>Reviewed {takeaway.reviewCount}x</span>
                        {takeaway.nextReviewDate && (
                          <span>
                            Next: {isDue ? (
                              <span className="text-purple-400 font-medium">Now</span>
                            ) : (
                              format(parseISO(takeaway.nextReviewDate), 'MMM d')
                            )}
                          </span>
                        )}
                        <span>Interval: {takeaway.interval}d</span>
                      </div>
                    </div>
                    {isDue && (
                      <div className="flex flex-col gap-1 shrink-0">
                        <Button
                          size="sm"
                          variant="outline"
                          className="text-emerald-400 border-emerald-500/30 hover:bg-emerald-500/10 h-7 text-[10px] px-2"
                          disabled={reviewingId === takeaway.id}
                          onClick={() => handleReview(takeaway.id, 'easy')}
                        >
                          Got it
                        </Button>
                        <Button
                          size="sm"
                          variant="outline"
                          className="text-amber-400 border-amber-500/30 hover:bg-amber-500/10 h-7 text-[10px] px-2"
                          disabled={reviewingId === takeaway.id}
                          onClick={() => handleReview(takeaway.id, 'hard')}
                        >
                          Hard
                        </Button>
                        <Button
                          size="sm"
                          variant="outline"
                          className="text-rose-400 border-rose-500/30 hover:bg-rose-500/10 h-7 text-[10px] px-2"
                          disabled={reviewingId === takeaway.id}
                          onClick={() => handleReview(takeaway.id, 'forgot')}
                        >
                          Forgot
                        </Button>
                      </div>
                    )}
                  </div>
                </CardContent>
              </Card>
            );
          })}
        </div>
      ) : (
        <Card>
          <CardContent className="p-8 text-center">
            <BookOpen className="w-12 h-12 mx-auto text-muted-foreground mb-4" />
            <p className="text-muted-foreground">
              {searchQuery || sourceFilter !== 'all'
                ? 'No takeaways match your filters.'
                : 'No takeaways yet.'}
            </p>
            <p className="text-sm text-muted-foreground mt-1">
              Run deep analysis on your games to auto-generate takeaways, or add them manually.
            </p>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
