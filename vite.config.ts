/// <reference types="vitest/config" />
import federation from "@originjs/vite-plugin-federation";
import tailwindcss from "@tailwindcss/vite";
import react from "@vitejs/plugin-react";
import path from "path";
import type { Plugin as PostcssPlugin } from "postcss";
import { defineConfig } from "vite";

/**
 * Root class every plug stylesheet rule is scoped under. The plug's CSS is
 * loaded on every host page (including login), so unscoped utilities such as
 * `.flex` would override the host's own responsive classes.
 */
const SCOPE_CLASS = "care-pn-root";

const scopeSelectors = (): PostcssPlugin => ({
  postcssPlugin: "scope-to-plug-root",
  AtRule: {
    // `@property` registrations are document-wide and would replace the
    // host's. The `properties` layer below sets the same defaults, scoped.
    property(atRule) {
      atRule.remove();
    },
    // Tailwind only applies those defaults where `@property` is unsupported;
    // without `@property` they are needed everywhere, so drop the guard.
    supports(atRule) {
      const parent = atRule.parent as { type?: string; params?: string } | undefined;
      if (parent?.type === "atrule" && parent.params === "properties")
        atRule.replaceWith(atRule.nodes ?? []);
    },
  },
  Rule(rule) {
    if (rule.selector.startsWith(`.${SCOPE_CLASS}`)) return;
    // Keyframe steps ("from", "50%") are not selectors.
    const parent = rule.parent as { type?: string; name?: string } | undefined;
    if (parent?.type === "atrule" && /keyframes$/.test(parent.name ?? "")) return;
    rule.selectors = rule.selectors.map((s) => `.${SCOPE_CLASS} ${s}`);
  },
});

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET,HEAD,OPTIONS",
  "Access-Control-Allow-Headers": "*",
};

export default defineConfig({
  plugins: [
    federation({
      name: "care_product_normaliser_fe",
      filename: "remoteEntry.js",
      exposes: {
        "./manifest": "./src/manifest.tsx",
      },
      shared: ["react", "react-dom", "react-i18next"],
    }),
    tailwindcss(),
    react(),
  ],
  css: {
    postcss: { plugins: [scopeSelectors()] },
  },
  build: {
    target: "esnext",
    minify: true,
    cssCodeSplit: false,
    // Preload paths resolve against the host origin, not this remote, so 404.
    modulePreload: false,
    rollupOptions: {
      input: { main: "./src/main.ts" },
      output: {
        format: "esm",
        entryFileNames: "assets/[name].js",
        chunkFileNames: "assets/[name]-[hash].js",
      },
    },
  },
  preview: {
    port: 4173,
    host: "0.0.0.0",
    allowedHosts: true,
    cors: true,
    headers: corsHeaders,
  },
  resolve: {
    alias: { "@": path.resolve(__dirname, "./src") },
  },
  test: {
    include: ["src/**/*.test.ts"],
  },
});
