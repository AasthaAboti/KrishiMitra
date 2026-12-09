// Types and helpers for Feature 6 (finance). Amounts are whole rupees.

export type Totals = { expense: number; income: number; profit: number; profit_per_ha: number | null };

export type EntryKind = "expense" | "income";

export type Entry = {
  id: number;
  kind: EntryKind;
  category: string;
  amount: number;
  entry_date: string;
  quantity_quintals: number | null;
  note: string;
};

export type Season = {
  id: number;
  label: string;
  season_type: "kharif" | "rabi" | "zaid";
  year: number;
  crop: string;
  field_id: number | null;
  field_name: string | null;
  area_hectares: number | null;
  start_date: string;
  notes: string;
  totals: Totals;
};

export type SeasonDetail = Season & {
  entries: Entry[];
  expense_by_category: Record<string, number>;
  income_by_category: Record<string, number>;
  quintals_sold: number;
  avg_sale_price: number | null;
};

export type FinanceSummary = {
  seasons: {
    id: number;
    label: string;
    start_date: string;
    totals: Totals;
    in_progress: boolean;
    change: { compared_to: string; profit_change: number; profit_change_pct: number | null } | null;
  }[];
  all_time: Totals;
};

export const CATEGORIES: Record<EntryKind, Record<string, string>> = {
  expense: {
    seed: "Seed",
    fertiliser: "Fertiliser",
    pesticide: "Pesticide",
    labour: "Labour",
    irrigation: "Irrigation",
    machinery: "Machinery / tractor",
    land_rent: "Land rent",
    transport: "Transport",
    other: "Other",
  },
  income: {
    crop_sale: "Crop sale",
    byproduct: "By-product (straw, fodder…)",
    subsidy: "Subsidy / scheme",
    other: "Other",
  },
};

export const SEASON_TYPES = {
  kharif: "Kharif (monsoon, Jun–Oct)",
  rabi: "Rabi (winter, Oct–Mar)",
  zaid: "Zaid (summer, Mar–Jun)",
} as const;

// Indian digit grouping: ₹1,23,456
export const rupees = (n: number) => `${n < 0 ? "−" : ""}₹${Math.abs(n).toLocaleString("en-IN")}`;

// Short form for chart axes: ₹45k, ₹1.2L (lakh), ₹1.5Cr
export function rupeesShort(n: number): string {
  const a = Math.abs(n);
  const sign = n < 0 ? "−" : "";
  if (a >= 1e7) return `${sign}₹${+(a / 1e7).toFixed(1)}Cr`;
  if (a >= 1e5) return `${sign}₹${+(a / 1e5).toFixed(1)}L`;
  if (a >= 1e3) return `${sign}₹${+(a / 1e3).toFixed(0)}k`;
  return `${sign}₹${a}`;
}

export const shortDate = (iso: string) =>
  new Date(iso + "T00:00:00").toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" });
