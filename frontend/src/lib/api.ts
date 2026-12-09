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
  boundary: { type: "Polygon"; coordinates: number[][][] };
  area_hectares: number;
  center_lat: number;
  center_lng: number;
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

export type Recommendation = {
  field_id: number;
  crops: { crop: string; confidence: number; reasons: Reason[] }[];
  model: { model_name: string; trained_at: string; metrics: Record<string, number> };
};

export type User = {
  id: number;
  email: string;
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
