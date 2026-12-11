import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  /* config options here */
  transpilePackages: ['three'],
  // About and Projects were merged into one Overview page; keep old links working.
  async redirects() {
    return [
      { source: '/about', destination: '/overview#outside-work', permanent: true },
      { source: '/projects', destination: '/overview#projects', permanent: true },
    ];
  },
};

export default nextConfig;
