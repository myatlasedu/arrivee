import type { NextConfig } from "next";

// keyed-backend's API root. The browser calls /backend/... on this app and Next forwards it, so the
// backend's HttpOnly login cookies are set on this app's own origin.
const apiUrl = (process.env.NEXT_PUBLIC_API_URL || "http://localhost:8000/api").replace(/\/$/, "");

const nextConfig: NextConfig = {
  /* config options here */
  cacheComponents: true,
  partialPrefetching: true,
  // Django's URLs end in a slash; keep it instead of redirecting it away
  skipTrailingSlashRedirect: true,
  // No home screen yet: everyone starts at sign in. A redirect here, not in a page, so the route never renders.
  async redirects() {
    return [{ source: "/", destination: "/login", permanent: false }];
  },
  async rewrites() {
    return [
      // Matched first so Django's trailing slash survives the hop
      { source: "/backend/:path*/", destination: `${apiUrl}/:path*/` },
      { source: "/backend/:path*", destination: `${apiUrl}/:path*` },
    ];
  },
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
