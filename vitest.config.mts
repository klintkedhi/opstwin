import { fileURLToPath } from "node:url";

import { defineConfig } from "vitest/config";

export default defineConfig({
  resolve: {
    alias: {
      // Stesso alias di tsconfig.json.
      "@": fileURLToPath(new URL(".", import.meta.url)),
      // Fuori da Next.js "server-only" lancia un errore.
      "server-only": fileURLToPath(
        new URL("node_modules/server-only/empty.js", import.meta.url),
      ),
    },
  },
});
