import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  async headers() {
    // Test page: keep it out of search engines.
    return [{ source: "/:path*", headers: [{ key: "X-Robots-Tag", value: "noindex, nofollow" }] }];
  },
};

export default nextConfig;
