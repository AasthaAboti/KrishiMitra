"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { ProfitForecastPanel } from "@/components/profit-forecast";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { api, type Reason, type Recommendation } from "@/lib/api";
import { cropIcon, cropName } from "@/lib/crops";

function percent(p: number) {
  return p < 0.01 ? "<1%" : `${Math.round(p * 100)}%`;
}

function fmt(n: number) {
  return Number.isInteger(n) ? n : n.toFixed(1);
}

// One "why" line: the farmer's value, whether it helped, and the crop's usual range.
function ReasonRow({ reason, crop, maxImpact }: { reason: Reason; crop: string; maxImpact: number }) {
  const helps = reason.impact >= 0;
  const width = Math.max(6, (Math.abs(reason.impact) / maxImpact) * 100);
  const unit = reason.unit ? ` ${reason.unit}` : "";
  return (
    <li className="grid gap-1">
      <div className="flex items-center justify-between gap-2 text-sm">
        <span>
          <span className={helps ? "text-primary" : "text-destructive"}>{helps ? "▲" : "▼"}</span>{" "}
          <span className="font-medium">{reason.label}</span> {fmt(reason.value)}
          {unit}
        </span>
        <span className="text-xs text-muted-foreground">
          {cropName(crop)} usually: {fmt(reason.typical_low)}–{fmt(reason.typical_high)}
          {unit}
        </span>
      </div>
      <div className="h-1.5 w-full rounded bg-muted">
        <div
          className={`h-1.5 rounded ${helps ? "bg-primary" : "bg-destructive"}`}
          style={{ width: `${width}%` }}
        />
      </div>
    </li>
  );
}

export function RecommendationList({
  fieldId,
  data,
  chosen,
}: {
  fieldId: number;
  data: Recommendation;
  chosen: string | null;
}) {
  const router = useRouter();
  const [current, setCurrent] = useState(chosen);
  const [saving, setSaving] = useState<string | null>(null);

  async function choose(crop: string | null) {
    setSaving(crop ?? "clear");
    try {
      await api(`/fields/${fieldId}/crop`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ crop }),
      });
      setCurrent(crop);
      router.refresh();
    } finally {
      setSaving(null);
    }
  }

  return (
    <div className="flex flex-col gap-4">
      {data.crops.map((c, rank) => {
        const maxImpact = Math.max(...c.reasons.map((r) => Math.abs(r.impact)), 1e-9);
        const isChosen = current === c.crop;
        return (
          <Card key={c.crop} className={isChosen ? "ring-2 ring-primary" : ""}>
            <CardHeader>
              <CardTitle className="flex flex-wrap items-center justify-between gap-3">
                <span className="flex items-center gap-3 text-xl">
                  <span aria-hidden className="text-3xl">
                    {cropIcon(c.crop)}
                  </span>
                  <span>
                    <span className="text-muted-foreground">#{rank + 1}</span> {cropName(c.crop)}
                  </span>
                </span>
                <Badge className={rank === 0 ? "bg-primary text-primary-foreground" : ""} variant={rank === 0 ? "default" : "secondary"}>
                  {percent(c.confidence)} match
                </Badge>
              </CardTitle>
            </CardHeader>
            <CardContent className="flex flex-col gap-4">
              <ProfitForecastPanel forecast={c.profit} />
              <div>
                <p className="mb-2 text-sm font-medium">Why:</p>
                <ul className="flex flex-col gap-3">
                  {c.reasons.map((r) => (
                    <ReasonRow key={r.feature} reason={r} crop={c.crop} maxImpact={maxImpact} />
                  ))}
                </ul>
              </div>
              {isChosen ? (
                <div className="flex items-center gap-3">
                  <Badge className="bg-primary text-primary-foreground">✓ Your crop</Badge>
                  <Button variant="ghost" size="sm" disabled={!!saving} onClick={() => choose(null)}>
                    Undo
                  </Button>
                </div>
              ) : (
                <div>
                  <Button variant={rank === 0 ? "default" : "outline"} disabled={!!saving} onClick={() => choose(c.crop)}>
                    {saving === c.crop ? "Saving…" : `Grow ${cropName(c.crop)}`}
                  </Button>
                </div>
              )}
            </CardContent>
          </Card>
        );
      })}
    </div>
  );
}
