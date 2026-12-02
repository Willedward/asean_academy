import { resolve } from "node:path";
/* esbuild.jsx "automatic" (audit F-068, 2 Dec 2026): lets tests render .tsx components, like build.mjs does */
export default { root: resolve("../.."), esbuild: { jsx: "automatic" }, resolve: { alias: { "@/living-islands": resolve("../../apps/web/src/living-islands"), "@/beta-kit": resolve("vendor/beta-kit"), "@/lib": resolve("vendor/lib"), "@/components": resolve("vendor/components") } }, test: { include: ["apps/web/src/living-islands/**/*.test.ts"] } };
