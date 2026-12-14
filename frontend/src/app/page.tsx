import Link from "next/link";
import { IndianRupee, LandPlot, MessagesSquare, Sprout, Tractor, TrendingUp } from "lucide-react";
import { GrassBorder } from "@/components/grass-border";
import { Button } from "@/components/ui/button";

// What the app does, shown as joined blocks on the welcome page.
const FEATURES = [
  { icon: LandPlot, title: "Your fields", text: "Add each field's size, soil type and soil test." },
  { icon: Sprout, title: "Crop advice", text: "Top 3 crops for your soil and climate, with the reasons why." },
  { icon: MessagesSquare, title: "AI advisor", text: "Ask any farming question and get answers from trusted guides." },
  { icon: TrendingUp, title: "Mandi prices", text: "Daily crop prices from mandis across India." },
  { icon: IndianRupee, title: "Farm accounts", text: "Track spending, income and profit for every season." },
  { icon: Tractor, title: "3D farm", text: "See your fields and crops come to life in 3D." },
];

export default function Home() {
  return (
    <>
      <main className="mx-auto flex w-full max-w-4xl flex-1 flex-col gap-10 px-4 pt-14 pb-6">
        <section className="flex flex-col items-center text-center">
          <span className="grid size-14 place-items-center rounded-2xl bg-primary/15 text-primary">
            <Sprout className="size-7" />
          </span>
          <h1 className="mt-4 text-4xl font-bold tracking-tight text-primary sm:text-5xl">KrishiMitra</h1>
          <p className="mt-3 max-w-md text-muted-foreground">
            Your AI farm advisor: what to grow, what it will fetch, and how your farm is doing.
          </p>
          <div className="mt-6 flex gap-3">
            <Button size="lg" nativeButton={false} render={<Link href="/signup" />}>
              Sign up free
            </Button>
            <Button size="lg" variant="outline" nativeButton={false} render={<Link href="/login" />}>
              Log in
            </Button>
          </div>
        </section>

        <section aria-labelledby="features" className="flex flex-col gap-4">
          <h2 id="features" className="text-center text-sm font-medium tracking-wide text-muted-foreground uppercase">
            What KrishiMitra does for you
          </h2>
          {/* Joined blocks: the 1px gaps show the border colour, so the tiles look connected. */}
          <ul className="grid overflow-hidden rounded-2xl border bg-border gap-px sm:grid-cols-2 lg:grid-cols-3">
            {FEATURES.map(({ icon: Icon, title, text }) => (
              <li key={title} className="flex gap-3 bg-card p-5 transition-colors hover:bg-secondary">
                <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-primary/15 text-primary">
                  <Icon className="size-5" />
                </span>
                <div>
                  <h3 className="font-medium">{title}</h3>
                  <p className="mt-1 text-sm text-muted-foreground">{text}</p>
                </div>
              </li>
            ))}
          </ul>
        </section>
      </main>
      <GrassBorder />
    </>
  );
}
