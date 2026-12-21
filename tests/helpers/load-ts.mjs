import path from "node:path";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const jiti = require("jiti")(path.resolve("package.json"), {
  alias: {
    "@": path.resolve("src"),
  },
});

export function loadModule(relativePath) {
  return jiti(path.resolve(relativePath));
}
