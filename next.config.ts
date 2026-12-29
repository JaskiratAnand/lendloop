import type { NextConfig } from "next";

const REQUIRED_ENV = {
  NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY: "the Clerk dashboard, under API keys",
  CLERK_SECRET_KEY: "the Clerk dashboard, under API keys",
  NEXT_PUBLIC_CONVEX_URL: "`pnpm run setup`, which writes it for you",
};

const missing = Object.entries(REQUIRED_ENV).filter(
  ([name]) => !process.env[name],
);
if (missing.length > 0) {
  const list = missing.map(([name, source]) => `  ${name}: from ${source}`);
  throw new Error(
    `Missing in .env.local (see README, "Local setup"):\n${list.join("\n")}`,
  );
}

const nextConfig: NextConfig = {
  poweredByHeader: false,
  turbopack: {
    rules: {
      "*.css": { loaders: ["@tailwindcss/turbopack"], as: "*.css" },
    },
  },
  headers: async () => [
    {
      source: "/:path*",
      headers: [
        { key: "X-Frame-Options", value: "DENY" },
        { key: "X-Content-Type-Options", value: "nosniff" },
        { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
      ],
    },
  ],
};

export default nextConfig;
