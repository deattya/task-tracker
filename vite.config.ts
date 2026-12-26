import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

// Tauri expects a fixed port and relative asset paths.
export default defineConfig({
  plugins: [react()],
  clearScreen: false,
  server: {
    port: 1420,
    strictPort: true,
    watch: {
      // Never watch Rust's build output: on Windows these files get
      // locked while cargo is compiling, which crashes Vite's watcher
      // with EBUSY. The frontend doesn't need to react to Rust changes
      // anyway — only `src-tauri` itself triggers a full app rebuild.
      ignored: ["**/src-tauri/**"],
    },
  },
  build: {
    // Two independent entry points: the main window and the desktop widget.
    rollupOptions: {
      input: {
        main: "index.html",
        widget: "widget.html",
      },
    },
    target: "esnext",
    minify: "esbuild",
  },
});
