"use client";

import dynamic from "next/dynamic";

// Leaflet touches `window` when it loads, so these maps are only rendered in the browser.
const loading = () => (
  <div className="flex h-[320px] w-full items-center justify-center rounded-lg border bg-muted text-sm text-muted-foreground">
    Loading map…
  </div>
);

export const FieldDrawMap = dynamic(() => import("./field-draw-map"), { ssr: false, loading });
export const FieldsOverviewMap = dynamic(() => import("./fields-overview-map"), {
  ssr: false,
  loading,
});
