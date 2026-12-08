import "server-only";

import { cookies } from "next/headers";
import type { User } from "@/lib/api";

const BACKEND_URL = process.env.BACKEND_URL ?? "http://localhost:8000";

// Runs on the Next.js server: calls the backend with the user's login cookie as a Bearer token.
// Returns null if not logged in, the token expired, or the item wasn't found.
export async function backendGet<T>(path: string): Promise<T | null> {
  const token = (await cookies()).get("access_token")?.value;
  if (!token) return null;
  const res = await fetch(`${BACKEND_URL}${path}`, {
    headers: { Authorization: `Bearer ${token}` },
    cache: "no-store",
  });
  return res.ok ? res.json() : null;
}

export function getCurrentUser(): Promise<User | null> {
  return backendGet<User>("/auth/me");
}
