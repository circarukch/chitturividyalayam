import type { NextConfig } from "next";

const SITE_URL = (process.env.NEXT_PUBLIC_SITE_URL || "https://www.chitturividyalayam.com").replace(/\/+$/, "");

const nextConfig: NextConfig = {
  // Pages read the student's login and language cookies on every request,
  // so we render dynamically and keep Cache Components off for now.
  // The old Vercel address sends everyone to the school's own domain, keeping the page they asked for.
  // (Preview links like chitturividyalayam-git-....vercel.app are not affected.)
  async redirects() {
    return [
      {
        source: "/:path*",
        has: [{ type: "host", value: "chitturividyalayam.vercel.app" }],
        destination: `${SITE_URL}/:path*`,
        permanent: true,
      },
    ];
  },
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
