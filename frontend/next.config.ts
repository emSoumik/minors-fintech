import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  experimental: {
    optimizePackageImports: ["lucide-react", "recharts", "framer-motion"],
  },
  turbopack: {
    root: __dirname,
  },
  webpack: (config, { isServer }) => {
    config.watchOptions = {
      ignored: ["**/.venv/**", "**/venv/**", "**/.venv", "**/venv", "**/node_modules"],
    };
    return config;
  },
};

export default nextConfig;
