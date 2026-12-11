"use client";

import { useId } from "react";
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { axis, RoundedBar } from "@/components/finance/charts";

type Row = { name: string; nitrogen: number; phosphorus: number; potassium: number };

const SERIES = [
  { key: "nitrogen", name: "Nitrogen (N)", color: "var(--viz-n)" },
  { key: "phosphorus", name: "Phosphorus (P)", color: "var(--viz-p)" },
  { key: "potassium", name: "Potassium (K)", color: "var(--viz-k)" },
] as const;

function SoilTip({ active, payload, label }: { active?: boolean; payload?: { dataKey?: string; value?: number }[]; label?: string }) {
  if (!active || !payload?.length) return null;
  return (
    <div className="rounded-md border bg-popover px-3 py-2 text-xs shadow-md">
      <p className="mb-1 font-medium">{label}</p>
      {SERIES.map((s) => {
        const v = payload.find((p) => p.dataKey === s.key)?.value;
        return (
          <p key={s.key} className="flex items-center gap-2">
            <span className="inline-block size-2.5 rounded-sm" style={{ background: s.color }} />
            {s.name}: <span className="font-semibold">{v} kg/ha</span>
          </p>
        );
      })}
    </div>
  );
}

// N, P and K side by side for each field. All three are kg/ha, so one axis is honest.
export function SoilChart({ data }: { data: Row[] }) {
  const id = useId().replace(/:/g, "");
  return (
    <div>
      <ResponsiveContainer width="100%" height={230}>
        <BarChart data={data} barGap={2} barCategoryGap="30%" margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
          {/* Each bar glows: full colour at the top, fading a little towards the base. */}
          <defs>
            {SERIES.map((s) => (
              <linearGradient key={s.key} id={`${id}-${s.key}`} x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor={s.color} stopOpacity={1} />
                <stop offset="100%" stopColor={s.color} stopOpacity={0.7} />
              </linearGradient>
            ))}
          </defs>
          <CartesianGrid vertical={false} stroke="var(--viz-grid)" />
          <XAxis dataKey="name" {...axis} tickLine={false} />
          <YAxis {...axis} tickLine={false} axisLine={false} width={40} />
          <Tooltip content={<SoilTip />} cursor={{ fill: "var(--viz-grid)", opacity: 0.4 }} />
          {SERIES.map((s) => (
            <Bar key={s.key} dataKey={s.key} name={s.name} fill={`url(#${id}-${s.key})`} maxBarSize={26} shape={<RoundedBar />} />
          ))}
        </BarChart>
      </ResponsiveContainer>
      {/* Legend as plain HTML, so the swatches show the solid colour. */}
      <ul className="mt-1 flex flex-wrap justify-center gap-x-4 gap-y-1 text-xs text-muted-foreground">
        {SERIES.map((s) => (
          <li key={s.key} className="flex items-center gap-1.5">
            <span className="inline-block size-2.5 rounded-sm" style={{ background: s.color }} />
            {s.name}
          </li>
        ))}
      </ul>
    </div>
  );
}
