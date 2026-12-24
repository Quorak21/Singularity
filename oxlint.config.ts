import cloudflare from "@cloudflare/oxlint-config";
import { defineConfig } from "oxlint";

export default defineConfig({
  extends: [cloudflare],
  env: cloudflare.env,
  ignorePatterns: [...cloudflare.ignorePatterns, "**/dist/**", "**/coverage/**"],
  options: {
    ...cloudflare.options,
    typeCheck: false,
  },
  overrides: [
    {
      files: ["src/render/renderer.ts"],
      rules: {
        // PixiJS Graphics#fill() n'est pas Array#fill().
        "unicorn/no-array-fill-with-reference-type": "off",
      },
    },
  ],
});
