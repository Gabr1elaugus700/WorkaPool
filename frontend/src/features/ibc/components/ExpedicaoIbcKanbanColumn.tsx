import type { ReactNode } from "react";
import { cn } from "@/lib/utils";
import { expedicaoIbcStationTone, type ExpedicaoIbcSection } from "../utils/expedicaoIbcSections";

type Props = {
  section: ExpedicaoIbcSection;
  title: string;
  count: number;
  loading: boolean;
  errorMessage: string | null;
  emptyTitle: string;
  emptyNext: string;
  children?: ReactNode;
};

export default function ExpedicaoIbcKanbanColumn({
  section,
  title,
  count,
  loading,
  errorMessage,
  emptyTitle,
  emptyNext,
  children,
}: Props) {
  const tone = expedicaoIbcStationTone[section];
  const vazia = !loading && errorMessage == null && count === 0;

  return (
    <section aria-label={title} className="flex min-w-0 flex-col gap-3">
      <header className={cn("flex items-center justify-between gap-2 border-b-2 pb-2", tone.borderClass)}>
        <h2 className="text-sm font-semibold text-foreground">{title}</h2>
        <span
          className={cn(
            "inline-flex h-5 min-w-5 items-center justify-center rounded-full px-1.5 text-xs font-bold tabular-nums",
            tone.badgeClass,
          )}
        >
          {count}
        </span>
      </header>
      {loading ? <p className="text-sm text-muted-foreground">Carregando…</p> : null}
      {errorMessage ? <p className="text-sm text-destructive">{errorMessage}</p> : null}
      {vazia ? (
        <div>
          <p className="text-sm font-medium text-foreground">{emptyTitle}</p>
          <p className="mt-1 text-sm text-muted-foreground">{emptyNext}</p>
        </div>
      ) : null}
      {children ? <div className="flex flex-col gap-3">{children}</div> : null}
    </section>
  );
}
