import { useEffect, useMemo, useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { motion } from "framer-motion";
import { ArrowLeft, Eye, EyeOff, Lock, Mail, ShieldCheck, Sparkles, User } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useToast } from "@/hooks/use-toast";
import { supabase } from "@/integrations/supabase/client";
import BrandMark from "@/components/brand-mark";
import ThemeToggle from "@/components/theme-toggle";
import { getErrorMessage } from "@/lib/errors";

const Auth = () => {
  const [searchParams, setSearchParams] = useSearchParams();
  const [isLogin, setIsLogin] = useState(searchParams.get("tab") !== "signup");
  const [isForgot, setIsForgot] = useState(false);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [displayName, setDisplayName] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const navigate = useNavigate();
  const { toast } = useToast();

  useEffect(() => {
    setIsLogin(searchParams.get("tab") !== "signup");
  }, [searchParams]);

  useEffect(() => {
    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, session) => {
      if (session) {
        navigate("/dashboard", { replace: true });
      }
    });

    void supabase.auth.getSession().then(({ data: { session } }) => {
      if (session) navigate("/dashboard", { replace: true });
    });

    return () => subscription.unsubscribe();
  }, [navigate]);

  const helperCopy = useMemo(() => {
    if (isForgot) {
      return {
        title: "Reset your password",
        subtitle: "We'll send you a secure recovery link so you can get back into your study workspace.",
        button: "Send reset link",
      };
    }

    if (isLogin) {
      return {
        title: "Welcome back",
        subtitle: "Pick up where you left off with your notes, knowledge map, and adaptive study sessions.",
        button: "Log in",
      };
    }

    return {
      title: "Create your account",
      subtitle: "Set up your StudyMirror workspace to turn notes into guided, trackable study sessions.",
      button: "Create account",
    };
  }, [isForgot, isLogin]);

  const setMode = (loginMode: boolean) => {
    setIsForgot(false);
    setIsLogin(loginMode);
    setSearchParams(loginMode ? {} : { tab: "signup" });
  };

  const handleAuth = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);

    try {
      if (isForgot) {
        const { error } = await supabase.auth.resetPasswordForEmail(email, {
          redirectTo: `${window.location.origin}/reset-password`,
        });
        if (error) throw error;
        toast({ title: "Check your email", description: "Password reset link sent." });
        setIsForgot(false);
      } else if (isLogin) {
        const { error } = await supabase.auth.signInWithPassword({ email, password });
        if (error) throw error;
      } else {
        const { error } = await supabase.auth.signUp({
          email,
          password,
          options: {
            emailRedirectTo: `${window.location.origin}/auth/callback`,
            data: { display_name: displayName },
          },
        });
        if (error) throw error;
        toast({
          title: "Check your email",
          description: "Confirmation link sent. After you verify, we'll take you straight into the app.",
        });
      }
    } catch (error: unknown) {
      toast({ title: "Error", description: getErrorMessage(error), variant: "destructive" });
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-app">
      <div className="container py-6">
        <div className="flex items-center justify-between gap-4">
          <Link to="/" className="focus-ring rounded-2xl">
            <BrandMark compact />
          </Link>
          <ThemeToggle />
        </div>

        <div className="grid min-h-[calc(100vh-7rem)] items-center gap-8 py-8 lg:grid-cols-[1.05fr_0.95fr]">
          <motion.section
            initial={{ opacity: 0, y: 24 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.55 }}
            className="hero-panel overflow-hidden p-8 md:p-12"
          >
            <div className="grid-pattern absolute inset-x-0 top-0 h-40 opacity-60" />
            <div className="relative space-y-8">
              <div className="eyebrow">
                <Sparkles className="h-3.5 w-3.5" />
                Study smarter with structure
              </div>
              <div className="space-y-4">
                <h1 className="max-w-xl text-4xl font-semibold tracking-tight md:text-5xl">
                  Turn scattered notes into a <span className="gradient-text">focused study system</span>.
                </h1>
                <p className="max-w-xl text-base leading-7 text-muted-foreground md:text-lg">
                  Upload material, study adaptively, and keep a clean view of what needs attention next.
                </p>
              </div>

              <div className="grid gap-4 md:grid-cols-3">
                {[
                  { label: "Faster start", value: "Minutes", detail: "from upload to first study session" },
                  { label: "Clear feedback", value: "Per answer", detail: "see explanations and hints immediately" },
                  { label: "Progress view", value: "Always on", detail: "track mastery without guesswork" },
                ].map((item) => (
                  <div key={item.label} className="surface-muted rounded-3xl p-4">
                    <p className="text-sm font-medium text-muted-foreground">{item.label}</p>
                    <p className="mt-2 text-2xl font-semibold tracking-tight">{item.value}</p>
                    <p className="mt-1 text-sm text-muted-foreground">{item.detail}</p>
                  </div>
                ))}
              </div>

              <div className="surface rounded-[1.5rem] p-5">
                <div className="flex items-start gap-4">
                  <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-primary/10 text-primary">
                    <ShieldCheck className="h-5 w-5" />
                  </div>
                  <div className="space-y-2">
                    <h2 className="text-lg font-semibold">A calmer, cleaner study flow</h2>
                    <p className="text-sm leading-6 text-muted-foreground">
                      Your dashboard, uploads, quiz flow, and progress views stay in sync so you can spend less time
                      navigating and more time learning.
                    </p>
                  </div>
                </div>
              </div>
            </div>
          </motion.section>

          <motion.section
            initial={{ opacity: 0, y: 24 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.08, duration: 0.55 }}
            className="surface-strong rounded-[1.75rem] p-7 md:p-8"
          >
            <div className="mb-8 flex items-center justify-between gap-3">
              <Link
                to="/"
                className="focus-ring inline-flex items-center gap-2 rounded-full bg-secondary/70 px-3 py-1.5 text-sm text-muted-foreground transition hover:text-foreground"
              >
                <ArrowLeft className="h-4 w-4" />
                Back
              </Link>
              {!isForgot && (
                <div className="surface-muted inline-flex rounded-full p-1">
                  <button
                    type="button"
                    className={`focus-ring rounded-full px-4 py-2 text-sm font-medium transition ${
                      isLogin ? "bg-background text-foreground shadow-sm" : "text-muted-foreground"
                    }`}
                    onClick={() => setMode(true)}
                  >
                    Log in
                  </button>
                  <button
                    type="button"
                    className={`focus-ring rounded-full px-4 py-2 text-sm font-medium transition ${
                      !isLogin ? "bg-background text-foreground shadow-sm" : "text-muted-foreground"
                    }`}
                    onClick={() => setMode(false)}
                  >
                    Sign up
                  </button>
                </div>
              )}
            </div>

            <div className="mb-8 space-y-3">
              <h2 className="text-3xl font-semibold tracking-tight">{helperCopy.title}</h2>
              <p className="text-sm leading-6 text-muted-foreground">{helperCopy.subtitle}</p>
            </div>

            <form onSubmit={handleAuth} className="space-y-5">
              {!isLogin && !isForgot && (
                <div className="space-y-2">
                  <Label htmlFor="name">Display name</Label>
                  <div className="relative">
                    <User className="pointer-events-none absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                    <Input
                      id="name"
                      value={displayName}
                      onChange={(e) => setDisplayName(e.target.value)}
                      placeholder="How should we address you?"
                      className="h-12 rounded-2xl border-border/80 bg-background/80 pl-11"
                    />
                  </div>
                </div>
              )}

              <div className="space-y-2">
                <Label htmlFor="email">Email address</Label>
                <div className="relative">
                  <Mail className="pointer-events-none absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                  <Input
                    id="email"
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="you@example.com"
                    className="h-12 rounded-2xl border-border/80 bg-background/80 pl-11"
                    required
                  />
                </div>
              </div>

              {!isForgot && (
                <div className="space-y-2">
                  <div className="flex items-center justify-between gap-3">
                    <Label htmlFor="password">Password</Label>
                    <button
                      type="button"
                      className="text-xs font-medium text-muted-foreground transition hover:text-foreground"
                      onClick={() => setShowPassword((current) => !current)}
                    >
                      {showPassword ? "Hide password" : "Show password"}
                    </button>
                  </div>
                  <div className="relative">
                    <Lock className="pointer-events-none absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                    <Input
                      id="password"
                      type={showPassword ? "text" : "password"}
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder="Minimum 6 characters"
                      className="h-12 rounded-2xl border-border/80 bg-background/80 pl-11 pr-12"
                      required
                      minLength={6}
                    />
                    <button
                      type="button"
                      className="absolute right-4 top-1/2 -translate-y-1/2 text-muted-foreground transition hover:text-foreground"
                      onClick={() => setShowPassword((current) => !current)}
                      aria-label={showPassword ? "Hide password" : "Show password"}
                    >
                      {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                    </button>
                  </div>
                </div>
              )}

              <Button type="submit" disabled={loading} className="h-12 w-full rounded-2xl text-sm font-semibold">
                {loading ? "Please wait..." : helperCopy.button}
              </Button>
            </form>

            <div className="mt-6 space-y-3 text-center text-sm text-muted-foreground">
              {!isForgot ? (
                <button
                  type="button"
                  onClick={() => setIsForgot(true)}
                  className="font-medium transition hover:text-foreground"
                >
                  Forgot your password?
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => setIsForgot(false)}
                  className="font-medium transition hover:text-foreground"
                >
                  Back to account access
                </button>
              )}
              {!isForgot && (
                <p>
                  {isLogin ? "New to StudyMirror?" : "Already have an account?"}{" "}
                  <button
                    type="button"
                    onClick={() => setMode(!isLogin)}
                    className="font-semibold text-foreground transition hover:text-primary"
                  >
                    {isLogin ? "Create your account" : "Log in instead"}
                  </button>
                </p>
              )}
            </div>
          </motion.section>
        </div>
      </div>
    </div>
  );
};

export default Auth;
