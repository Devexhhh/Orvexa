import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // The badge would cover the account menu
  devIndicators: false,
  //
  // Dev only: lets a second local origin (127.0.0.1) load the app,
  // so two users can be signed in side by side in one browser
  //
  allowedDevOrigins: ["127.0.0.1"],
  experimental: {
    // Only bundle the icons that are used
    optimizePackageImports: ["@phosphor-icons/react"],
  },
};

export default nextConfig;
