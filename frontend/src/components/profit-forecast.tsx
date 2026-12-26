"use client";

import { useId, useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import type { ProfitForecast } from "@/lib/api";
import { rupees, shortDate } from "@/lib/finance";

const BAD_YEAR = 0.8; // harvest and price both 20% lower
const HIGH_PRICE = 1.5; // warn when the mandi price is this many times the support price

// "" or a bad number means "not filled in"; 0 is a real answer.
function toNumber(text: string): number | null {
  const n = Number(text);
  return text.trim() === "" || !Number.isFinite(n) || n < 0 ? null : n;
}

const toText = (n: number | null) => (n === null ? "" : String(n));

function priceSource(f: ProfitForecast): string {
  if (f.price_from === "MSP") return "government support price (no mandi price yet)";
  return `mandi price in ${f.price_from}${f.price_date ? `, week to ${shortDate(f.price_date)}` : ""}`;
}

// Expected profit for the whole field: harvest × price − cost. The farmer can change all three.
export function ProfitForecastPanel({ forecast: f }: { forecast: ProfitForecast }) {
  const id = useId();
  const [harvest, setHarvest] = useState(toText(f.harvest_q));
  const [price, setPrice] = useState(toText(f.price));
  const [cost, setCost] = useState(toText(f.cost));
  const [editing, setEditing] = useState(false);

  const [q, p, c] = [toNumber(harvest), toNumber(price), toNumber(cost)];
  const sales = q !== null && p !== null ? q * p : null;
  const profit = sales !== null && c !== null ? Math.round(sales - c) : null;
  const badYear = sales !== null && c !== null ? Math.round(sales * BAD_YEAR * BAD_YEAR - c) : null;
  const priceIsOurs = price === toText(f.price) && f.price !== null;

  const inputs = [
    { key: "harvest", label: "Harvest (quintals)", value: harvest, set: setHarvest },
    { key: "price", label: "Price (₹ per quintal)", value: price, set: setPrice },
    { key: "cost", label: "Total cost (₹)", value: cost, set: setCost },
  ];

  return (
    <section className="flex flex-col gap-3 rounded-xl bg-secondary/60 p-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div aria-live="polite">
          {profit !== null ? (
            <>
              <p className="text-sm text-muted-foreground">
                Expected {profit >= 0 ? "profit" : "loss"} from this field ({f.area_ha} ha)
              </p>
              <p className={`text-2xl font-semibold ${profit >= 0 ? "text-primary" : "text-destructive"}`}>{rupees(profit)}</p>
            </>
          ) : sales !== null ? (
            <>
              <p className="text-sm text-muted-foreground">Expected sales from this field ({f.area_ha} ha), before costs</p>
              <p className="text-2xl font-semibold">{rupees(Math.round(sales))}</p>
            </>
          ) : (
            <p className="text-sm text-muted-foreground">
              There are no reliable national figures for this crop. Add your own numbers to see the profit.
            </p>
          )}
        </div>
        {badYear !== null && (
          <div className="sm:text-right">
            <p className="text-sm text-muted-foreground">In a bad year</p>
            <p className={`font-semibold ${badYear >= 0 ? "" : "text-destructive"}`}>{rupees(badYear)}</p>
            <p className="text-xs text-muted-foreground">harvest and price 20% lower</p>
          </div>
        )}
      </div>

      {q !== null && p !== null && (
        <p className="text-sm">
          {q.toLocaleString("en-IN")} quintals × {rupees(p)}
          {c !== null && <> − {rupees(c)} cost</>}
          {priceIsOurs && <span className="block text-xs text-muted-foreground">Price: {priceSource(f)}</span>}
        </p>
      )}
      {priceIsOurs && f.msp !== null && f.price !== null && f.price < f.msp && (
        <p className="text-sm text-amber-300">
          Mandi price is below the government support price of {rupees(f.msp)}. Ask your nearest procurement centre about selling there.
        </p>
      )}
      {priceIsOurs && f.msp !== null && f.price !== null && f.price > f.msp * HIGH_PRICE && (
        <p className="text-sm text-amber-300">
          Today&apos;s price is unusually high: {(f.price / f.msp).toFixed(1)} times the government support price of{" "}
          {rupees(f.msp)}. It may fall by harvest time, so don&apos;t count on this profit.
        </p>
      )}
      {sales !== null && c === null && (
        <p className="text-sm text-amber-300">
          Costs are high for this crop, and farmers often get less than the mandi price. Add your cost to see the profit.
        </p>
      )}
      {f.slow && (
        <p className="text-sm text-amber-300">
          This takes a few years to give its first full harvest. Until then you will have costs but little income.
        </p>
      )}

      {editing && (
        <div className="grid gap-3 sm:grid-cols-3">
          {inputs.map((i) => (
            <div key={i.key} className="grid gap-1.5">
              <Label htmlFor={`${id}-${i.key}`}>{i.label}</Label>
              <Input id={`${id}-${i.key}`} type="number" min={0} step="any" inputMode="decimal" value={i.value}
                onChange={(e) => i.set(e.target.value)} />
            </div>
          ))}
        </div>
      )}
      <div>
        <Button variant="outline" size="sm" aria-expanded={editing} onClick={() => setEditing(!editing)}>
          {editing ? "Done" : f.cost === null ? "Add my numbers" : "Change the numbers"}
        </Button>
      </div>
    </section>
  );
}
