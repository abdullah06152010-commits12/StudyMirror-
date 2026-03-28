import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { Loader2, ShieldCheck } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import type { Session } from "@supabase/supabase-js";
import BrandMark from "@/components/brand-mark";

interface ProtectedRouteProps {
  children: React.ReactNode;
}

const ProtectedRoute = ({ children }: ProtectedRouteProps) => {
  const [session, setSession] = useState<Session | null>(null);
  const [loading, setLoading] = useState(true);
  const navigate = useNavigate();

  useEffect(() => {
    const { data: { subscription } } = supabase.auth.onAuthStateChange((_, session) => {
      setSession(session);
      setLoading(false);
      if (!session) navigate("/auth");
    });

    supabase.auth.getSession().then(({ data: { session } }) => {
      setSession(session);
      setLoading(false);
      if (!session) navigate("/auth");
    });

    return () => subscription.unsubscribe();
  }, [navigate]);

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-app px-6">
        <div className="surface-strong w-full max-w-md rounded-[1.75rem] p-8 text-center">
          <BrandMark className="justify-center" />
          <div className="mt-8 inline-flex h-16 w-16 items-center justify-center rounded-full bg-primary/10 text-primary">
            <Loader2 className="h-7 w-7 animate-spin" />
          </div>
          <h1 className="mt-6 text-2xl font-semibold tracking-tight">Checking your session</h1>
          <p className="mt-3 text-sm leading-6 text-muted-foreground">
            We&apos;re confirming your access and preparing your study workspace.
          </p>
          <div className="mt-6 inline-flex items-center gap-2 rounded-full bg-secondary/70 px-3 py-1.5 text-xs font-medium text-muted-foreground">
            <ShieldCheck className="h-3.5 w-3.5" />
            Secure sign-in in progress
          </div>
        </div>
      </div>
    );
  }

  return session ? <>{children}</> : null;
};

export default ProtectedRoute;
