'use client';

import { useEffect, useState } from 'react';
import {
  CheckCircle2,
  Circle,
  ClipboardCheck,
  Calendar,
  TrendingUp,
} from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import { Textarea } from '@/components/ui/textarea';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { cn } from '@/lib/utils';
import confetti from 'canvas-confetti';

interface Review {
  id: string;
  reviewType: string;
  puzzleRatingStart: number | null;
  puzzleRatingCurrent: number | null;
  clubRankingStart: number | null;
  clubRankingCurrent: number | null;
  otbRecord: string | null;
  otbWinRate: number | null;
  winsVsHigherRanked: number | null;
  rapidRatingStart: number | null;
  rapidRatingCurrent: number | null;
  feelingStatus: string | null;
  feelingOther: string | null;
  whatsWorking: string | null;
  whatsNotWorking: string | null;
  adjustments: string | null;
  nextSteps: string | null;
  completed: boolean;
}

const REVIEW_CONFIGS = {
  week4: {
    title: '4-Week Review',
    subtitle: 'March 2, 2026',
    description: 'First checkpoint - assess your progress and adjust if needed.',
  },
  week8: {
    title: '8-Week Review',
    subtitle: 'March 30, 2026',
    description: 'Second checkpoint - you\'re 2/3 through the program.',
  },
  final: {
    title: 'Final Review',
    subtitle: 'April 27, 2026',
    description: 'The culmination of your 12-week journey.',
  },
};

const FEELING_OPTIONS = [
  { value: 'fire_back', label: 'Fire is back - I\'m loving chess again' },
  { value: 'grinding', label: 'Making progress but still grinding' },
  { value: 'not_feeling', label: 'Not feeling it - might need to adjust approach' },
  { value: 'other', label: 'Other' },
];

export default function ReviewsPage() {
  const [reviews, setReviews] = useState<Record<string, Review>>({});
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState('week4');
  const [saving, setSaving] = useState(false);

  // Form states for each review type
  const [formData, setFormData] = useState<Record<string, Partial<Review>>>({
    week4: {},
    week8: {},
    final: {},
  });

  const fetchReviews = async () => {
    try {
      const types = ['week4', 'week8', 'final'];
      const results = await Promise.all(
        types.map((type) => fetch(`/api/reviews/${type}`).then((r) => r.json()))
      );

      const reviewMap: Record<string, Review> = {};
      types.forEach((type, i) => {
        reviewMap[type] = results[i];
      });
      setReviews(reviewMap);

      // Initialize form data
      const initialFormData: Record<string, Partial<Review>> = {};
      types.forEach((type) => {
        initialFormData[type] = reviewMap[type] || {};
      });
      setFormData(initialFormData);
    } catch (error) {
      console.error('Error fetching reviews:', error);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchReviews();
  }, []);

  const updateFormField = (
    reviewType: string,
    field: keyof Review,
    value: unknown
  ) => {
    setFormData((prev) => ({
      ...prev,
      [reviewType]: {
        ...prev[reviewType],
        [field]: value,
      },
    }));
  };

  const handleSaveReview = async (reviewType: string, markComplete = false) => {
    setSaving(true);
    try {
      const data = {
        ...formData[reviewType],
        completed: markComplete ? true : formData[reviewType].completed,
      };

      const res = await fetch(`/api/reviews/${reviewType}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(data),
      });

      if (res.ok) {
        if (markComplete && !reviews[reviewType]?.completed) {
          confetti({
            particleCount: 150,
            spread: 80,
            origin: { y: 0.6 },
            colors: ['#22c55e', '#16a34a', '#fbbf24'],
          });
        }
        fetchReviews();
      }
    } catch (error) {
      console.error('Error saving review:', error);
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-[60vh]">
        <div className="animate-pulse text-muted-foreground">Loading reviews...</div>
      </div>
    );
  }

  return (
    <div className="space-y-6 animate-slide-up">
      {/* Header */}
      <div>
        <h1 className="text-3xl font-bold tracking-tight">Reviews</h1>
        <p className="text-muted-foreground">
          Regular check-ins to assess progress and adjust
        </p>
      </div>

      {/* Review Status Overview */}
      <div className="grid md:grid-cols-3 gap-4">
        {Object.entries(REVIEW_CONFIGS).map(([type, config]) => {
          const review = reviews[type];
          const isComplete = review?.completed;

          return (
            <Card
              key={type}
              className={cn(
                'cursor-pointer transition-all',
                activeTab === type && 'border-primary',
                isComplete && 'border-primary/50 bg-primary/5'
              )}
              onClick={() => setActiveTab(type)}
            >
              <CardContent className="p-4">
                <div className="flex items-start justify-between">
                  <div>
                    <p className="font-medium">{config.title}</p>
                    <p className="text-sm text-muted-foreground">
                      {config.subtitle}
                    </p>
                  </div>
                  {isComplete ? (
                    <CheckCircle2 className="w-5 h-5 text-primary" />
                  ) : (
                    <Circle className="w-5 h-5 text-muted-foreground" />
                  )}
                </div>
              </CardContent>
            </Card>
          );
        })}
      </div>

      {/* Review Forms */}
      <Tabs value={activeTab} onValueChange={setActiveTab}>
        <TabsList className="hidden">
          <TabsTrigger value="week4">Week 4</TabsTrigger>
          <TabsTrigger value="week8">Week 8</TabsTrigger>
          <TabsTrigger value="final">Final</TabsTrigger>
        </TabsList>

        {Object.entries(REVIEW_CONFIGS).map(([type, config]) => {
          const review = reviews[type];
          const data = formData[type] || {};

          return (
            <TabsContent key={type} value={type} className="space-y-6">
              <Card>
                <CardHeader>
                  <div className="flex items-center justify-between">
                    <div>
                      <CardTitle className="flex items-center gap-2">
                        <ClipboardCheck className="w-5 h-5" />
                        {config.title}
                      </CardTitle>
                      <p className="text-sm text-muted-foreground mt-1">
                        {config.description}
                      </p>
                    </div>
                    {review?.completed && (
                      <Badge variant="success">Completed</Badge>
                    )}
                  </div>
                </CardHeader>
                <CardContent className="space-y-6">
                  {/* Progress Metrics */}
                  <div className="space-y-4">
                    <h3 className="font-medium flex items-center gap-2">
                      <TrendingUp className="w-4 h-4" />
                      Progress Check
                    </h3>
                    <div className="grid md:grid-cols-2 gap-4">
                      <div className="space-y-2">
                        <Label>Puzzle Rating</Label>
                        <div className="flex gap-2">
                          <Input
                            type="number"
                            placeholder="Start"
                            value={data.puzzleRatingStart || ''}
                            onChange={(e) =>
                              updateFormField(
                                type,
                                'puzzleRatingStart',
                                parseInt(e.target.value) || null
                              )
                            }
                          />
                          <span className="self-center">→</span>
                          <Input
                            type="number"
                            placeholder="Current"
                            value={data.puzzleRatingCurrent || ''}
                            onChange={(e) =>
                              updateFormField(
                                type,
                                'puzzleRatingCurrent',
                                parseInt(e.target.value) || null
                              )
                            }
                          />
                        </div>
                      </div>
                      <div className="space-y-2">
                        <Label>Club Ranking</Label>
                        <div className="flex gap-2">
                          <Input
                            type="number"
                            placeholder="Start"
                            value={data.clubRankingStart || ''}
                            onChange={(e) =>
                              updateFormField(
                                type,
                                'clubRankingStart',
                                parseInt(e.target.value) || null
                              )
                            }
                          />
                          <span className="self-center">→</span>
                          <Input
                            type="number"
                            placeholder="Current"
                            value={data.clubRankingCurrent || ''}
                            onChange={(e) =>
                              updateFormField(
                                type,
                                'clubRankingCurrent',
                                parseInt(e.target.value) || null
                              )
                            }
                          />
                        </div>
                      </div>
                      <div className="space-y-2">
                        <Label>OTB Record (since Feb 2)</Label>
                        <Input
                          placeholder="e.g., 3-1-2"
                          value={data.otbRecord || ''}
                          onChange={(e) =>
                            updateFormField(type, 'otbRecord', e.target.value)
                          }
                        />
                      </div>
                      <div className="space-y-2">
                        <Label>Wins vs Higher-Ranked</Label>
                        <Input
                          type="number"
                          placeholder="0"
                          value={data.winsVsHigherRanked || ''}
                          onChange={(e) =>
                            updateFormField(
                              type,
                              'winsVsHigherRanked',
                              parseInt(e.target.value) || null
                            )
                          }
                        />
                      </div>
                    </div>
                  </div>

                  {/* Feeling Check */}
                  <div className="space-y-4">
                    <h3 className="font-medium">How do you feel?</h3>
                    <Select
                      value={data.feelingStatus || ''}
                      onValueChange={(v) =>
                        updateFormField(type, 'feelingStatus', v)
                      }
                    >
                      <SelectTrigger>
                        <SelectValue placeholder="Select how you feel" />
                      </SelectTrigger>
                      <SelectContent>
                        {FEELING_OPTIONS.map((option) => (
                          <SelectItem key={option.value} value={option.value}>
                            {option.label}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                    {data.feelingStatus === 'other' && (
                      <Input
                        placeholder="Describe how you feel..."
                        value={data.feelingOther || ''}
                        onChange={(e) =>
                          updateFormField(type, 'feelingOther', e.target.value)
                        }
                      />
                    )}
                  </div>

                  {/* Reflections */}
                  <div className="space-y-4">
                    <div className="space-y-2">
                      <Label>What's working?</Label>
                      <Textarea
                        placeholder="What strategies and habits are helping?"
                        value={data.whatsWorking || ''}
                        onChange={(e) =>
                          updateFormField(type, 'whatsWorking', e.target.value)
                        }
                      />
                    </div>
                    <div className="space-y-2">
                      <Label>What's not working?</Label>
                      <Textarea
                        placeholder="What's been challenging or unhelpful?"
                        value={data.whatsNotWorking || ''}
                        onChange={(e) =>
                          updateFormField(type, 'whatsNotWorking', e.target.value)
                        }
                      />
                    </div>
                    <div className="space-y-2">
                      <Label>
                        {type === 'final' ? 'Next Steps' : 'Adjustments for Next Period'}
                      </Label>
                      <Textarea
                        placeholder={
                          type === 'final'
                            ? 'What will you do after this program?'
                            : 'What will you change going forward?'
                        }
                        value={
                          type === 'final'
                            ? data.nextSteps || ''
                            : data.adjustments || ''
                        }
                        onChange={(e) =>
                          updateFormField(
                            type,
                            type === 'final' ? 'nextSteps' : 'adjustments',
                            e.target.value
                          )
                        }
                      />
                    </div>
                  </div>

                  {/* Actions */}
                  <div className="flex gap-3 pt-4">
                    <Button
                      variant="secondary"
                      onClick={() => handleSaveReview(type)}
                      disabled={saving}
                    >
                      Save Progress
                    </Button>
                    <Button
                      variant={review?.completed ? 'outline' : 'success'}
                      onClick={() => handleSaveReview(type, true)}
                      disabled={saving}
                    >
                      <CheckCircle2 className="w-4 h-4 mr-2" />
                      {review?.completed ? 'Already Complete!' : 'Mark Complete'}
                    </Button>
                  </div>
                </CardContent>
              </Card>
            </TabsContent>
          );
        })}
      </Tabs>
    </div>
  );
}
