import type { ReactNode } from "react";
import { cn } from "@/lib/utils";
import type { SignalTone } from "./signalTone";

export type SignalGadgetProps = {
  label: string;
  value: ReactNode;
  tone?: SignalTone;
  hint?: ReactNode;
  icon?: ReactNode;
  /** Render as a bordered card with a tone-colored left accent (seller report). */
  card?: boolean;
  /** Extra content rendered inside the card below the hint (e.g. a sparkline). */
  footer?: ReactNode;
  className?: string;
};

const TONE_VALUE_CLASS: Record<SignalTone, string> = {
  success: "text-primary",
  warning: "text-warning",
  danger: "text-destructive",
  // Resting, non-semantic value color — see DESIGN.md Semantic Status Rule.
  neutral: "text-foreground",
};

// Left accent for the card variant, matching the four-role semantic scale.
const TONE_BORDER_CLASS: Record<SignalTone, string> = {
  success: "border-l-primary",
  warning: "border-l-warning",
  danger: "border-l-destructive",
  neutral: "border-l-muted-foreground/50",
};

/**
 * A single named signal: a label, a value colored by semantic tone, and an
 * optional hint. Reused across the seller report (recência, margem, "N
 * parados", tendência, relevância). With `card`, it renders as a bordered tile
 * with a tone-colored left accent, as in the seller-report first fold.
 */
export function SignalGadget({
  label,
  value,
  tone = "neutral",
  hint,
  icon,
  card = false,
  footer,
  className,
}: SignalGadgetProps) {
  return (
    <div
      className={cn(
        "space-y-1",
        card && "rounded-lg border border-l-4 border-border bg-card p-3",
        card && TONE_BORDER_CLASS[tone],
        className,
      )}
    >
      <p className="flex items-center gap-1.5 text-xs font-medium uppercase tracking-wide text-muted-foreground">
        {icon ? <span className="shrink-0">{icon}</span> : null}
        <span>{label}</span>
      </p>
      <p
        className={cn(
          "text-xl font-semibold tabular-nums tracking-tight",
          TONE_VALUE_CLASS[tone],
        )}
      >
        {value}
      </p>
      {hint ? <p className="text-xs text-muted-foreground">{hint}</p> : null}
      {footer ? <div className="pt-1">{footer}</div> : null}
    </div>
  );
}
