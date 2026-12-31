import vue from "@vitejs/plugin-vue";
import { defineConfig } from "vitest/config";

// formatDateHour usa o fuso local; fixo para o resultado ser igual no CI
process.env.TZ = "America/Sao_Paulo";

export default defineConfig({
  plugins: [vue()],
  test: {
    environment: "jsdom",
    include: ["tests/unit/**/*.spec.js"],
    env: { VUE_APP_BACKEND_BASE_URL: "http://api.test" },
    unstubGlobals: true,
  },
});
