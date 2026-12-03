import { defineConfig } from "vitest/config";
import react from "@vitejs/plugin-react";

export default defineConfig({
  plugins: [react()],
  test: {
    environment: "jsdom",
    globals: true,
    setupFiles: ["./src/test/setup.ts"],
    css: true,
    env: {
      VITE_ENABLE_DEMO_PURCHASES: "true",
      VITE_ENABLE_PURCHASES: "false",
  },
},})
