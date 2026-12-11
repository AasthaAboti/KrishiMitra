import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Docker: build a small self-contained server (.next/standalone). Vercel ignores this.
  output: "standalone",
  // Send every /api/* request on to the FastAPI backend. The browser only ever
  // talks to this site, so the login cookie belongs to the frontend's own domain.
  async rewrites() {
    const backend = process.env.BACKEND_URL ?? "http://localhost:8000";
    return [{ source: "/api/:path*", destination: `${backend}/:path*` }];
  },
  cacheComponents: true,
  partialPrefetching: true,
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
