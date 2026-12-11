"use client";

import { useId } from "react";
import {
  Area,
  AreaChart,
  CartesianGrid,
  Cell,
  Legend,
  Line,
  LineChart,
  Pie,
  PieChart,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { CATEGORIES, rupees, rupeesShort } from "@/lib/finance";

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

// A dot on every season (>= 8px) so single seasons still show; bigger dot on hover.
const dot = { r: 4, strokeWidth: 2, stroke: "var(--card, #fff)" };
const activeDot = { r: 6, strokeWidth: 2, stroke: "var(--card, #fff)" };
const crosshair = { stroke: "var(--viz-text)", strokeDasharray: "3 3" };

// Income and expense per season as two lines. Expense is dashed, so the two differ by more than colour.
export function IncomeExpenseChart({ data }: { data: SeasonPoint[] }) {
  return (
    <ResponsiveContainer width="100%" height={260}>
      <LineChart data={data} margin={{ top: 8, right: 16, left: 0, bottom: 0 }}>
        <CartesianGrid vertical={false} stroke="var(--viz-grid)" />
        <XAxis dataKey="label" {...axis} tickLine={false} padding={{ left: 24, right: 24 }} />
        <YAxis {...axis} tickLine={false} axisLine={false} tickFormatter={rupeesShort} width={56} />
        <Tooltip content={<Tip />} cursor={crosshair} />
        <Legend iconType="plainline" iconSize={16} wrapperStyle={{ fontSize: 12 }}
          itemSorter={(item) => (item.dataKey === "income" ? 0 : 1)}
          formatter={(value) => <span style={{ color: "var(--viz-text)" }}>{value}</span>} />
        <Line type="monotone" dataKey="income" name="Income" stroke="var(--viz-income)" strokeWidth={2}
          dot={{ ...dot, fill: "var(--viz-income)" }} activeDot={{ ...activeDot, fill: "var(--viz-income)" }} />
        <Line type="monotone" dataKey="expense" name="Expense" stroke="var(--viz-expense)" strokeWidth={2}
          strokeDasharray="6 4" dot={{ ...dot, fill: "var(--viz-expense)" }} activeDot={{ ...activeDot, fill: "var(--viz-expense)" }} />
      </LineChart>
    </ResponsiveContainer>
  );
}

// Profit per season as one line with a soft fill down to ₹0; above the ₹0 line = profit, below = loss.
export function ProfitChart({ data }: { data: SeasonPoint[] }) {
  const id = useId().replace(/:/g, "");
  return (
    <ResponsiveContainer width="100%" height={220}>
      <AreaChart data={data} margin={{ top: 8, right: 16, left: 0, bottom: 0 }}>
        <defs>
          <linearGradient id={`profit-${id}`} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="var(--viz-profit)" stopOpacity={0.35} />
            <stop offset="100%" stopColor="var(--viz-profit)" stopOpacity={0.02} />
          </linearGradient>
        </defs>
        <CartesianGrid vertical={false} stroke="var(--viz-grid)" />
        <XAxis dataKey="label" {...axis} tickLine={false} padding={{ left: 24, right: 24 }} />
        <YAxis {...axis} tickLine={false} axisLine={false} tickFormatter={rupeesShort} width={56} />
        <ReferenceLine y={0} stroke="var(--viz-text)" strokeDasharray="4 4" />
        <Tooltip content={<Tip />} cursor={crosshair} />
        <Area type="monotone" dataKey="profit" name="Profit / loss" baseValue={0} stroke="var(--viz-profit)" strokeWidth={2}
          fill={`url(#profit-${id})`} dot={{ ...dot, fill: "var(--viz-profit)" }} activeDot={{ ...activeDot, fill: "var(--viz-profit)" }} />
      </AreaChart>
    </ResponsiveContainer>
  );
}

// Fixed colour per category (never by rank): the validated categorical palette's dark-mode steps; "Other" is grey.
const CATEGORY_COLORS: Record<string, string> = {
  seed: "#338ced", fertiliser: "#e76624", pesticide: "#00a888", labour: "#d28e05", irrigation: "#e24d8b",
  machinery: "#0aac23", land_rent: "#9887ef", transport: "#eb6263", other: "#8c8c8c",
};
const labelToKey = Object.fromEntries(Object.entries(CATEGORIES.expense).map(([k, v]) => [v, k]));

// "Where did the money go?": a donut for the share, with a list that names every slice and its amount.
export function CategoryChart({ data }: { data: { name: string; amount: number }[] }) {
  const sorted = [...data].sort((a, b) => b.amount - a.amount);
  const total = sorted.reduce((s, d) => s + d.amount, 0);
  const color = (name: string) => CATEGORY_COLORS[labelToKey[name] ?? "other"] ?? CATEGORY_COLORS.other;
  return (
    <div className="grid items-center gap-4 sm:grid-cols-[180px_1fr]">
      <div className="relative h-[180px]">
        <ResponsiveContainer width="100%" height="100%">
          <PieChart>
            <Tooltip content={<Tip />} />
            {/* 2px surface-coloured gaps between slices */}
            <Pie data={sorted} dataKey="amount" nameKey="name" innerRadius="62%" outerRadius="100%"
              stroke="var(--card, #fff)" strokeWidth={2} startAngle={90} endAngle={-270} isAnimationActive={false}>
              {sorted.map((d) => <Cell key={d.name} fill={color(d.name)} />)}
            </Pie>
          </PieChart>
        </ResponsiveContainer>
        <div className="pointer-events-none absolute inset-0 grid place-content-center text-center">
          <p className="text-xs text-muted-foreground">Spent</p>
          <p className="font-semibold">{rupeesShort(total)}</p>
        </div>
      </div>
      <ul className="grid gap-1.5 text-sm">
        {sorted.map((d) => (
          <li key={d.name} className="flex items-center gap-2">
            <span className="inline-block size-2.5 shrink-0 rounded-sm" style={{ background: color(d.name) }} />
            <span className="flex-1 truncate">{d.name}</span>
            <span className="text-muted-foreground">{Math.round((d.amount / total) * 100)}%</span>
            <span className="w-20 text-right font-medium">{rupees(d.amount)}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}
