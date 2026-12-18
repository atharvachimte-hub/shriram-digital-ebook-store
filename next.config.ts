import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  transpilePackages: [
    "mongodb",
    "bson",
    "mongodb-connection-string-url",
    "@mongodb-js/saslprep",
  ],
  images: {
    unoptimized: true,
  },
};

export default nextConfig;
