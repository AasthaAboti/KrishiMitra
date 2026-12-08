import { redirect } from "next/navigation";
import { Suspense } from "react";
import { LogoutButton } from "@/components/logout-button";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { getCurrentUser } from "@/lib/session";

// Reads the login cookie, so it must run per request (inside <Suspense>).
async function Welcome() {
  const user = await getCurrentUser();
  if (!user) redirect("/login"); // not logged in -> send to login page

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-3 text-2xl">
          Namaste, {user.full_name.split(" ")[0]}!
          <Badge variant="secondary" className="capitalize">
            {user.role}
          </Badge>
        </CardTitle>
      </CardHeader>
      <CardContent className="flex flex-col gap-4">
        <p className="text-muted-foreground">
          You&apos;re logged in as {user.email}. Your farm setup comes next.
        </p>
        <div>
          <LogoutButton />
        </div>
      </CardContent>
    </Card>
  );
}

export default function DashboardPage() {
  return (
    <main className="mx-auto flex w-full max-w-2xl flex-1 flex-col gap-6 px-4 py-12">
      <h1 className="text-3xl font-bold text-green-700">Dashboard</h1>
      <Suspense fallback={<p className="text-muted-foreground">Loading…</p>}>
        <Welcome />
      </Suspense>
    </main>
  );
}
