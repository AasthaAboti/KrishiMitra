"use client";

import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { rupees, rupeesShort } from "@/lib/finance";

export const axis = { stroke: "var(--viz-grid)", tick: { fill: "var(--viz-text)", fontSize: 12 } };

type TipRow = { name?: string | number; value?: number | string; color?: string };

// One tooltip look for every chart: label on top, then a coloured key + value per series.
export function Tip({ active, payload, label }: { active?: boolean; payload?: TipRow[]; label?: string }) {
  if (!active || !payload?.length) return null;
  return (
    <div className="rounded-md border bg-popover px-3 py-2 text-xs shadow-md">
      <p className="mb-1 font-medium text-foreground">{label}</p>
      {payload.map((p) => (
        <p key={String(p.name)} className="flex items-center gap-2 text-foreground">
          <span className="inline-block size-2.5 rounded-sm" style={{ background: p.color }} />
          {p.name}: <span className="font-semibold">{rupees(Number(p.value))}</span>
        </p>
      ))}
    </div>
  );
}

// Bar with a 4px rounded end on the data side only (top for gains, bottom for losses).
export function RoundedBar(props: { x?: number; y?: number; width?: number; height?: number; fill?: string; value?: number | number[] }) {
  const { x = 0, width = 0, fill } = props;
  const top = Math.min(props.y ?? 0, (props.y ?? 0) + (props.height ?? 0));
  const h = Math.abs(props.height ?? 0);
  if (h < 1 || width < 1) return null;
  const value = Array.isArray(props.value) ? props.value[1] - props.value[0] : props.value ?? 0;
  const r = Math.min(4, h, width / 2);
  const path =
    value >= 0
      ? `M${x},${top + h} V${top + r} Q${x},${top} ${x + r},${top} H${x + width - r} Q${x + width},${top} ${x + width},${top + r} V${top + h} Z`
      : `M${x},${top} V${top + h - r} Q${x},${top + h} ${x + r},${top + h} H${x + width - r} Q${x + width},${top + h} ${x + width},${top + h - r} V${top} Z`;
  return <path d={path} fill={fill} />;
}

type SeasonPoint = { label: string; income: number; expense: number; profit: number };

export function IncomeExpenseChart({ data }: { data: SeasonPoint[] }) {
  return (
    <ResponsiveContainer width="100%" height={260}>
      <BarChart data={data} barGap={2} barCategoryGap="30%" margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
        <CartesianGrid vertical={false} stroke="var(--viz-grid)" />
        <XAxis dataKey="label" {...axis} tickLine={false} />
        <YAxis {...axis} tickLine={false} axisLine={false} tickFormatter={rupeesShort} width={56} />
        <Tooltip content={<Tip />} cursor={{ fill: "var(--viz-grid)", opacity: 0.4 }} />
        {/* Keep legend in bar order (income, then expense), not alphabetical. */}
        <Legend iconType="square" iconSize={10} wrapperStyle={{ fontSize: 12 }}
          itemSorter={(item) => (item.dataKey === "income" ? 0 : 1)}
          formatter={(value) => <span style={{ color: "var(--viz-text)" }}>{value}</span>} />
        <Bar dataKey="income" name="Income" fill="var(--viz-income)" maxBarSize={28} shape={<RoundedBar />} />
        <Bar dataKey="expense" name="Expense" fill="var(--viz-expense)" maxBarSize={28} shape={<RoundedBar />} />
      </BarChart>
    </ResponsiveContainer>
  );
}

export function ProfitChart({ data }: { data: SeasonPoint[] }) {
  return (
    <ResponsiveContainer width="100%" height={220}>
      <BarChart data={data} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
        <CartesianGrid vertical={false} stroke="var(--viz-grid)" />
        <XAxis dataKey="label" {...axis} tickLine={false} />
        <YAxis {...axis} tickLine={false} axisLine={false} tickFormatter={rupeesShort} width={56} />
        <ReferenceLine y={0} stroke="var(--viz-text)" />
        <Tooltip content={<Tip />} cursor={{ fill: "var(--viz-grid)", opacity: 0.4 }} />
        <Bar dataKey="profit" name="Profit / loss" maxBarSize={36} shape={<RoundedBar />}>
          {data.map((d) => (
            <Cell key={d.label} fill={d.profit >= 0 ? "var(--viz-profit)" : "var(--viz-loss)"} />
          ))}
        </Bar>
      </BarChart>
    </ResponsiveContainer>
  );
}

// Horizontal bars, biggest first: "where did the money go?" One series, so no legend.
export function CategoryChart({ data }: { data: { name: string; amount: number }[] }) {
  const sorted = [...data].sort((a, b) => b.amount - a.amount);
  return (
    <ResponsiveContainer width="100%" height={Math.max(120, sorted.length * 34 + 24)}>
      <BarChart data={sorted} layout="vertical" barCategoryGap={6} margin={{ top: 0, right: 16, left: 0, bottom: 0 }}>
        <CartesianGrid horizontal={false} stroke="var(--viz-grid)" />
        <XAxis type="number" {...axis} tickLine={false} tickFormatter={rupeesShort} />
        <YAxis type="category" dataKey="name" {...axis} tickLine={false} axisLine={false} width={130} />
        <Tooltip content={<Tip />} cursor={{ fill: "var(--viz-grid)", opacity: 0.4 }} />
        <Bar dataKey="amount" name="Spent" fill="var(--viz-expense)" maxBarSize={22} radius={[0, 4, 4, 0]} />
      </BarChart>
    </ResponsiveContainer>
  );
}
