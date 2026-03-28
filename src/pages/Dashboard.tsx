import { useCallback, useEffect, useMemo, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { motion } from "framer-motion";
import {
  ArrowRight,
  BookOpen,
  Brain,
  FileText,
  Image,
  LogOut,
  Plus,
  Sparkles,
  Target,
  TrendingUp,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import { supabase } from "@/integrations/supabase/client";
import { useToast } from "@/hooks/use-toast";
import AppShell from "@/components/app-shell";
import { getErrorMessage } from "@/lib/errors";

interface Document {
  id: string;
  title: string;
  file_type: string;
  processing_status: string;
  created_at: string;
}

interface AgentLog {
  agent_name: string;
  action: string;
  output_summary: string;
  created_at: string;
}

interface ScoreRow {
  score: number;
  concept_id: string;
  concepts: { name: string } | null;
}

const Dashboard = () => {
  const [documents, setDocuments] = useState<Document[]>([]);
  const [stats, setStats] = useState({ total: 0, mastered: 0, weak: 0 });
  const [loading, setLoading] = useState(true);
  const [displayName, setDisplayName] = useState("");
  const [recentAgentLogs, setRecentAgentLogs] = useState<AgentLog[]>([]);
  const navigate = useNavigate();
  const { toast } = useToast();

  const loadData = useCallback(async () => {
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) return;

      setDisplayName(user.user_metadata?.display_name || "Student");

      const { data: docs } = await supabase
        .from("documents")
        .select("*")
        .eq("user_id", user.id)
        .order("created_at", { ascending: false });
      setDocuments((docs as Document[]) || []);

      const { data: scores } = await supabase
        .from("user_concept_scores")
        .select("score, concept_id, concepts(name)")
        .eq("user_id", user.id);

      const typedScores = (scores as ScoreRow[] | null) || [];
      if (typedScores.length > 0) {
        setStats({
          total: typedScores.length,
          mastered: typedScores.filter((score) => score.score >= 80).length,
          weak: typedScores.filter((score) => score.score < 50).length,
        });
      }

      const { data: logs } = await supabase
        .from("agent_logs")
        .select("agent_name, action, output_summary, created_at")
        .eq("user_id", user.id)
        .order("created_at", { ascending: false })
        .limit(5);
      setRecentAgentLogs((logs as AgentLog[]) || []);
    } catch (error: unknown) {
      toast({ title: "Could not load dashboard", description: getErrorMessage(error), variant: "destructive" });
    } finally {
      setLoading(false);
    }
  }, [toast]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const handleLogout = async () => {
    await supabase.auth.signOut();
    navigate("/");
  };

  const completedDocuments = useMemo(
    () => documents.filter((document) => document.processing_status === "completed"),
    [documents],
  );

  const recentDocument = completedDocuments[0];
  const readiness = stats.total > 0 ? Math.max(18, Math.min(100, Math.round((stats.mastered / stats.total) * 100))) : 0;

  const getStatusMeta = (status: string) => {
    switch (status) {
      case "completed":
        return { label: "Ready to study", className: "bg-emerald-500/10 text-emerald-700 dark:text-emerald-300" };
      case "processing":
        return { label: "Processing", className: "bg-amber-500/10 text-amber-700 dark:text-amber-300" };
      case "failed":
        return { label: "Needs attention", className: "bg-destructive/10 text-destructive" };
      default:
        return { label: status, className: "bg-secondary text-muted-foreground" };
    }
  };

  const getFileIcon = (type: string) => {
    if (type.includes("image")) {
      return <Image className="h-5 w-5" />;
    }

    return <FileText className="h-5 w-5" />;
  };

  return (
    <AppShell
      title={`Welcome back${displayName ? `, ${displayName}` : ""}`}
      description="Pick up your next study session, review recent activity, and keep your progress moving in one place."
      actions={
        <>
          <Button asChild variant="outline" className="rounded-2xl border-border/80 bg-background/80">
            <Link to="/knowledge-map">
              <Brain className="h-4 w-4" />
              Knowledge map
            </Link>
          </Button>
          <Button
            variant="outline"
            size="icon"
            className="rounded-2xl border-border/80 bg-background/80"
            onClick={handleLogout}
            aria-label="Log out"
          >
            <LogOut className="h-4 w-4" />
          </Button>
        </>
      }
    >
      {loading ? (
        <div className="surface-strong flex min-h-[22rem] items-center justify-center rounded-[1.75rem] p-10">
          <div className="text-center">
            <div className="mx-auto h-10 w-10 animate-spin rounded-full border-2 border-primary border-t-transparent" />
            <p className="mt-4 text-sm text-muted-foreground">Loading your workspace...</p>
          </div>
        </div>
      ) : (
        <>
          <div className="grid gap-5 xl:grid-cols-[1.15fr_0.85fr]">
            <motion.section
              initial={{ opacity: 0, y: 18 }}
              animate={{ opacity: 1, y: 0 }}
              className="hero-panel p-6 md:p-8"
            >
              <div className="flex flex-col gap-6 md:flex-row md:items-end md:justify-between">
                <div className="space-y-3">
                  <div className="eyebrow">
                    <Sparkles className="h-3.5 w-3.5" />
                    Continue studying
                  </div>
                  <div>
                    <h2 className="text-3xl font-semibold tracking-tight">
                      {recentDocument ? recentDocument.title : "Upload your first study set"}
                    </h2>
                    <p className="mt-3 max-w-2xl text-sm leading-7 text-muted-foreground">
                      {recentDocument
                        ? "Jump back into your latest ready document or add something new to keep your study streak moving."
                        : "Bring in notes, slides, or reading material and turn them into a guided study session."}
                    </p>
                  </div>
                </div>
                <Button asChild className="rounded-2xl">
                  <Link to={recentDocument ? `/study/${recentDocument.id}` : "/upload"}>
                    {recentDocument ? "Resume session" : "Upload material"}
                    <ArrowRight className="h-4 w-4" />
                  </Link>
                </Button>
              </div>

              <div className="mt-8 grid gap-4 md:grid-cols-3">
                {[
                  { icon: BookOpen, label: "Concepts tracked", value: stats.total, tone: "text-primary" },
                  { icon: Target, label: "Mastered", value: stats.mastered, tone: "text-emerald-600 dark:text-emerald-300" },
                  { icon: TrendingUp, label: "Needs review", value: stats.weak, tone: "text-amber-700 dark:text-amber-300" },
                ].map((item) => (
                  <div key={item.label} className="surface rounded-[1.5rem] p-5">
                    <item.icon className={`h-5 w-5 ${item.tone}`} />
                    <p className="mt-4 text-3xl font-semibold tracking-tight">{item.value}</p>
                    <p className="mt-1 text-sm text-muted-foreground">{item.label}</p>
                  </div>
                ))}
              </div>
            </motion.section>

            <motion.section initial={{ opacity: 0, y: 18 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.05 }} className="surface rounded-[1.75rem] p-6">
              <div className="flex items-start justify-between gap-4">
                <div>
                  <p className="text-sm font-medium text-muted-foreground">Learning readiness</p>
                  <h2 className="mt-2 text-3xl font-semibold tracking-tight">{readiness}%</h2>
                </div>
                <span className="rounded-full bg-primary/10 px-3 py-1 text-sm font-medium text-primary">
                  Based on mastery
                </span>
              </div>
              <Progress value={readiness} className="mt-5 h-2.5 rounded-full" />
              <p className="mt-4 text-sm leading-6 text-muted-foreground">
                {stats.total > 0
                  ? "Use the knowledge map to spot weak concepts and jump straight into the document that needs work."
                  : "Once you complete sessions, this space will summarize how much of your material feels solid."}
              </p>

              <div className="mt-6 grid gap-3">
                <Link to="/upload" className="focus-ring rounded-[1.25rem] border border-border/70 bg-background/70 p-4 transition hover:bg-secondary">
                  <p className="text-sm font-semibold">Add new study material</p>
                  <p className="mt-1 text-sm text-muted-foreground">Upload notes, slides, or text and build a new session.</p>
                </Link>
                <Link to="/knowledge-map" className="focus-ring rounded-[1.25rem] border border-border/70 bg-background/70 p-4 transition hover:bg-secondary">
                  <p className="text-sm font-semibold">Review your knowledge map</p>
                  <p className="mt-1 text-sm text-muted-foreground">See which concepts need another pass before you start.</p>
                </Link>
              </div>
            </motion.section>
          </div>

          <div className="grid gap-5 xl:grid-cols-[1.15fr_0.85fr]">
            <motion.section initial={{ opacity: 0, y: 18 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.08 }} className="surface rounded-[1.75rem] p-6">
              <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
                <div>
                  <h2 className="text-2xl font-semibold tracking-tight">Your study materials</h2>
                  <p className="mt-2 text-sm leading-6 text-muted-foreground">
                    Ready items open straight into a session. Processing items stay visible so you always know what is happening.
                  </p>
                </div>
                <Button asChild className="rounded-2xl">
                  <Link to="/upload">
                    <Plus className="h-4 w-4" />
                    Upload notes
                  </Link>
                </Button>
              </div>

              {documents.length === 0 ? (
                <div className="mt-8 rounded-[1.5rem] border border-dashed border-border/80 bg-background/60 px-6 py-12 text-center">
                  <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-primary/10 text-primary">
                    <BookOpen className="h-6 w-6" />
                  </div>
                  <h3 className="mt-5 text-xl font-semibold">No study materials yet</h3>
                  <p className="mx-auto mt-3 max-w-md text-sm leading-6 text-muted-foreground">
                    Upload your first document and StudyMirror will turn it into questions, feedback, and a progress view.
                  </p>
                  <Button asChild className="mt-6 rounded-2xl">
                    <Link to="/upload">Upload your first document</Link>
                  </Button>
                </div>
              ) : (
                <div className="mt-8 space-y-3">
                  {documents.map((document, index) => {
                    const statusMeta = getStatusMeta(document.processing_status);
                    const canOpen = document.processing_status === "completed";

                    return (
                      <motion.article
                        key={document.id}
                        initial={{ opacity: 0, y: 10 }}
                        animate={{ opacity: 1, y: 0 }}
                        transition={{ delay: index * 0.04 }}
                        className={`rounded-[1.5rem] border border-border/70 bg-background/70 p-5 transition ${
                          canOpen ? "cursor-pointer hover:bg-secondary" : ""
                        }`}
                        onClick={() => {
                          if (canOpen) navigate(`/study/${document.id}`);
                        }}
                      >
                        <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
                          <div className="flex min-w-0 items-start gap-4">
                            <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-secondary text-foreground">
                              {getFileIcon(document.file_type)}
                            </div>
                            <div className="min-w-0">
                              <div className="flex flex-wrap items-center gap-3">
                                <h3 className="truncate text-lg font-semibold">{document.title}</h3>
                                <span className={`rounded-full px-3 py-1 text-xs font-medium ${statusMeta.className}`}>
                                  {statusMeta.label}
                                </span>
                              </div>
                              <p className="mt-2 text-sm text-muted-foreground">
                                Added {new Date(document.created_at).toLocaleDateString()}
                              </p>
                            </div>
                          </div>
                          <Button
                            type="button"
                            variant={canOpen ? "default" : "outline"}
                            className="rounded-2xl"
                            onClick={(event) => {
                              event.stopPropagation();
                              navigate(canOpen ? `/study/${document.id}` : "/upload");
                            }}
                          >
                            {canOpen ? "Open session" : "View uploads"}
                          </Button>
                        </div>
                      </motion.article>
                    );
                  })}
                </div>
              )}
            </motion.section>

            <motion.section initial={{ opacity: 0, y: 18 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.12 }} className="surface rounded-[1.75rem] p-6">
              <div className="flex items-center justify-between gap-3">
                <div>
                  <h2 className="text-2xl font-semibold tracking-tight">Recent activity</h2>
                  <p className="mt-2 text-sm text-muted-foreground">The latest system updates across your uploaded material.</p>
                </div>
              </div>

              {recentAgentLogs.length === 0 ? (
                <div className="mt-8 rounded-[1.5rem] border border-dashed border-border/80 bg-background/60 p-6 text-sm text-muted-foreground">
                  Your recent uploads and sessions will appear here as soon as activity starts.
                </div>
              ) : (
                <div className="mt-8 space-y-3">
                  {recentAgentLogs.map((log, index) => (
                    <motion.div
                      key={`${log.agent_name}-${log.created_at}-${index}`}
                      initial={{ opacity: 0, y: 10 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={{ delay: index * 0.04 }}
                      className="rounded-[1.35rem] border border-border/70 bg-background/70 p-4"
                    >
                      <div className="flex items-center justify-between gap-3">
                        <span className="text-sm font-semibold">{log.agent_name}</span>
                        <span className="text-xs text-muted-foreground">
                          {new Date(log.created_at).toLocaleTimeString([], { hour: "numeric", minute: "2-digit" })}
                        </span>
                      </div>
                      <p className="mt-2 text-sm text-foreground">{log.action}</p>
                      {log.output_summary && <p className="mt-2 text-xs leading-5 text-muted-foreground">{log.output_summary}</p>}
                    </motion.div>
                  ))}
                </div>
              )}
            </motion.section>
          </div>
        </>
      )}
    </AppShell>
  );
};

export default Dashboard;
