import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { motion } from "framer-motion";
import { ArrowLeft, Eye, EyeOff, Lock, ShieldCheck } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useToast } from "@/hooks/use-toast";
import { supabase } from "@/integrations/supabase/client";
import BrandMark from "@/components/brand-mark";
import ThemeToggle from "@/components/theme-toggle";
import { getErrorMessage } from "@/lib/errors";

const ResetPassword = () => {
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const navigate = useNavigate();
  const { toast } = useToast();

  useEffect(() => {
    const hash = window.location.hash;
    if (!hash.includes("type=recovery")) {
      navigate("/auth");
    }
  }, [navigate]);

  const handleReset = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);

    try {
      const { error } = await supabase.auth.updateUser({ password });
      if (error) throw error;
      toast({ title: "Password updated", description: "You can now log in with your new password." });
      navigate("/dashboard");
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
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.5 }}
            className="hero-panel p-8 md:p-12"
          >
            <div className="space-y-6">
              <div className="eyebrow">Account security</div>
              <h1 className="max-w-lg text-4xl font-semibold tracking-tight md:text-5xl">
                Update your password and return to your <span className="gradient-text">study flow</span>.
              </h1>
              <p className="max-w-xl text-base leading-7 text-muted-foreground">
                Pick a strong new password and you&apos;ll be dropped back into your workspace immediately after the
                reset completes.
              </p>

              <div className="surface rounded-[1.5rem] p-5">
                <div className="flex items-start gap-4">
                  <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-primary/10 text-primary">
                    <ShieldCheck className="h-5 w-5" />
                  </div>
                  <div>
                    <h2 className="text-lg font-semibold">Keep access simple and secure</h2>
                    <p className="mt-2 text-sm leading-6 text-muted-foreground">
                      Use at least 6 characters. A longer password or passphrase makes account recovery less likely.
                    </p>
                  </div>
                </div>
              </div>
            </div>
          </motion.section>

          <motion.section
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.08, duration: 0.5 }}
            className="surface-strong rounded-[1.75rem] p-7 md:p-8"
          >
            <Link
              to="/auth"
              className="focus-ring inline-flex items-center gap-2 rounded-full bg-secondary/70 px-3 py-1.5 text-sm text-muted-foreground transition hover:text-foreground"
            >
              <ArrowLeft className="h-4 w-4" />
              Back to login
            </Link>

            <div className="mt-8 space-y-3">
              <h2 className="text-3xl font-semibold tracking-tight">Set a new password</h2>
              <p className="text-sm leading-6 text-muted-foreground">
                Once updated, you&apos;ll be able to continue studying with your new credentials.
              </p>
            </div>

            <form onSubmit={handleReset} className="mt-8 space-y-5">
              <div className="space-y-2">
                <div className="flex items-center justify-between gap-3">
                  <Label htmlFor="password">New password</Label>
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
                    placeholder="Choose a new password"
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

              <Button type="submit" disabled={loading} className="h-12 w-full rounded-2xl text-sm font-semibold">
                {loading ? "Updating password..." : "Update password"}
              </Button>
            </form>
          </motion.section>
        </div>
      </div>
    </div>
  );
};

export default ResetPassword;
