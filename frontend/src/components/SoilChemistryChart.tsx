import { LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer, BarChart, Bar } from "recharts";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";

export interface SoilData {
  pH_baseline?: number | null;
  pH_pos?: number | null;
  MO_baseline?: number | null;
  MO_pos?: number | null;
  P_baseline?: number | null;
  P_pos?: number | null;
  K_baseline?: number | null;
  K_pos?: number | null;
  Ca_baseline?: number | null;
  Ca_pos?: number | null;
  Mg_baseline?: number | null;
  Mg_pos?: number | null;
}

interface SoilChemistryChartProps {
  data?: SoilData | null;
}

const defaultData = [
  { indicador: "pH", baseline: 5.2, pos: 5.8 },
  { indicador: "MO%", baseline: 2.3, pos: 2.9 },
  { indicador: "P", baseline: 12, pos: 18 },
  { indicador: "K", baseline: 85, pos: 110 },
  { indicador: "Ca", baseline: 3.2, pos: 3.8 },
  { indicador: "Mg", baseline: 1.1, pos: 1.4 },
];

export const SoilChemistryChart = ({ data }: SoilChemistryChartProps) => {
  // Transform soil data to chart format
  const chartData = data ? [
    { indicador: "pH", baseline: data.pH_baseline ?? 0, pos: data.pH_pos ?? 0 },
    { indicador: "MO%", baseline: data.MO_baseline ?? 0, pos: data.MO_pos ?? 0 },
    { indicador: "P", baseline: data.P_baseline ?? 0, pos: data.P_pos ?? 0 },
    { indicador: "K", baseline: data.K_baseline ?? 0, pos: data.K_pos ?? 0 },
    { indicador: "Ca", baseline: data.Ca_baseline ?? 0, pos: data.Ca_pos ?? 0 },
    { indicador: "Mg", baseline: data.Mg_baseline ?? 0, pos: data.Mg_pos ?? 0 },
  ].filter(item => item.baseline > 0 || item.pos > 0) : defaultData;

  // If no data, show placeholder
  if (!data) {
    return (
      <div className="w-full h-80 flex items-center justify-center bg-muted/20 rounded-lg border border-border">
        <div className="text-center text-muted-foreground">
          <p className="text-lg font-medium">Dados de Solo Indisponíveis</p>
          <p className="text-sm mt-2">Adicione dados de análise de solo para visualizar o gráfico.</p>
        </div>
      </div>
    );
  }

  return (
    <div className="w-full h-80">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={chartData} margin={{ top: 20, right: 30, left: 20, bottom: 5 }}>
          <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
          <XAxis 
            dataKey="indicador" 
            stroke="hsl(var(--muted-foreground))"
            style={{ fontSize: "14px" }}
          />
          <YAxis 
            stroke="hsl(var(--muted-foreground))"
            style={{ fontSize: "14px" }}
          />
          <Tooltip 
            contentStyle={{ 
              backgroundColor: "hsl(var(--card))",
              border: "1px solid hsl(var(--border))",
              borderRadius: "8px"
            }}
          />
          <Legend />
          <Bar 
            dataKey="baseline" 
            fill="hsl(var(--muted-foreground))" 
            name="Baseline"
            radius={[4, 4, 0, 0]}
          />
          <Bar 
            dataKey="pos" 
            fill="hsl(var(--chart-2))" 
            name="Pós-Tratamento"
            radius={[4, 4, 0, 0]}
          />
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
};
