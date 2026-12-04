import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Lets phones on the home Wi-Fi use the dev server.
  allowedDevOrigins: ["*.local", "*.ts.net"],
  experimental: {
    // The Tailscale Funnel address (https://<pc>.<tailnet>.ts.net) forwards to this app,
    // so form submissions from it must be trusted.
    // Recipe screenshots are shrunk on the phone first; this leaves room for up to 4.
    serverActions: { allowedOrigins: ["*.ts.net"], bodySizeLimit: "8mb" },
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
