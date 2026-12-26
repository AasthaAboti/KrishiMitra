// Small helpers for calling the backend through our /api proxy.

export class ApiError extends Error {
  constructor(public status: number, message: string) {
    super(message);
  }
}

// FastAPI errors look like {"detail": "..."} or, for validation, {"detail": [{msg: "..."}]}
async function errorMessage(res: Response): Promise<string> {
  try {
    const body = await res.json();
    if (typeof body.detail === "string") return body.detail;
    if (Array.isArray(body.detail) && body.detail[0]?.msg) {
      return body.detail[0].msg.replace(/^Value error, /, "");
    }
  } catch {}
  // 5xx without a message: the backend is down, restarting or (online) still waking up.
  if (res.status >= 500) return "The server isn't responding right now. Please try again in a minute.";
  return "Something went wrong. Please try again.";
}

export async function api<T>(path: string, init?: RequestInit): Promise<T> {
  const res = await fetch(`/api${path}`, { ...init, credentials: "include" });
  if (!res.ok) throw new ApiError(res.status, await errorMessage(res));
  return res.status === 204 ? (undefined as T) : res.json();
}

export type FieldValues = {
  nitrogen: number;
  phosphorus: number;
  potassium: number;
  ph: number;
  temperature: number;
  humidity: number;
  rainfall: number;
};

export type FieldRecord = FieldValues & {
  id: number;
  name: string;
  crop: string | null;
  length_m: number;
  breadth_m: number;
  soil_type: string | null;
  area_hectares: number;
  created_at: string;
  updated_at: string;
};

export type Reason = {
  feature: keyof FieldValues;
  label: string;
  unit: string;
  value: number;
  impact: number; // + pushed this crop up, - pushed it down
  typical_low: number;
  typical_high: number;
};

// For the whole field. null = no reliable figure (the farmer can type their own).
export type ProfitForecast = {
  area_ha: number;
  harvest_q: number | null;
  price: number | null;
  price_from: string | null; // a state, "India" or "MSP"
  price_date: string | null;
  cost: number | null;
  msp: number | null;
  slow: boolean;
};

export type Recommendation = {
  field_id: number;
  crops: { crop: string; confidence: number; reasons: Reason[]; profit: ProfitForecast }[];
  model: { model_name: string; trained_at: string; metrics: Record<string, number> };
};

export type User = {
  id: number;
  full_name: string;
  role: "farmer" | "agronomist" | "admin";
  created_at: string;
};

export type ChatSource = {
  type: "field" | "guide" | "market";
  title: string;
  heading: string | null;
  source: string;
};

export type ChatMessage = {
  id: number;
  role: "user" | "assistant";
  content: string;
  sources: ChatSource[] | null;
};

export type MarketPrice = {
  arrival_date: string;
  state: string;
  district: string;
  market: string;
  commodity: string;
  variety: string;
  min_price: number;
  max_price: number;
  modal_price: number;
};

export type DashboardData = {
  fields: (FieldRecord & {
    latest_season: { id: number; label: string; profit: number; in_progress: boolean } | null;
    price: {
      commodity: string;
      date: string;
      median_modal: number;
      mandis: number;
      previous_date: string | null;
      change_pct: number | null;
    } | null;
  })[];
  field_count: number;
  total_area_ha: number;
  money: { expense: number; income: number; profit: number; profit_per_ha: number | null };
  seasons: { id: number; label: string; profit: number; in_progress: boolean }[];
};

export type Place = { name: string; latitude: number; longitude: number };

export type WeatherKind = "clear" | "partly-cloudy" | "cloudy" | "fog" | "drizzle" | "rain" | "snow" | "storm";

export type Weather = {
  location: Place | null;
  now: { temperature: number; humidity: number; rain_mm: number; wind_kmh: number; kind: WeatherKind; label: string } | null;
  days: {
    date: string;
    name: string;
    kind: WeatherKind;
    label: string;
    temp_max: number;
    temp_min: number;
    rain_mm: number;
    rain_chance: number;
    wind_max: number;
  }[];
  tips: { kind: "rain" | "warning" | "wind" | "dry" | "good"; text: string }[];
};

export type WeatherAlert = {
  id: number;
  kind: "heavy-rain" | "snow" | "storm" | "heat" | "frost" | "wind";
  level: "warning" | "severe";
  title: string;
  detail: string | null;
  advice: string;
  start_date: string;
  end_date: string;
  read: boolean;
};

export type Alerts = { location: string | null; unread: number; alerts: WeatherAlert[] };
