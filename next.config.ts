import type { NextConfig } from "next";

// The site is built as plain files for GitHub Pages, which serves a project
// under its repository name. The deploy workflow sets BASE_PATH to that
// (/Banyan); locally it is empty and the app runs at the root.
const basePath = process.env.BASE_PATH ?? "";

const nextConfig: NextConfig = {
  output: "export",
  basePath,
  // Lets the app build links to files in public/, such as the import samples.
  env: { NEXT_PUBLIC_BASE_PATH: basePath },
  // Pages serves /design-system/ from design-system/index.html.
  trailingSlash: true,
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
