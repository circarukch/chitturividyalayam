import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Pages read the student's login and language cookies on every request,
  // so we render dynamically and keep Cache Components off for now.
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
