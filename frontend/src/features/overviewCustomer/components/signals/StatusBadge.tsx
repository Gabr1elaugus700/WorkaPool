import type { ReactNode } from "react";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";
import type { SignalTone } from "./signalTone";

export type StatusBadgeProps = {
  tone: SignalTone;
  children: ReactNode;
  className?: string;
};

type StatusBadgeStyle = {
  variant: "success" | "warning" | "destructive" | "outline";
  className?: string;
};

const TONE_STYLE: Record<SignalTone, StatusBadgeStyle> = {
  success: { variant: "success" },
  warning: { variant: "warning" },
  danger: { variant: "destructive" },
  // "Estável"/neutral stays muted — no fifth hue (DESIGN.md Semantic Status Rule).
  neutral: {
    variant: "outline",
    className: "border-muted-foreground/30 text-muted-foreground",
  },
};

/**
 * Semantic status badge supporting all four Semantic Status Rule states.
 * The four-state verdict logic that decides the tone/label lives in WOR-96;
 * this component only renders it.
 */
export function StatusBadge({ tone, children, className }: StatusBadgeProps) {
  const style = TONE_STYLE[tone];
  return (
    <Badge variant={style.variant} className={cn(style.className, className)}>
      {children}
    </Badge>
  );
}
