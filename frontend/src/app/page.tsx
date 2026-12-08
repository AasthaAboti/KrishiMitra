import Link from "next/link";
import { BackendStatus } from "@/components/backend-status";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";

// The features we'll build in Phase 1, shown as a simple roadmap.
const features = [
  "Signup and login",
  "Farm setup (map and soil)",
  "Crop recommendation",
  "AI chat",
  "Live market prices",
  "Finance",
  "3D dashboard",
];

export default function Home() {
  return (
    <main className="mx-auto flex w-full max-w-2xl flex-1 flex-col gap-6 px-4 py-12">
      <div>
        <h1 className="text-3xl font-bold text-green-700">KrishiMitra</h1>
        <p className="mt-1 text-muted-foreground">
          Your AI farm advisor. Setup is running.
        </p>
        <div className="mt-4 flex gap-3">
          <Button nativeButton={false} render={<Link href="/signup" />}>Sign up</Button>
          <Button variant="outline" nativeButton={false} render={<Link href="/login" />}>
            Log in
          </Button>
        </div>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>System check</CardTitle>
          <CardDescription>
            The frontend asks the FastAPI backend if it is alive.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <BackendStatus />
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Coming next</CardTitle>
        </CardHeader>
        <CardContent>
          <ol className="list-decimal space-y-1 pl-5 text-sm">
            {features.map((f) => (
              <li key={f}>{f}</li>
            ))}
          </ol>
        </CardContent>
      </Card>
    </main>
  );
}
