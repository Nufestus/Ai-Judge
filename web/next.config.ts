import type { NextConfig } from "next";

const config: NextConfig = {
  devIndicators: false,
  async rewrites() {
    const server = process.env.API_ORIGIN || "http://127.0.0.1:4000";
    return [{ source: "/api/:path*", destination: server + "/api/:path*" }];
  },
};
export default config;
