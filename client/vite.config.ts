/// <reference types="vitest/config" />
import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";

export default defineConfig({
	plugins: [react()],
	server: {
		// Keep port 3000: the TrueLayer redirect URL points here.
		port: 3000,
		strictPort: true,
		open: true,
		proxy: { "/api": "http://127.0.0.1:3001" },
	},
	build: { outDir: "build" },
	test: {
		globals: true,
		environment: "jsdom",
		setupFiles: "./src/setupTests.ts",
	},
});
