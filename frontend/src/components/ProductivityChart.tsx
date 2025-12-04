import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer } from "recharts";

interface ProductivityChartProps {
  tratamento: number;
  controle: number;
}

export const ProductivityChart = ({ tratamento, controle }: ProductivityChartProps) => {
  const data = [
    {
      name: "Controle",
      produtividade: controle,
    },
    {
      name: "Tratamento",
      produtividade: tratamento,
    },
  ];

  return (
    <div className="w-full h-80">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={data} margin={{ top: 20, right: 30, left: 20, bottom: 5 }}>
          <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
          <XAxis 
            dataKey="name" 
            stroke="hsl(var(--muted-foreground))"
            style={{ fontSize: "14px" }}
          />
          <YAxis 
            stroke="hsl(var(--muted-foreground))"
            style={{ fontSize: "14px" }}
            label={{ value: "kg/ha", angle: -90, position: "insideLeft" }}
          />
          <Tooltip 
            contentStyle={{ 
              backgroundColor: "hsl(var(--card))",
              border: "1px solid hsl(var(--border))",
              borderRadius: "8px"
            }}
            formatter={(value: number) => [
              `${value.toLocaleString("pt-BR")} kg/ha`,
              "Produtividade"
            ]}
          />
          <Legend />
          <Bar 
            dataKey="produtividade" 
            fill="hsl(var(--chart-1))"
            radius={[8, 8, 0, 0]}
            name="Produtividade"
          />
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
};
