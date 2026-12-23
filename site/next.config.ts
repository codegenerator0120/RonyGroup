import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Plain static files in /out, hosted on Cloudflare (see wrangler.jsonc).
  output: "export",
  images: {
    // No image server on a static host: WebP sizes are made at build time
    // (scripts/gen-optimized-images.mjs) and picked by this loader.
    loader: "custom",
    loaderFile: "./src/lib/image-loader.mjs",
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
