import { defineConfig } from "vite";
import pkg from "./package.json" with { type: "json" };

// "@openglobus/og" is external: the app bundler resolves it, globe.extensions.load gives the og of the page.
export default defineConfig({
    define: {
        __VERSION__: JSON.stringify(pkg.version),
        __OG_RANGE__: JSON.stringify(pkg.peerDependencies["@openglobus/og"])
    },
    build: {
        lib: {
            entry: "src/index.ts",
            fileName: "index",
            formats: ["es"]
        },
        rollupOptions: {
            external: ["@openglobus/og"],
            // globe.extensions.load imports it from a blob url, it can't import its own chunks
            output: { codeSplitting: false }
        }
    }
});
