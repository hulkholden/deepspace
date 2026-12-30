import { defineConfig } from "cf/config";

export default defineConfig({
  worker: {
    name: "deepspace",
    compatibilityDate: "2026-12-30",
    domains: ["deepspace.holden.dev"],
  },
});
