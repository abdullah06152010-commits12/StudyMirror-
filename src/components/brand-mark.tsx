import { Sparkles } from "lucide-react";
import { cn } from "@/lib/utils";

interface BrandMarkProps {
  className?: string;
  compact?: boolean;
}

export default function BrandMark({ className, compact = false }: BrandMarkProps) {
  return (
    <div className={cn("flex items-center gap-3", className)}>
      <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-primary text-primary-foreground shadow-lg shadow-primary/20">
        <Sparkles className="h-5 w-5" />
      </div>
      <div className="min-w-0">
        <p className="font-display text-lg font-semibold leading-none tracking-tight text-foreground">
          StudyMirror
        </p>
        {!compact && <p className="mt-1 text-sm text-muted-foreground">Adaptive study workflows for focused learning</p>}
      </div>
    </div>
  );
}
