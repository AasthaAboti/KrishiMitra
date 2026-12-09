"use client";

import dynamic from "next/dynamic";

// three.js needs the browser (WebGL), so the 3D view is only rendered client-side.
export const FarmScene = dynamic(() => import("./farm-scene"), {
  ssr: false,
  loading: () => (
    <div className="flex h-[360px] w-full items-center justify-center rounded-lg border bg-sky-50 text-sm text-muted-foreground">
      Loading 3D farm…
    </div>
  ),
});
export type { Farm3DField } from "./farm-scene";
