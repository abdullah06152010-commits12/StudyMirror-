import { useEffect } from "react";
import { motion } from "framer-motion";
import { Link, useNavigate } from "react-router-dom";
import {
  ArrowRight,
  BarChart3,
  BookOpen,
  Brain,
  CheckCircle2,
  Clock3,
  LayoutDashboard,
  Sparkles,
  Target,
  Upload,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import BrandMark from "@/components/brand-mark";
import ThemeToggle from "@/components/theme-toggle";
import { supabase } from "@/integrations/supabase/client";

const workflow = [
  {
    icon: Upload,
    title: "Upload your material",
    description: "Bring in PDFs, notes, images, or text files and turn them into structured study content.",
  },
  {
    icon: Brain,
    title: "Study with feedback",
    description: "Answer focused questions, get immediate explanations, and stay on the concepts that need work.",
  },
  {
    icon: BarChart3,
    title: "Track what improves",
    description: "Watch your knowledge map and session history reveal what is mastered and what needs another pass.",
  },
];

const productSignals = [
  { label: "Setup time", value: "Fast", detail: "Go from upload to first session without manual prep." },
  { label: "Feedback loop", value: "Instant", detail: "See clear explanations and guidance after each answer." },
  { label: "Progress view", value: "Visible", detail: "Spot weak areas without digging through raw data." },
];

const features = [
  {
    icon: LayoutDashboard,
    title: "A cleaner dashboard",
    description: "Start from the right next step instead of a noisy overview page.",
  },
  {
    icon: Target,
    title: "Adaptive study focus",
    description: "Prioritize the concepts that are weakest while keeping momentum on the rest.",
  },
  {
    icon: Clock3,
    title: "Less friction",
    description: "Move from upload, to session, to review with fewer clicks and clearer states.",
  },
  {
    icon: BookOpen,
    title: "Readable learning feedback",
    description: "Question prompts, answers, hints, and summaries are easier to scan and act on.",
  },
];

const Index = () => {
  const navigate = useNavigate();

  useEffect(() => {
    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, session) => {
      if (session) {
        navigate("/dashboard", { replace: true });
      }
    });

    void supabase.auth.getSession().then(({ data: { session } }) => {
      if (session) {
        navigate("/dashboard", { replace: true });
      }
    });

    return () => subscription.unsubscribe();
  }, [navigate]);

  return (
    <div className="min-h-screen bg-app">
      <header className="border-b soft-divider">
        <div className="container flex h-20 items-center justify-between gap-4">
          <Link to="/" className="focus-ring rounded-2xl">
            <BrandMark compact />
          </Link>
          <div className="flex items-center gap-3">
            <ThemeToggle />
            <Button variant="ghost" asChild className="rounded-2xl">
              <Link to="/auth">Log in</Link>
            </Button>
            <Button asChild className="rounded-2xl">
              <Link to="/auth?tab=signup">Get started</Link>
            </Button>
          </div>
        </div>
      </header>

      <main>
        <section className="container py-16 md:py-24">
          <div className="grid items-center gap-10 lg:grid-cols-[1.05fr_0.95fr]">
            <motion.div
              initial={{ opacity: 0, y: 24 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.6 }}
              className="space-y-8"
            >
              <div className="eyebrow">
                <Sparkles className="h-3.5 w-3.5" />
                Adaptive study workflows
              </div>
              <div className="space-y-5">
                <h1 className="max-w-3xl text-5xl font-semibold tracking-tight md:text-6xl lg:text-7xl">
                  StudyMirror helps you <span className="gradient-text">see what to study next</span>.
                </h1>
                <p className="max-w-2xl text-lg leading-8 text-muted-foreground">
                  Upload your notes, turn them into guided practice, and keep your progress readable from the first
                  session to the final review.
                </p>
              </div>

              <div className="flex flex-col gap-3 sm:flex-row">
                <Button asChild size="lg" className="rounded-2xl px-7">
                  <Link to="/auth?tab=signup">
                    Start studying smarter
                    <ArrowRight className="h-4 w-4" />
                  </Link>
                </Button>
                <Button asChild variant="outline" size="lg" className="rounded-2xl border-border/80 bg-background/80">
                  <Link to="/auth">See the dashboard flow</Link>
                </Button>
              </div>

              <div className="grid gap-4 sm:grid-cols-3">
                {productSignals.map((signal) => (
                  <div key={signal.label} className="surface rounded-[1.35rem] p-5">
                    <p className="text-sm font-medium text-muted-foreground">{signal.label}</p>
                    <p className="mt-2 text-2xl font-semibold tracking-tight">{signal.value}</p>
                    <p className="mt-2 text-sm leading-6 text-muted-foreground">{signal.detail}</p>
                  </div>
                ))}
              </div>
            </motion.div>

            <motion.div
              initial={{ opacity: 0, y: 24 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.08, duration: 0.6 }}
              className="hero-panel overflow-hidden p-6 md:p-8"
            >
              <div className="grid-pattern absolute inset-x-0 top-0 h-44 opacity-70" />
              <div className="relative space-y-5">
                <div className="flex items-center justify-between gap-3">
                  <div>
                    <p className="text-sm font-medium text-muted-foreground">Today&apos;s focus</p>
                    <h2 className="mt-1 text-2xl font-semibold tracking-tight">Cellular respiration review</h2>
                  </div>
                  <div className="rounded-full bg-primary/10 px-3 py-1 text-sm font-medium text-primary">
                    3 priorities
                  </div>
                </div>

                <div className="surface rounded-[1.5rem] p-5">
                  <div className="flex items-center justify-between gap-4">
                    <div>
                      <p className="text-sm font-medium text-muted-foreground">Session progress</p>
                      <p className="mt-1 text-3xl font-semibold tracking-tight">68%</p>
                    </div>
                    <div className="w-40">
                      <div className="h-2 rounded-full bg-secondary">
                        <div className="h-2 w-[68%] rounded-full bg-primary" />
                      </div>
                      <p className="mt-2 text-xs text-muted-foreground">8 of 12 questions completed</p>
                    </div>
                  </div>
                </div>

                <div className="grid gap-4 md:grid-cols-2">
                  <div className="surface rounded-[1.5rem] p-5">
                    <div className="flex items-center gap-3">
                      <div className="flex h-10 w-10 items-center justify-center rounded-2xl bg-amber-500/10 text-amber-600 dark:text-amber-300">
                        <Target className="h-5 w-5" />
                      </div>
                      <div>
                        <p className="text-sm font-medium text-muted-foreground">Needs attention</p>
                        <p className="text-lg font-semibold">ATP synthesis</p>
                      </div>
                    </div>
                    <p className="mt-4 text-sm leading-6 text-muted-foreground">
                      Surface the weakest concept first so the next study block starts with the right challenge.
                    </p>
                  </div>

                  <div className="surface rounded-[1.5rem] p-5">
                    <div className="flex items-center gap-3">
                      <div className="flex h-10 w-10 items-center justify-center rounded-2xl bg-emerald-500/10 text-emerald-600 dark:text-emerald-300">
                        <CheckCircle2 className="h-5 w-5" />
                      </div>
                      <div>
                        <p className="text-sm font-medium text-muted-foreground">Mastery snapshot</p>
                        <p className="text-lg font-semibold">Membrane transport</p>
                      </div>
                    </div>
                    <p className="mt-4 text-sm leading-6 text-muted-foreground">
                      Keep strong concepts visible without letting them crowd out what still needs improvement.
                    </p>
                  </div>
                </div>

                <div className="surface-muted rounded-[1.5rem] p-5">
                  <p className="text-sm font-medium text-muted-foreground">Why the UI feels better</p>
                  <ul className="mt-3 space-y-3 text-sm leading-6 text-foreground">
                    <li>Clear dashboard priorities instead of repeated feature marketing.</li>
                    <li>Cleaner study sessions with progress, question focus, and readable feedback.</li>
                    <li>Light and dark themes that keep contrast strong across the whole app.</li>
                  </ul>
                </div>
              </div>
            </motion.div>
          </div>
        </section>

        <section className="container py-8 md:py-12">
          <div className="grid gap-5 md:grid-cols-3">
            {workflow.map((item, index) => (
              <motion.article
                key={item.title}
                initial={{ opacity: 0, y: 20 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true, amount: 0.25 }}
                transition={{ delay: index * 0.08 }}
                className="surface rounded-[1.6rem] p-6"
              >
                <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-primary/10 text-primary">
                  <item.icon className="h-5 w-5" />
                </div>
                <h2 className="mt-6 text-2xl font-semibold tracking-tight">{item.title}</h2>
                <p className="mt-3 text-sm leading-7 text-muted-foreground">{item.description}</p>
              </motion.article>
            ))}
          </div>
        </section>

        <section className="container py-12 md:py-16">
          <div className="mb-8 max-w-2xl space-y-3">
            <div className="eyebrow">Product improvements</div>
            <h2 className="text-3xl font-semibold tracking-tight md:text-4xl">
              Designed to feel more like a polished product and less like a prototype.
            </h2>
            <p className="text-base leading-7 text-muted-foreground">
              The refreshed interface reduces repeated visual noise and makes each route easier to scan, navigate, and
              use on both desktop and mobile.
            </p>
          </div>

          <div className="grid gap-5 md:grid-cols-2">
            {features.map((feature, index) => (
              <motion.article
                key={feature.title}
                initial={{ opacity: 0, y: 20 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true, amount: 0.25 }}
                transition={{ delay: index * 0.06 }}
                className="surface rounded-[1.6rem] p-6"
              >
                <div className="flex items-start gap-4">
                  <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-primary/10 text-primary">
                    <feature.icon className="h-5 w-5" />
                  </div>
                  <div>
                    <h3 className="text-xl font-semibold tracking-tight">{feature.title}</h3>
                    <p className="mt-2 text-sm leading-7 text-muted-foreground">{feature.description}</p>
                  </div>
                </div>
              </motion.article>
            ))}
          </div>
        </section>

        <section className="container pb-20 pt-6">
          <div className="hero-panel p-8 text-center md:p-12">
            <div className="mx-auto max-w-2xl space-y-5">
              <div className="eyebrow">
                <Sparkles className="h-3.5 w-3.5" />
                Ready when you are
              </div>
              <h2 className="text-4xl font-semibold tracking-tight md:text-5xl">
                Start with one upload and keep the rest of your study flow organized.
              </h2>
              <p className="text-base leading-7 text-muted-foreground md:text-lg">
                StudyMirror keeps notes, sessions, and progress in one place so each study block starts with clarity.
              </p>
              <div className="flex flex-col justify-center gap-3 sm:flex-row">
                <Button asChild size="lg" className="rounded-2xl px-7">
                  <Link to="/auth?tab=signup">
                    Create your workspace
                    <ArrowRight className="h-4 w-4" />
                  </Link>
                </Button>
                <Button asChild size="lg" variant="outline" className="rounded-2xl border-border/80 bg-background/80">
                  <Link to="/auth">Sign in</Link>
                </Button>
              </div>
            </div>
          </div>
        </section>
      </main>
    </div>
  );
};

export default Index;
