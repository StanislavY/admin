import { fileURLToPath, URL } from "node:url";
import { defineConfig } from "vite";
import vue from "@vitejs/plugin-vue";
import tailwindcss from "@tailwindcss/vite";
import { buildAdminSecurityHeaders } from "./src/app/security-headers";

const securityHeaders = buildAdminSecurityHeaders({
  nodeEnv: process.env.NODE_ENV,
  coreApiBaseUrl: process.env.VITE_CORE_API_BASE_URL,
  frameAncestors: process.env.VITE_ADMIN_FRAME_ANCESTORS,
});

export default defineConfig({
  plugins: [vue(), tailwindcss()],
  server: {
    // Enable LAN access from other devices in the same network.
    allowedHosts: true,
    headers: securityHeaders,
  },
  preview: {
    headers: securityHeaders,
  },
  resolve: {
    alias: {
      "@": fileURLToPath(new URL("./src", import.meta.url)),
      "@postamat/api-client": fileURLToPath(new URL("../../packages/api-client/src/index.ts", import.meta.url)),
    },
  },
});
