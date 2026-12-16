/// <reference types="vitest/config" />
import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

// Production builds can override the base path for GitHub Pages.
export default defineConfig({
  base: "/",
  plugins: [react()],
  build: { target: "es2022", sourcemap: true },
  test: { environment: "node", include: ["tests/**/*.test.{ts,tsx}"] },
});
