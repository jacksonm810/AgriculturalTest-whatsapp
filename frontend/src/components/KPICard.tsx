import { Card, CardContent } from "@/components/ui/card";
import { TrendingUp, TrendingDown, Minus } from "lucide-react";
import { cn } from "@/lib/utils";

interface KPICardProps {
  label: string;
  value: number;
  unit?: string;
  delta?: number;
  deltaPct?: number;
  confidence?: { low: number; high: number };
  comparison?: { value: number; label: string };
}

export const KPICard = ({ label, value, unit, delta, deltaPct, confidence, comparison }: KPICardProps) => {
  const isPositive = delta ? delta > 0 : null;
  const isNeutral = delta === 0;

  return (
    <Card className="card-subtle">
      <CardContent className="pt-6">
        <p className="text-sm text-muted-foreground mb-2">{label}</p>
        <div className="flex items-baseline gap-2 mb-3">
          <span className="text-3xl font-bold text-foreground">
            {value.toLocaleString("pt-BR", { maximumFractionDigits: 0 })}
          </span>
          {unit && <span className="text-sm text-muted-foreground">{unit}</span>}
        </div>

        {delta !== undefined && (
          <div className="flex items-center gap-2">
            {isNeutral ? (
              <Minus className="w-4 h-4 text-muted-foreground" />
            ) : isPositive ? (
              <TrendingUp className="w-4 h-4 text-primary" />
            ) : (
              <TrendingDown className="w-4 h-4 text-muted-foreground" />
            )}
            <span className={cn(
              "text-sm font-medium",
              isPositive ? "text-primary" : "text-muted-foreground"
            )}>
              {delta > 0 ? "+" : ""}{delta.toLocaleString("pt-BR", { maximumFractionDigits: 1 })} {unit}
              {deltaPct !== undefined && ` (${deltaPct > 0 ? "+" : ""}${deltaPct.toFixed(1)}%)`}
            </span>
          </div>
        )}

        {confidence && (
          <div className="mt-2 text-xs text-muted-foreground">
            IC 95%: {confidence.low}-{confidence.high} {unit}
          </div>
        )}

        {comparison && (
          <div className="mt-2 text-sm text-muted-foreground">
            {comparison.label}: {comparison.value.toLocaleString("pt-BR")} {unit}
          </div>
        )}
      </CardContent>
    </Card>
  );
};
