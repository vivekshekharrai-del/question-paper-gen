import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  serverExternalPackages: ["better-sqlite3", "pdfkit", "@napi-rs/canvas"],
  transpilePackages: ["@react-pdf/renderer"],
};

export default nextConfig;
