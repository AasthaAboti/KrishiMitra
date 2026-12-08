import "server-only";

import { cookies } from "next/headers";
import type { User } from "@/lib/api";

const BACKEND_URL = process.env.BACKEND_URL ?? "http://localhost:8000";

// Runs on the Next.js server: forwards the login cookie to the backend's /auth/me.
// Returns the user, or null if not logged in / token expired.
export async function getCurrentUser(): Promise<User | null> {
  const token = (await cookies()).get("access_token")?.value;
  if (!token) return null;
  const res = await fetch(`${BACKEND_URL}/auth/me`, {
    headers: { Authorization: `Bearer ${token}` },
    cache: "no-store",
  });
  return res.ok ? res.json() : null;
}
