import type { ReactNode } from "react";
import { ArrowLeft } from "lucide-react";
import { Link } from "react-router-dom";
import BrandMark from "@/components/brand-mark";
import ThemeToggle from "@/components/theme-toggle";
import { cn } from "@/lib/utils";

interface AppShellProps {
  title: string;
  description: string;
  children: ReactNode;
  actions?: ReactNode;
  backHref?: string;
  backLabel?: string;
  contentClassName?: string;
}

export default function AppShell({
  title,
  description,
  children,
  actions,
  backHref,
  backLabel = "Back",
  contentClassName,
}: AppShellProps) {
  return (
    <div className="min-h-screen bg-app">
      <div className="border-b soft-divider">
        <div className="container flex h-20 items-center justify-between gap-4">
          <Link to="/dashboard" className="focus-ring rounded-2xl">
            <BrandMark compact />
          </Link>
          <div className="flex items-center gap-3">
            {actions}
            <ThemeToggle />
          </div>
        </div>
      </div>

      <main className="container py-8 md:py-10">
        <div className="mb-8 flex flex-col gap-5 md:flex-row md:items-end md:justify-between">
          <div className="max-w-3xl space-y-3">
            {backHref && (
              <Link
                to={backHref}
                className="focus-ring inline-flex items-center gap-2 rounded-full bg-secondary/70 px-3 py-1.5 text-sm text-muted-foreground transition hover:text-foreground"
              >
                <ArrowLeft className="h-4 w-4" />
                {backLabel}
              </Link>
            )}
            <div>
              <h1 className="text-3xl font-semibold tracking-tight md:text-4xl">{title}</h1>
              <p className="mt-3 max-w-2xl text-base leading-7 text-muted-foreground">{description}</p>
            </div>
          </div>
        </div>

        <div className={cn("space-y-8", contentClassName)}>{children}</div>
      </main>
    </div>
  );
}
