import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  transpilePackages: ["@libsql/client", "@libsql/hrana-client", "@libsql/core"],
  images: {
    unoptimized: true,
  },
};

export default nextConfig;
