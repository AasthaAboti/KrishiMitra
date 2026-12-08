import Link from "next/link";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { ChatPanel } from "@/components/chat-panel";
import { Button } from "@/components/ui/button";
import type { ChatMessage } from "@/lib/api";
import { backendGet, getCurrentUser } from "@/lib/session";

async function Chat() {
  if (!(await getCurrentUser())) redirect("/login");
  const history = (await backendGet<ChatMessage[]>("/chat/history")) ?? [];
  return <ChatPanel initial={history} />;
}

export default function ChatPage() {
  return (
    <main className="mx-auto flex w-full max-w-3xl flex-1 flex-col gap-4 px-4 py-8">
      <div>
        <Button variant="ghost" size="sm" nativeButton={false} render={<Link href="/dashboard" />}>
          ← Dashboard
        </Button>
        <h1 className="mt-2 text-3xl font-bold text-green-700">Ask KrishiMitra</h1>
        <p className="text-sm text-muted-foreground">
          Answers use crop guides and your saved fields. General advice: confirm sprays and doses with
          your local KVK.
        </p>
      </div>
      <Suspense fallback={<p className="text-muted-foreground">Loading chat…</p>}>
        <Chat />
      </Suspense>
    </main>
  );
}
