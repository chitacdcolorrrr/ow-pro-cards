import fs from "node:fs";
import path from "node:path";
import { cloudflare } from "@cloudflare/vite-plugin";
import { svelte } from "@sveltejs/vite-plugin-svelte";
import tailwindcss from "@tailwindcss/vite";
import { defineConfig } from "vite";

const heroesDir = path.resolve(import.meta.dirname, "public/heroes");
const heroMaskSlugs = fs.existsSync(heroesDir)
  ? fs
      .readdirSync(heroesDir)
      .filter((f) => f.endsWith(".webp"))
      .map((f) => f.slice(0, -5).toLowerCase())
      .sort()
  : [];

export default defineConfig({
  plugins: [svelte(), tailwindcss(), cloudflare()],
  define: {
    __HERO_MASK_SLUGS__: JSON.stringify(heroMaskSlugs),
  },
  build: {
    target: "es2022",
    sourcemap: false,
  },
});
