"use client";

import { Bar, BarChart, CartesianGrid, Legend, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { axis, RoundedBar } from "@/components/finance/charts";

type Row = { name: string; nitrogen: number; phosphorus: number; potassium: number };

function SoilTip({ active, payload, label }: { active?: boolean; payload?: { name?: string; value?: number; color?: string }[]; label?: string }) {
  if (!active || !payload?.length) return null;
  return (
    <div className="rounded-md border bg-popover px-3 py-2 text-xs shadow-md">
      <p className="mb-1 font-medium">{label}</p>
      {payload.map((p) => (
        <p key={p.name} className="flex items-center gap-2">
          <span className="inline-block size-2.5 rounded-sm" style={{ background: p.color }} />
          {p.name}: <span className="font-semibold">{p.value} kg/ha</span>
        </p>
      ))}
    </div>
  );
}

// N, P and K side by side for each field. All three are kg/ha, so one axis is honest.
export function SoilChart({ data }: { data: Row[] }) {
  const order = ["nitrogen", "phosphorus", "potassium"];
  return (
    <ResponsiveContainer width="100%" height={240}>
      <BarChart data={data} barGap={2} barCategoryGap="30%" margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
        <CartesianGrid vertical={false} stroke="var(--viz-grid)" />
        <XAxis dataKey="name" {...axis} tickLine={false} />
        <YAxis {...axis} tickLine={false} axisLine={false} width={40} />
        <Tooltip content={<SoilTip />} cursor={{ fill: "var(--viz-grid)", opacity: 0.4 }} />
        <Legend iconType="square" iconSize={10} wrapperStyle={{ fontSize: 12 }}
          itemSorter={(item) => order.indexOf(String(item.dataKey))}
          formatter={(value) => <span style={{ color: "var(--viz-text)" }}>{value}</span>} />
        <Bar dataKey="nitrogen" name="Nitrogen (N)" fill="var(--viz-n)" maxBarSize={24} shape={<RoundedBar />} />
        <Bar dataKey="phosphorus" name="Phosphorus (P)" fill="var(--viz-p)" maxBarSize={24} shape={<RoundedBar />} />
        <Bar dataKey="potassium" name="Potassium (K)" fill="var(--viz-k)" maxBarSize={24} shape={<RoundedBar />} />
      </BarChart>
    </ResponsiveContainer>
  );
}
