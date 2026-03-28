import { useCallback, useEffect, useMemo, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { AnimatePresence, motion } from "framer-motion";
import {
  ArrowLeft,
  ArrowRight,
  BookOpen,
  Brain,
  CheckCircle2,
  Lightbulb,
  Loader2,
  RotateCcw,
  Sparkles,
  Target,
  TrendingUp,
  XCircle,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Progress } from "@/components/ui/progress";
import { supabase } from "@/integrations/supabase/client";
import type { Tables } from "@/integrations/supabase/types";
import { useToast } from "@/hooks/use-toast";
import AgentActivityPanel from "@/components/AgentActivityPanel";
import BrandMark from "@/components/brand-mark";
import ThemeToggle from "@/components/theme-toggle";
import { getErrorMessage } from "@/lib/errors";

type QuestionRow = Tables<"questions">;

interface Question extends Omit<QuestionRow, "difficulty_level" | "options"> {
  difficulty_level: string;
  options: string[] | null;
}

interface SessionResult {
  questionId: string;
  correct: boolean;
  explanation: string;
  hint: string;
  userAnswer: string;
  conceptName: string;
  understanding_level: string;
}

interface FeedbackState {
  correct: boolean;
  explanation: string;
  hint: string;
  understanding_level: string;
  next_focus: string;
}

interface AdaptivePlan {
  focus_concepts: { name: string; priority: string; reason: string; question_count: number }[];
  session_strategy: string;
  difficulty_recommendation: string;
  encouragement: string;
}

interface ConceptRow {
  id: string;
  name: string;
}

interface ScoreRow {
  concept_id: string;
  score: number;
}

const priorityStyles: Record<string, string> = {
  critical: "bg-destructive/10 text-destructive",
  high: "bg-amber-500/10 text-amber-700 dark:text-amber-300",
  medium: "bg-primary/10 text-primary",
  low: "bg-emerald-500/10 text-emerald-700 dark:text-emerald-300",
};

const difficultyStyles: Record<string, string> = {
  easy: "bg-emerald-500/10 text-emerald-700 dark:text-emerald-300",
  medium: "bg-amber-500/10 text-amber-700 dark:text-amber-300",
  hard: "bg-destructive/10 text-destructive",
};

const understandingLabels: Record<string, string> = {
  poor: "Needs support",
  partial: "Developing",
  good: "Good grasp",
  excellent: "Excellent grasp",
};

const StudySession = () => {
  const { documentId } = useParams();
  const navigate = useNavigate();
  const { toast } = useToast();

  const [questions, setQuestions] = useState<Question[]>([]);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [answer, setAnswer] = useState("");
  const [selectedOption, setSelectedOption] = useState<string | null>(null);
  const [checking, setChecking] = useState(false);
  const [feedback, setFeedback] = useState<FeedbackState | null>(null);
  const [results, setResults] = useState<SessionResult[]>([]);
  const [loading, setLoading] = useState(true);
  const [showSummary, setShowSummary] = useState(false);
  const [conceptScores, setConceptScores] = useState<Record<string, { name: string; score: number }>>({});
  const [docTitle, setDocTitle] = useState("");
  const [adaptivePlan, setAdaptivePlan] = useState<AdaptivePlan | null>(null);
  const [loadingPlan, setLoadingPlan] = useState(true);
  const [activeAgent, setActiveAgent] = useState<string | null>(null);

  const loadQuestions = useCallback(async () => {
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user || !documentId) return;

      const { data: conceptsData } = await supabase
        .from("concepts")
        .select("id, name")
        .eq("document_id", documentId);

      const concepts = (conceptsData as ConceptRow[] | null) || [];

      if (concepts.length === 0) {
        toast({
          title: "No concepts found",
          description: "This document has not been processed yet.",
          variant: "destructive",
        });
        navigate("/dashboard");
        return;
      }

      const { data: scoresData } = await supabase
        .from("user_concept_scores")
        .select("concept_id, score")
        .eq("user_id", user.id)
        .in("concept_id", concepts.map((concept) => concept.id));

      const scores = (scoresData as ScoreRow[] | null) || [];
      const scoreMap: Record<string, number> = {};
      scores.forEach((score) => {
        scoreMap[score.concept_id] = score.score;
      });

      const sortedConcepts = [...concepts].sort((a, b) => (scoreMap[a.id] ?? 50) - (scoreMap[b.id] ?? 50));

      const { data: questionData } = await supabase
        .from("questions")
        .select("*")
        .in("concept_id", sortedConcepts.map((concept) => concept.id));

      const allQuestions = (questionData as QuestionRow[] | null) || [];

      if (allQuestions.length === 0) {
        toast({ title: "No questions available", variant: "destructive" });
        navigate("/dashboard");
        return;
      }

      const orderedQuestions: Question[] = [];
      for (const concept of sortedConcepts) {
        const conceptQuestions = allQuestions.filter((question) => question.concept_id === concept.id);
        const shuffled = [...conceptQuestions].sort(() => Math.random() - 0.5);
        orderedQuestions.push(
          ...shuffled.slice(0, 3).map((question) => ({
            ...question,
            options: (question.options as string[] | null) || null,
            difficulty_level: question.difficulty_level || "medium",
          })),
        );
      }

      const initialScores: Record<string, { name: string; score: number }> = {};
      concepts.forEach((concept) => {
        initialScores[concept.id] = { name: concept.name, score: scoreMap[concept.id] ?? 50 };
      });

      setConceptScores(initialScores);
      setQuestions(orderedQuestions.slice(0, 12));
    } catch (error: unknown) {
      toast({ title: "Could not load session", description: getErrorMessage(error), variant: "destructive" });
    } finally {
      setLoading(false);
    }
  }, [documentId, navigate, toast]);

  const loadAdaptivePlan = useCallback(async () => {
    try {
      if (!documentId) {
        navigate("/dashboard");
        return;
      }

      setLoadingPlan(true);
      setActiveAgent("Curriculum Agent");

      const { data: documentData } = await supabase.from("documents").select("title").eq("id", documentId).single();
      if (documentData) {
        setDocTitle(documentData.title);
      }

      const { data, error } = await supabase.functions.invoke("adaptive-session", {
        body: { documentId, action: "get_adaptive_plan" },
      });

      if (error) {
        console.error("Adaptive plan error:", error);
      } else if (data?.plan) {
        setAdaptivePlan(data.plan as AdaptivePlan);
      }

      setActiveAgent(null);
      await loadQuestions();
    } catch (error) {
      console.error(error);
    } finally {
      setLoadingPlan(false);
    }
  }, [documentId, loadQuestions, navigate]);

  useEffect(() => {
    void loadAdaptivePlan();
  }, [loadAdaptivePlan]);

  const handleSubmit = async () => {
    const question = questions[currentIndex];
    const userAnswer = question.question_type === "multiple_choice" ? selectedOption || "" : answer;
    if (!userAnswer.trim()) return;

    setChecking(true);
    setActiveAgent("Teaching Agent");

    try {
      const { data, error } = await supabase.functions.invoke("quiz-session", {
        body: {
          questionId: question.id,
          userAnswer,
          correctAnswer: question.correct_answer,
          questionText: question.question_text,
          conceptId: question.concept_id,
          documentId,
        },
      });

      if (error) throw error;

      setActiveAgent("Progress Agent");
      await new Promise((resolve) => setTimeout(resolve, 250));

      const nextFeedback: FeedbackState = {
        correct: data.correct,
        explanation: data.explanation || "No explanation available.",
        hint: data.hint || "",
        understanding_level: data.understanding_level || "partial",
        next_focus: data.next_focus || "",
      };

      setFeedback(nextFeedback);

      setConceptScores((previous) => {
        const currentConcept = previous[question.concept_id];
        if (!currentConcept) return previous;

        const delta = nextFeedback.correct ? 15 : -12;
        return {
          ...previous,
          [question.concept_id]: {
            ...currentConcept,
            score: Math.max(0, Math.min(100, currentConcept.score + delta)),
          },
        };
      });

      setResults((previous) => [
        ...previous,
        {
          questionId: question.id,
          correct: nextFeedback.correct,
          explanation: nextFeedback.explanation,
          hint: nextFeedback.hint,
          userAnswer,
          conceptName: conceptScores[question.concept_id]?.name || "Unknown concept",
          understanding_level: nextFeedback.understanding_level,
        },
      ]);
    } catch (error: unknown) {
      toast({ title: "Answer check failed", description: getErrorMessage(error), variant: "destructive" });
    } finally {
      setChecking(false);
      setActiveAgent(null);
    }
  };

  const handleNext = () => {
    setFeedback(null);
    setAnswer("");
    setSelectedOption(null);

    if (currentIndex + 1 >= questions.length) {
      setShowSummary(true);
    } else {
      setCurrentIndex((previous) => previous + 1);
    }
  };

  const progress = questions.length > 0 ? ((currentIndex + (showSummary ? 1 : 0)) / questions.length) * 100 : 0;
  const currentQuestion = questions[currentIndex];
  const scoreEntries = Object.entries(conceptScores).sort(([, a], [, b]) => a.score - b.score);

  if (loading || loadingPlan) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-app px-6">
        <div className="surface-strong w-full max-w-xl rounded-[1.75rem] p-8 text-center">
          <BrandMark className="justify-center" />
          <div className="mt-8 inline-flex h-16 w-16 items-center justify-center rounded-full bg-primary/10 text-primary">
            <Loader2 className="h-7 w-7 animate-spin" />
          </div>
          <h1 className="mt-6 text-2xl font-semibold tracking-tight">Preparing your study session</h1>
          <p className="mt-3 text-sm leading-6 text-muted-foreground">
            {activeAgent ? `${activeAgent} is setting things up.` : "Loading your questions, progress, and session focus."}
          </p>
        </div>
      </div>
    );
  }

  if (showSummary) {
    const correctAnswers = results.filter((result) => result.correct).length;
    const totalAnswers = results.length;
    const percentage = totalAnswers > 0 ? Math.round((correctAnswers / totalAnswers) * 100) : 0;

    return (
      <div className="min-h-screen bg-app">
        <div className="border-b soft-divider">
          <div className="container flex h-20 items-center justify-between gap-4">
            <Link to="/dashboard" className="focus-ring rounded-2xl">
              <BrandMark compact />
            </Link>
            <div className="flex items-center gap-3">
              <ThemeToggle />
              <Button asChild variant="outline" className="rounded-2xl border-border/80 bg-background/80">
                <Link to="/dashboard">Done</Link>
              </Button>
            </div>
          </div>
        </div>

        <main className="container py-8 md:py-10">
          <div className="grid gap-5 xl:grid-cols-[1.1fr_0.9fr]">
            <section className="hero-panel p-6 md:p-8">
              <div className="eyebrow">
                <Sparkles className="h-3.5 w-3.5" />
                Session summary
              </div>
              <h1 className="mt-4 text-4xl font-semibold tracking-tight">{docTitle || "Study session complete"}</h1>
              <p className="mt-4 max-w-2xl text-sm leading-7 text-muted-foreground">
                Review the final score, identify the concepts that still need support, and decide whether to retry now or return later.
              </p>

              <div className="mt-8 grid gap-4 md:grid-cols-3">
                {[
                  { label: "Accuracy", value: `${percentage}%` },
                  { label: "Correct answers", value: `${correctAnswers}/${totalAnswers}` },
                  { label: "Concepts tracked", value: `${scoreEntries.length}` },
                ].map((item) => (
                  <div key={item.label} className="surface rounded-[1.4rem] p-5">
                    <p className="text-sm font-medium text-muted-foreground">{item.label}</p>
                    <p className="mt-2 text-3xl font-semibold tracking-tight">{item.value}</p>
                  </div>
                ))}
              </div>

              <div className="mt-8 rounded-[1.6rem] border border-border/70 bg-background/70 p-6">
                <h2 className="text-xl font-semibold tracking-tight">How the session felt</h2>
                <p className="mt-3 text-sm leading-7 text-muted-foreground">
                  {percentage >= 80
                    ? "This set is in good shape. Review weak concepts lightly and keep the momentum going."
                    : percentage >= 50
                      ? "You are moving in the right direction. A focused repeat on the lowest-scoring concepts will help."
                      : "This topic needs another structured pass. Start with the weakest concepts first and revisit the session."}
                </p>
              </div>
            </section>

            <section className="surface rounded-[1.75rem] p-6">
              <h2 className="text-2xl font-semibold tracking-tight">Next best focus</h2>
              <p className="mt-2 text-sm leading-6 text-muted-foreground">
                Work from the lowest concept scores upward so the next session starts with the right topic.
              </p>

              <div className="mt-6 space-y-3">
                {scoreEntries.slice(0, 4).map(([conceptId, concept]) => (
                  <div key={conceptId} className="rounded-[1.35rem] border border-border/70 bg-background/70 p-4">
                    <div className="flex items-center justify-between gap-3">
                      <p className="font-semibold">{concept.name}</p>
                      <span className="text-sm font-semibold text-primary">{concept.score}%</span>
                    </div>
                    <Progress value={concept.score} className="mt-3 h-2 rounded-full" />
                  </div>
                ))}
              </div>

              <div className="mt-6 flex flex-col gap-3">
                <Button
                  variant="outline"
                  className="rounded-2xl border-border/80 bg-background/80"
                  onClick={() => {
                    setShowSummary(false);
                    setCurrentIndex(0);
                    setResults([]);
                    setFeedback(null);
                    setAnswer("");
                    setSelectedOption(null);
                    void loadAdaptivePlan();
                  }}
                >
                  <RotateCcw className="h-4 w-4" />
                  Study again
                </Button>
                <Button asChild className="rounded-2xl">
                  <Link to="/knowledge-map">
                    View knowledge map
                    <ArrowRight className="h-4 w-4" />
                  </Link>
                </Button>
              </div>
            </section>
          </div>

          <div className="mt-5 grid gap-5 xl:grid-cols-[1.1fr_0.9fr]">
            <section className="surface rounded-[1.75rem] p-6">
              <h2 className="text-2xl font-semibold tracking-tight">Answer highlights</h2>
              <div className="mt-6 space-y-3">
                {results.map((result, index) => (
                  <div key={`${result.questionId}-${index}`} className="rounded-[1.35rem] border border-border/70 bg-background/70 p-4">
                    <div className="flex items-center gap-3">
                      {result.correct ? (
                        <CheckCircle2 className="h-5 w-5 text-emerald-600 dark:text-emerald-300" />
                      ) : (
                        <XCircle className="h-5 w-5 text-destructive" />
                      )}
                      <div>
                        <p className="font-semibold">{result.conceptName}</p>
                        <p className="text-xs text-muted-foreground">{understandingLabels[result.understanding_level] || result.understanding_level}</p>
                      </div>
                    </div>
                    <p className="mt-3 text-sm leading-6 text-muted-foreground">{result.explanation}</p>
                    {result.hint && <p className="mt-2 text-sm font-medium text-primary">Hint: {result.hint}</p>}
                  </div>
                ))}
              </div>
            </section>

            {documentId && <AgentActivityPanel documentId={documentId} className="h-fit" />}
          </div>
        </main>
      </div>
    );
  }

  if (!currentQuestion) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-app px-6">
        <div className="surface-strong w-full max-w-xl rounded-[1.75rem] p-8 text-center">
          <BrandMark className="justify-center" />
          <h1 className="mt-6 text-2xl font-semibold tracking-tight">No questions available</h1>
          <p className="mt-3 text-sm leading-6 text-muted-foreground">
            This session could not load a usable question set. Return to the dashboard and try another study item.
          </p>
          <Button asChild className="mt-6 rounded-2xl">
            <Link to="/dashboard">Back to dashboard</Link>
          </Button>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-app">
      <div className="border-b soft-divider">
        <div className="container flex h-20 items-center justify-between gap-4">
          <Link to="/dashboard" className="focus-ring rounded-2xl">
            <BrandMark compact />
          </Link>
          <div className="flex items-center gap-3">
            {activeAgent && (
              <span className="rounded-full bg-primary/10 px-3 py-1 text-xs font-medium text-primary">{activeAgent}</span>
            )}
            <ThemeToggle />
          </div>
        </div>
      </div>

      <main className="container py-8 md:py-10">
        <div className="flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
          <div className="space-y-3">
            <Link
              to="/dashboard"
              className="focus-ring inline-flex items-center gap-2 rounded-full bg-secondary/70 px-3 py-1.5 text-sm text-muted-foreground transition hover:text-foreground"
            >
              <ArrowLeft className="h-4 w-4" />
              Exit session
            </Link>
            <div>
              <h1 className="text-3xl font-semibold tracking-tight md:text-4xl">{docTitle || "Study session"}</h1>
              <p className="mt-3 max-w-2xl text-sm leading-7 text-muted-foreground">
                Stay focused on the current question, review the explanation, and keep an eye on the concepts that need more attention.
              </p>
            </div>
          </div>
          <div className="surface rounded-[1.35rem] px-4 py-3">
            <p className="text-xs uppercase tracking-[0.14em] text-muted-foreground">Question progress</p>
            <p className="mt-1 text-xl font-semibold tracking-tight">
              {currentIndex + 1} / {questions.length}
            </p>
          </div>
        </div>

        <div className="mt-6">
          <Progress value={progress} className="h-2.5 rounded-full" />
        </div>

        <div className="mt-5 grid gap-5 xl:grid-cols-[1.1fr_0.9fr]">
          <section className="space-y-5">
            {adaptivePlan && (
              <div className="surface rounded-[1.6rem] p-6">
                <div className="flex items-start gap-3">
                  <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-primary/10 text-primary">
                    <Target className="h-5 w-5" />
                  </div>
                  <div>
                    <h2 className="text-xl font-semibold tracking-tight">Today&apos;s session focus</h2>
                    <p className="mt-2 text-sm leading-6 text-muted-foreground">{adaptivePlan.session_strategy}</p>
                  </div>
                </div>

                <div className="mt-5 flex flex-wrap gap-2">
                  {adaptivePlan.focus_concepts.map((focusConcept) => (
                    <span
                      key={focusConcept.name}
                      className={`rounded-full px-3 py-1 text-xs font-medium ${priorityStyles[focusConcept.priority] || "bg-secondary text-muted-foreground"}`}
                    >
                      {focusConcept.name}
                    </span>
                  ))}
                </div>

                {adaptivePlan.encouragement && (
                  <p className="mt-4 text-sm font-medium text-primary">{adaptivePlan.encouragement}</p>
                )}
              </div>
            )}

            <AnimatePresence mode="wait">
              <motion.section
                key={currentIndex}
                initial={{ opacity: 0, y: 14 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -14 }}
                className="surface-strong rounded-[1.75rem] p-6 md:p-8"
              >
                <div className="flex flex-wrap items-center gap-3">
                  <span className="rounded-full bg-primary/10 px-3 py-1 text-sm font-medium text-primary">
                    {conceptScores[currentQuestion.concept_id]?.name || "Concept"}
                  </span>
                  <span
                    className={`rounded-full px-3 py-1 text-sm font-medium ${
                      difficultyStyles[currentQuestion.difficulty_level] || "bg-secondary text-muted-foreground"
                    }`}
                  >
                    {currentQuestion.difficulty_level}
                  </span>
                </div>

                <h2 className="mt-6 text-2xl font-semibold tracking-tight md:text-3xl">{currentQuestion.question_text}</h2>

                <div className="mt-8">
                  {currentQuestion.question_type === "multiple_choice" && currentQuestion.options ? (
                    <div className="space-y-3">
                      {currentQuestion.options.map((option, index) => {
                        const isSelected = selectedOption === option;
                        const isCorrectOption = feedback && option === currentQuestion.correct_answer;
                        const isIncorrectSelection = feedback && option === selectedOption && option !== currentQuestion.correct_answer;

                        return (
                          <button
                            key={option}
                            type="button"
                            disabled={Boolean(feedback)}
                            onClick={() => {
                              if (!feedback) setSelectedOption(option);
                            }}
                            className={`focus-ring flex w-full items-start gap-4 rounded-[1.35rem] border p-4 text-left transition ${
                              isCorrectOption
                                ? "border-emerald-500/50 bg-emerald-500/8"
                                : isIncorrectSelection
                                  ? "border-destructive/40 bg-destructive/5"
                                  : isSelected
                                    ? "border-primary/50 bg-primary/5"
                                    : "border-border/70 bg-background/70 hover:bg-secondary"
                            }`}
                          >
                            <span className="flex h-8 w-8 items-center justify-center rounded-full bg-secondary text-sm font-semibold text-muted-foreground">
                              {String.fromCharCode(65 + index)}
                            </span>
                            <span className="flex-1 text-sm leading-7">{option}</span>
                          </button>
                        );
                      })}
                    </div>
                  ) : (
                    <div className="space-y-3">
                      <Input
                        value={answer}
                        onChange={(event) => setAnswer(event.target.value)}
                        placeholder="Type your answer here..."
                        className="h-12 rounded-2xl border-border/80 bg-background/80"
                        disabled={Boolean(feedback)}
                        onKeyDown={(event) => {
                          if (event.key === "Enter" && !feedback) {
                            void handleSubmit();
                          }
                        }}
                      />
                      <p className="text-sm text-muted-foreground">Short answers are okay. Focus on the concept, not perfect wording.</p>
                    </div>
                  )}
                </div>

                <AnimatePresence>
                  {feedback && (
                    <motion.div
                      initial={{ opacity: 0, y: 10 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, y: -10 }}
                      className={`mt-8 rounded-[1.5rem] border p-5 ${
                        feedback.correct ? "border-emerald-500/40 bg-emerald-500/6" : "border-destructive/30 bg-destructive/5"
                      }`}
                    >
                      <div className="flex flex-wrap items-center gap-3">
                        {feedback.correct ? (
                          <CheckCircle2 className="h-5 w-5 text-emerald-600 dark:text-emerald-300" />
                        ) : (
                          <XCircle className="h-5 w-5 text-destructive" />
                        )}
                        <p className="text-lg font-semibold tracking-tight">
                          {feedback.correct ? "Correct answer" : "Needs another pass"}
                        </p>
                        <span className="rounded-full bg-background/80 px-3 py-1 text-xs font-medium text-muted-foreground">
                          {understandingLabels[feedback.understanding_level] || feedback.understanding_level}
                        </span>
                      </div>

                      <p className="mt-4 text-sm leading-7 text-foreground">{feedback.explanation}</p>

                      {feedback.hint && (
                        <div className="mt-4 flex items-start gap-3 rounded-[1.25rem] bg-background/70 p-4">
                          <Lightbulb className="mt-0.5 h-4 w-4 text-primary" />
                          <p className="text-sm leading-6 text-muted-foreground">{feedback.hint}</p>
                        </div>
                      )}

                      {feedback.next_focus && (
                        <p className="mt-4 text-sm font-medium text-primary">Next focus: {feedback.next_focus}</p>
                      )}
                    </motion.div>
                  )}
                </AnimatePresence>

                <div className="mt-8">
                  {!feedback ? (
                    <Button
                      type="button"
                      onClick={() => {
                        void handleSubmit();
                      }}
                      disabled={checking || (!answer.trim() && !selectedOption)}
                      className="h-12 w-full rounded-2xl text-sm font-semibold"
                    >
                      {checking ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
                      {checking ? "Checking answer..." : "Submit answer"}
                    </Button>
                  ) : (
                    <Button type="button" onClick={handleNext} className="h-12 w-full rounded-2xl text-sm font-semibold">
                      {currentIndex + 1 >= questions.length ? "See session summary" : "Next question"}
                      <ArrowRight className="h-4 w-4" />
                    </Button>
                  )}
                </div>
              </motion.section>
            </AnimatePresence>
          </section>

          <aside className="space-y-5">
            <section className="surface rounded-[1.75rem] p-6">
              <div className="flex items-center gap-3">
                <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-primary/10 text-primary">
                  <Brain className="h-5 w-5" />
                </div>
                <div>
                  <h2 className="text-xl font-semibold tracking-tight">Concept mastery</h2>
                  <p className="text-sm text-muted-foreground">Current session estimate</p>
                </div>
              </div>

              <div className="mt-6 space-y-3">
                {scoreEntries.map(([conceptId, concept]) => (
                  <div key={conceptId} className="rounded-[1.35rem] border border-border/70 bg-background/70 p-4">
                    <div className="flex items-center justify-between gap-3">
                      <p className="text-sm font-semibold">{concept.name}</p>
                      <span className="text-sm font-semibold text-primary">{concept.score}%</span>
                    </div>
                    <Progress value={concept.score} className="mt-3 h-2 rounded-full" />
                  </div>
                ))}
              </div>
            </section>

            {documentId && <AgentActivityPanel documentId={documentId} compact />}

            <section className="surface rounded-[1.75rem] p-6">
              <div className="flex items-center gap-3">
                <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-secondary text-foreground">
                  <BookOpen className="h-5 w-5" />
                </div>
                <div>
                  <h2 className="text-xl font-semibold tracking-tight">Session guidance</h2>
                  <p className="text-sm text-muted-foreground">Keep the flow steady</p>
                </div>
              </div>

              <ul className="mt-6 space-y-3 text-sm leading-6 text-muted-foreground">
                <li>Read the full prompt before answering.</li>
                <li>Use the explanation and hint to adjust on the next question.</li>
                <li>Watch the lowest concept scores to decide what to revisit after this session.</li>
              </ul>
            </section>
          </aside>
        </div>
      </main>
    </div>
  );
};

export default StudySession;
