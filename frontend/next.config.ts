import type { NextConfig } from "next";

const n8nUrl = process.env.N8N_INTERNAL_URL || "http://localhost:5678";

const nextConfig: NextConfig = {
  output: 'standalone',
  images: {
    remotePatterns: [],
  },
  // Rewrites deaktiviert - verwenden stattdessen API Route für bessere Kontrolle
  // async rewrites() {
  //   return [
  //     { source: "/n8n", destination: `${n8nUrl}/` },
  //     { source: "/n8n/:path*", destination: `${n8nUrl}/:path*` },
  //   ];
  // },
};

export default nextConfig;
