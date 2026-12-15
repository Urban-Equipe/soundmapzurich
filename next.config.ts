import { createRequire } from "node:module";
import type { NextConfig } from "next";

const require = createRequire(import.meta.url);

const nextConfig: NextConfig = {
  turbopack: {
    rules: {
      "./src/app/globals.css": {
        loaders: [require.resolve("@tailwindcss/turbopack")],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
