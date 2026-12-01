import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

// Dev: /v1 is proxied to the backend (local: port 4000). Production builds use VITE_API_URL.
export default defineConfig({
  plugins: [react()],
  resolve: { alias: { "@": "/src" } },
  server: {
    proxy: { "/v1": { target: process.env.API_PROXY_TARGET || "http://localhost:4000", changeOrigin: true } },
  },
});
