import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Screens from the first version. Their code stays, but nobody should land on them.
  async redirects() {
    return [
      { source: "/diet", destination: "/plan", permanent: false },
      { source: "/goals", destination: "/plan", permanent: false },
      { source: "/progress", destination: "/plan", permanent: false },
      { source: "/workouts/:id", destination: "/workouts", permanent: false },
    ];
  },
};

export default nextConfig;
