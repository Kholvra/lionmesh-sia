import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  /* config options here */
  experimental: {
    agentUpgrade: "security",
    authInterrupts: true,
    // Supplier proof is capped at 5 MB; salary proof at 10 MB. Slightly above
    // both so multipart overhead does not turn a valid upload into a crash.
    serverActions: {
      bodySizeLimit: "12mb",
    },
  },
  cacheComponents: true,
  partialPrefetching: true,
  turbopack: {
    rules: {
      "*.css": {
        condition: { not: { path: /\.module\.css$/ } },
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
  async redirects() {
    return [
      {
        source: "/siklus-produksi",
        destination: "/produksi",
        permanent: false,
      },
      {
        source: "/siklus-produksi/:path*",
        destination: "/produksi/:path*",
        permanent: false,
      },
    ];
  },
};

export default nextConfig;
