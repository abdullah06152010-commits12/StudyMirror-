import { useEffect, useMemo, useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { Loader2, ShieldCheck } from "lucide-react";
import { Button } from "@/components/ui/button";
import BrandMark from "@/components/brand-mark";
import ThemeToggle from "@/components/theme-toggle";
import { supabase } from "@/integrations/supabase/client";

const CALLBACK_TIMEOUT_MS = 10000;

const AuthCallback = () => {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const [timedOut, setTimedOut] = useState(false);

  const errorDescription = useMemo(
    () => searchParams.get("error_description") || searchParams.get("error"),
    [searchParams],
  );

  useEffect(() => {
    if (errorDescription) {
      setTimedOut(true);
      return;
    }

    let isActive = true;
    const timeout = window.setTimeout(() => {
      if (isActive) {
        setTimedOut(true);
      }
    }, CALLBACK_TIMEOUT_MS);

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, session) => {
      if (!isActive) return;

      if (session) {
        window.clearTimeout(timeout);
        navigate("/dashboard", { replace: true });
      }
    });

    void supabase.auth.getSession().then(({ data: { session } }) => {
      if (!isActive) return;

      if (session) {
        window.clearTimeout(timeout);
        navigate("/dashboard", { replace: true });
      }
    });

    return () => {
      isActive = false;
      window.clearTimeout(timeout);
      subscription.unsubscribe();
    };
  }, [errorDescription, navigate]);

  return (
    <div className="min-h-screen bg-app">
      <div className="container py-6">
        <div className="flex items-center justify-between gap-4">
          <Link to="/" className="focus-ring rounded-2xl">
            <BrandMark compact />
          </Link>
          <ThemeToggle />
        </div>

        <div className="flex min-h-[calc(100vh-7rem)] items-center justify-center py-10">
          <div className="surface-strong w-full max-w-xl rounded-[1.75rem] p-8 text-center md:p-10">
            <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-primary/10 text-primary">
              {timedOut ? <ShieldCheck className="h-7 w-7" /> : <Loader2 className="h-7 w-7 animate-spin" />}
            </div>

            <h1 className="mt-6 text-3xl font-semibold tracking-tight">
              {timedOut ? "Verification needs one more step" : "Confirming your email"}
            </h1>

            <p className="mx-auto mt-4 max-w-lg text-sm leading-7 text-muted-foreground">
              {errorDescription
                ? `The verification link returned an error: ${errorDescription}`
                : timedOut
                  ? "Your email may already be verified. Use the button below to log in and continue into the app."
                  : "Please wait while we finish your email confirmation and sign you into StudyMirror."}
            </p>

            {timedOut && (
              <div className="mt-8 flex flex-col justify-center gap-3 sm:flex-row">
                <Button asChild className="rounded-2xl">
                  <Link to="/auth">Go to login</Link>
                </Button>
                <Button asChild variant="outline" className="rounded-2xl border-border/80 bg-background/80">
                  <Link to="/">Back to home</Link>
                </Button>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

export default AuthCallback;
