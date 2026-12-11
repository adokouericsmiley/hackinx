import type { NextConfig } from "next";
import path from "path";

const nextConfig: NextConfig = {
  reactStrictMode: true,
  // Ancre la racine du projet sur ce dossier (évite que Next remonte vers un lockfile parent).
  turbopack: {
    root: path.resolve(__dirname),
  },
};

export default nextConfig;
