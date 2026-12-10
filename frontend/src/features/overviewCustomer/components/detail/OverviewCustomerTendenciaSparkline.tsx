import { Line, LineChart } from "recharts";
import type { SignalTone } from "../signals";

const STROKE_BY_TONE: Record<SignalTone, string> = {
  success: "hsl(var(--primary))",
  danger: "hsl(var(--destructive))",
  // "estável" and any resting state use the muted neutral token — never a new hue.
  warning: "hsl(var(--muted-foreground))",
  neutral: "hsl(var(--muted-foreground))",
};

export type OverviewCustomerTendenciaSparklineProps = {
  series: number[];
  tone: SignalTone;
};

/**
 * Minimal 12-point sparkline for the tendência signal: a single recharts
 * <Line> with no axes, grid or tooltip, colored by the semantic tone. Renders
 * nothing when there are fewer than two points to connect.
 */
export function OverviewCustomerTendenciaSparkline({
  series,
  tone,
}: OverviewCustomerTendenciaSparklineProps) {
  if (series.length < 2) {
    return null;
  }

  const data = series.map((revenue, index) => ({ index, revenue }));

  return (
    <LineChart
      width={140}
      height={36}
      data={data}
      margin={{ top: 4, right: 2, bottom: 4, left: 2 }}
      role="img"
      aria-label="Evolução do faturamento nos últimos 12 meses"
    >
      <Line
        type="monotone"
        dataKey="revenue"
        stroke={STROKE_BY_TONE[tone]}
        strokeWidth={2}
        dot={false}
        isAnimationActive={false}
      />
    </LineChart>
  );
}
