import { useCallback, useEffect, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { BookOpen, Bot, Brain, type LucideIcon, Target, TrendingUp } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { cn } from "@/lib/utils";

interface AgentLog {
  id: string;
  agent_name: string;
  agent_role: string;
  action: string;
  output_summary: string;
  created_at: string;
}

const agentIcons: Record<string, LucideIcon> = {
  "Assessment Agent": Brain,
  "Curriculum Agent": Target,
  "Teaching Agent": BookOpen,
  "Progress Agent": TrendingUp,
  "Content Extractor": Bot,
};

const agentColorClasses: Record<string, string> = {
  "Assessment Agent": "bg-sky-500/10 text-sky-600 dark:text-sky-300",
  "Curriculum Agent": "bg-indigo-500/10 text-indigo-600 dark:text-indigo-300",
  "Teaching Agent": "bg-emerald-500/10 text-emerald-600 dark:text-emerald-300",
  "Progress Agent": "bg-amber-500/10 text-amber-700 dark:text-amber-300",
  "Content Extractor": "bg-cyan-500/10 text-cyan-700 dark:text-cyan-300",
};

interface AgentActivityPanelProps {
  documentId: string;
  className?: string;
  compact?: boolean;
}

const AgentActivityPanel = ({ documentId, className = "", compact = false }: AgentActivityPanelProps) => {
  const [logs, setLogs] = useState<AgentLog[]>([]);
  const [loading, setLoading] = useState(true);

  const loadLogs = useCallback(async () => {
    const { data } = await supabase
      .from("agent_logs")
      .select("*")
      .eq("document_id", documentId)
      .order("created_at", { ascending: false })
      .limit(compact ? 5 : 20);

    setLogs((data as AgentLog[]) || []);
    setLoading(false);
  }, [compact, documentId]);

  useEffect(() => {
    void loadLogs();

    const channel = supabase
      .channel(`agent-logs-${documentId}`)
      .on(
        "postgres_changes",
        {
          event: "INSERT",
          schema: "public",
          table: "agent_logs",
          filter: `document_id=eq.${documentId}`,
        },
        (payload) => {
          setLogs((previous) => [payload.new as AgentLog, ...previous].slice(0, compact ? 5 : 20));
        },
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [compact, documentId, loadLogs]);

  if (loading) {
    return (
      <div className={cn("surface rounded-[1.5rem] p-4", className)}>
        <div className="flex items-center gap-2 text-sm text-muted-foreground">
          <Bot className="h-4 w-4 animate-pulse text-primary" />
          Loading activity...
        </div>
      </div>
    );
  }

  if (logs.length === 0) return null;

  return (
    <div className={cn("surface rounded-[1.5rem] p-4", className)}>
      <div className="mb-4 flex items-center gap-2">
        <div className="flex h-9 w-9 items-center justify-center rounded-2xl bg-primary/10 text-primary">
          <Bot className="h-4 w-4" />
        </div>
        <div>
          <p className="text-sm font-semibold text-foreground">Activity feed</p>
          <p className="text-xs text-muted-foreground">Recent system updates for this document</p>
        </div>
        <span className="ml-auto inline-flex items-center gap-1 rounded-full bg-emerald-500/10 px-2.5 py-1 text-[11px] font-medium text-emerald-700 dark:text-emerald-300">
          <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
          Live
        </span>
      </div>

      <div className="space-y-3">
        <AnimatePresence initial={false}>
          {logs.map((log) => {
            const Icon = agentIcons[log.agent_name] || Bot;
            const iconTone = agentColorClasses[log.agent_name] || "bg-secondary text-foreground";

            return (
              <motion.div
                key={log.id}
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -8 }}
                className="rounded-[1.25rem] border border-border/70 bg-background/70 p-3"
              >
                <div className="flex items-start gap-3">
                  <div className={cn("mt-0.5 flex h-9 w-9 items-center justify-center rounded-2xl", iconTone)}>
                    <Icon className="h-4 w-4" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-sm font-semibold text-foreground">{log.agent_name}</span>
                      <span className="text-xs text-muted-foreground">
                        {new Date(log.created_at).toLocaleTimeString([], {
                          hour: "numeric",
                          minute: "2-digit",
                        })}
                      </span>
                    </div>
                    <p className="mt-1 text-sm text-foreground">{log.action}</p>
                    {!compact && log.output_summary && (
                      <p className="mt-2 text-xs leading-5 text-muted-foreground">{log.output_summary}</p>
                    )}
                  </div>
                </div>
              </motion.div>
            );
          })}
        </AnimatePresence>
      </div>
    </div>
  );
};

export default AgentActivityPanel;
