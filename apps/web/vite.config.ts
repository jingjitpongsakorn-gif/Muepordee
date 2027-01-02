import { defineConfig } from "vite";
import preact from "@preact/preset-vite";
import { VitePWA } from "vite-plugin-pwa";
import { slimRecipes } from "./slim-recipes.ts";

export default defineConfig({
  plugins: [
    {
      name: "slim-recipes",
      enforce: "pre",
      transform: (code, id) => (/[\\/]data[\\/]recipes\.json$/.test(id) ? { code: slimRecipes(code), map: null } : null),
    },
    preact(),
    VitePWA({
      registerType: "autoUpdate",
      manifest: {
        id: "/",
        name: "มื้อพอดี",
        short_name: "มื้อพอดี",
        description: "Budget to a meal plan, a shopping list and recipes.",
        lang: "th",
        start_url: "/",
        scope: "/",
        display: "standalone",
        orientation: "portrait",
        background_color: "#fff4dc",
        theme_color: "#d63b22",
        // The PNG files come from `npm run icons`. Android wants 192 and 512, iPhones use apple-touch-icon.png.
        icons: [
          { src: "/icon-192.png", sizes: "192x192", type: "image/png", purpose: "any" },
          { src: "/icon-512.png", sizes: "512x512", type: "image/png", purpose: "any" },
          { src: "/icon-maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
          { src: "/icon.svg", sizes: "any", type: "image/svg+xml", purpose: "any" },
        ],
      },
      workbox: { globPatterns: ["**/*.{js,css,html,svg,png,woff2}"] },
    }),
  ],
});
