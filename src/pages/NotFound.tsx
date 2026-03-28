import { useEffect } from "react";
import { ArrowLeft, Home, Search } from "lucide-react";
import { Link, useLocation } from "react-router-dom";
import BrandMark from "@/components/brand-mark";
import ThemeToggle from "@/components/theme-toggle";

const NotFound = () => {
  const location = useLocation();

  useEffect(() => {
    console.error("404 Error: User attempted to access non-existent route:", location.pathname);
  }, [location.pathname]);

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
          <div className="hero-panel w-full max-w-3xl p-8 text-center md:p-12">
            <div className="mx-auto flex h-20 w-20 items-center justify-center rounded-full bg-primary/10 text-primary">
              <Search className="h-9 w-9" />
            </div>
            <p className="mt-6 text-sm font-semibold uppercase tracking-[0.18em] text-primary">404</p>
            <h1 className="mt-3 text-4xl font-semibold tracking-tight md:text-5xl">This page doesn&apos;t exist</h1>
            <p className="mx-auto mt-4 max-w-xl text-base leading-7 text-muted-foreground">
              The route <span className="font-medium text-foreground">{location.pathname}</span> could not be found.
              Head back to the landing page or return to your study dashboard.
            </p>

            <div className="mt-8 flex flex-col justify-center gap-3 sm:flex-row">
              <Link
                to="/"
                className="focus-ring inline-flex items-center justify-center gap-2 rounded-2xl bg-primary px-5 py-3 text-sm font-semibold text-primary-foreground transition hover:bg-primary/90"
              >
                <Home className="h-4 w-4" />
                Go home
              </Link>
              <Link
                to="/dashboard"
                className="focus-ring inline-flex items-center justify-center gap-2 rounded-2xl border border-border bg-background/80 px-5 py-3 text-sm font-semibold transition hover:bg-secondary"
              >
                <ArrowLeft className="h-4 w-4" />
                Back to dashboard
              </Link>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default NotFound;
