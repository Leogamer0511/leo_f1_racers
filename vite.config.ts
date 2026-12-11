import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";
import { VitePWA } from "vite-plugin-pwa";
import { fileURLToPath, URL } from "node:url";

export default defineConfig({
  base: process.env.GITHUB_PAGES === "true" ? "/leo_f1_racers/" : "/",
  build: {
    rollupOptions: {
      input: {
        main: fileURLToPath(new URL("./index.html", import.meta.url)),
        jogo: fileURLToPath(new URL("./jogo.html", import.meta.url)),
      },
    },
  },
  plugins: [
    react(),
    tailwindcss(),
    ...(process.env.CAP_PWA === "false"
      ? []
      : [VitePWA({
      registerType: "autoUpdate",
      includeAssets: ["icon-192.png", "icon-512.png"],
      manifest: {
        name: "Leo Formula Racing",
        short_name: "Leo F1",
        description: "Jogo de corrida F1 3D com multiplayer",
        theme_color: "#020617",
        background_color: "#020617",
        display: "standalone",
        icons: [
          { src: "icon-192.png", sizes: "192x192", type: "image/png" },
          { src: "icon-512.png", sizes: "512x512", type: "image/png" },
        ],
      },
    })]),
  ],
  resolve: {
    alias: {
      "@": fileURLToPath(new URL("./src", import.meta.url)),
    },
  },
});
