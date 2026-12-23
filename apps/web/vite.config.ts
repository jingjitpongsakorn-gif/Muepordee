import { defineConfig } from "vite";
import preact from "@preact/preset-vite";
import { VitePWA } from "vite-plugin-pwa";

export default defineConfig({
  plugins: [
    preact(),
    VitePWA({
      registerType: "autoUpdate",
      manifest: {
        name: "มื้อพอดี",
        short_name: "มื้อพอดี",
        description: "Budget to a week of meals, a shopping list and recipes.",
        lang: "th",
        start_url: "/",
        display: "standalone",
        orientation: "portrait",
        background_color: "#fff4dc",
        theme_color: "#d63b22",
        icons: [{ src: "/icon.svg", sizes: "any", type: "image/svg+xml", purpose: "any" }],
      },
      workbox: { globPatterns: ["**/*.{js,css,html,svg,woff2}"] },
    }),
  ],
});
