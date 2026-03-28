import { useCallback, useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { motion } from "framer-motion";
import { ArrowRight, Brain, Sparkles, Target, TrendingUp } from "lucide-react";
import { Progress } from "@/components/ui/progress";
import { supabase } from "@/integrations/supabase/client";
import AppShell from "@/components/app-shell";

interface ConceptWithScore {
  id: string;
  name: string;
  description: string | null;
  score: number;
  documentTitle: string;
  documentId: string;
}

const KnowledgeMap = () => {
  const [concepts, setConcepts] = useState<ConceptWithScore[]>([]);
  const [loading, setLoading] = useState(true);

  const loadConcepts = useCallback(async () => {
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) return;

      const { data: scores } = await supabase
        .from("user_concept_scores")
        .select("score, concept_id, concepts(id, name, description, document_id, documents(title))")
        .eq("user_id", user.id);

      if (scores) {
        const mapped: ConceptWithScore[] = scores.map((scoreItem) => {
          const concept = scoreItem.concepts as {
            id: string;
            name: string;
            description: string | null;
            document_id: string;
            documents: { title: string | null } | null;
          };

          return {
            id: concept.id,
            name: concept.name,
            description: concept.description,
            score: scoreItem.score,
            documentTitle: concept.documents?.title || "Untitled document",
            documentId: concept.document_id,
          };
        });

        setConcepts(mapped.sort((a, b) => a.score - b.score));
      }
    } catch (error) {
      console.error(error);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadConcepts();
  }, [loadConcepts]);

  const groupedConcepts = useMemo(() => {
    const needsWork = concepts.filter((concept) => concept.score < 50);
    const improving = concepts.filter((concept) => concept.score >= 50 && concept.score < 80);
    const confident = concepts.filter((concept) => concept.score >= 80);

    return [
      {
        key: "needs-work",
        title: "Needs attention",
        description: "These concepts should be your next study priority.",
        tone: "text-destructive",
        concepts: needsWork,
      },
      {
        key: "improving",
        title: "In progress",
        description: "You understand parts of these topics, but more repetition will help.",
        tone: "text-amber-700 dark:text-amber-300",
        concepts: improving,
      },
      {
        key: "confident",
        title: "Confident",
        description: "These concepts are strong enough to review lightly and maintain.",
        tone: "text-emerald-700 dark:text-emerald-300",
        concepts: confident,
      },
    ];
  }, [concepts]);

  const summary = useMemo(
    () => ({
      total: concepts.length,
      weak: concepts.filter((concept) => concept.score < 50).length,
      strong: concepts.filter((concept) => concept.score >= 80).length,
    }),
    [concepts],
  );

  return (
    <AppShell
      backHref="/dashboard"
      backLabel="Back to dashboard"
      title="Knowledge map"
      description="Review your weakest concepts first, track what is improving, and jump directly into the right study session."
    >
      {loading ? (
        <div className="surface-strong flex min-h-[20rem] items-center justify-center rounded-[1.75rem] p-10">
          <div className="text-center">
            <div className="mx-auto h-10 w-10 animate-spin rounded-full border-2 border-primary border-t-transparent" />
            <p className="mt-4 text-sm text-muted-foreground">Loading your concept map...</p>
          </div>
        </div>
      ) : (
        <>
          <div className="grid gap-5 md:grid-cols-3">
            {[
              {
                icon: Brain,
                label: "Tracked concepts",
                value: summary.total,
                detail: "All concepts measured across your uploaded study material.",
              },
              {
                icon: Target,
                label: "Needs review",
                value: summary.weak,
                detail: "Topics below 50% that should be revisited soon.",
              },
              {
                icon: TrendingUp,
                label: "Confident topics",
                value: summary.strong,
                detail: "Concepts at 80% or above that only need light review.",
              },
            ].map((item, index) => (
              <motion.div
                key={item.label}
                initial={{ opacity: 0, y: 18 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: index * 0.05 }}
                className="surface rounded-[1.75rem] p-6"
              >
                <item.icon className="h-5 w-5 text-primary" />
                <p className="mt-4 text-3xl font-semibold tracking-tight">{item.value}</p>
                <p className="mt-1 text-sm font-medium">{item.label}</p>
                <p className="mt-2 text-sm leading-6 text-muted-foreground">{item.detail}</p>
              </motion.div>
            ))}
          </div>

          {concepts.length === 0 ? (
            <div className="hero-panel p-8 text-center md:p-12">
              <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-primary/10 text-primary">
                <Sparkles className="h-7 w-7" />
              </div>
              <h2 className="mt-6 text-3xl font-semibold tracking-tight">No concept data yet</h2>
              <p className="mx-auto mt-4 max-w-xl text-sm leading-7 text-muted-foreground">
                Complete a study session and your concept performance will show up here with clear groups for weak,
                improving, and confident topics.
              </p>
              <Link
                to="/dashboard"
                className="mt-6 inline-flex items-center gap-2 text-sm font-semibold text-primary transition hover:text-primary/80"
              >
                Go to dashboard
                <ArrowRight className="h-4 w-4" />
              </Link>
            </div>
          ) : (
            <div className="space-y-5">
              {groupedConcepts.map((group, groupIndex) => (
                <motion.section
                  key={group.key}
                  initial={{ opacity: 0, y: 18 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: 0.08 + groupIndex * 0.04 }}
                  className="surface rounded-[1.75rem] p-6"
                >
                  <div className="flex flex-col gap-3 md:flex-row md:items-end md:justify-between">
                    <div>
                      <h2 className={`text-2xl font-semibold tracking-tight ${group.tone}`}>{group.title}</h2>
                      <p className="mt-2 text-sm leading-6 text-muted-foreground">{group.description}</p>
                    </div>
                    <span className="rounded-full bg-secondary px-3 py-1 text-sm font-medium text-muted-foreground">
                      {group.concepts.length} concepts
                    </span>
                  </div>

                  {group.concepts.length === 0 ? (
                    <div className="mt-6 rounded-[1.35rem] border border-dashed border-border/80 bg-background/60 p-5 text-sm text-muted-foreground">
                      Nothing in this group right now.
                    </div>
                  ) : (
                    <div className="mt-6 grid gap-4 lg:grid-cols-2">
                      {group.concepts.map((concept) => (
                        <Link key={concept.id} to={`/study/${concept.documentId}`} className="focus-ring rounded-[1.35rem]">
                          <div className="h-full rounded-[1.35rem] border border-border/70 bg-background/70 p-5 transition hover:bg-secondary">
                            <div className="flex items-start justify-between gap-4">
                              <div className="min-w-0">
                                <h3 className="truncate text-lg font-semibold">{concept.name}</h3>
                                <p className="mt-1 text-sm text-muted-foreground">{concept.documentTitle}</p>
                              </div>
                              <span className={`text-2xl font-semibold tracking-tight ${group.tone}`}>{concept.score}%</span>
                            </div>

                            {concept.description && (
                              <p className="mt-4 line-clamp-3 text-sm leading-6 text-muted-foreground">{concept.description}</p>
                            )}

                            <div className="mt-5 space-y-2">
                              <div className="flex items-center justify-between text-xs text-muted-foreground">
                                <span>Mastery</span>
                                <span>{concept.score}%</span>
                              </div>
                              <Progress value={concept.score} className="h-2 rounded-full" />
                            </div>

                            <div className="mt-5 inline-flex items-center gap-2 text-sm font-semibold text-primary">
                              Study this topic
                              <ArrowRight className="h-4 w-4" />
                            </div>
                          </div>
                        </Link>
                      ))}
                    </div>
                  )}
                </motion.section>
              ))}
            </div>
          )}
        </>
      )}
    </AppShell>
  );
};

export default KnowledgeMap;
