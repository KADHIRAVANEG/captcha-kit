import { copyFileSync } from "node:fs";
copyFileSync(new URL("../packages/browser/src/styles.css", import.meta.url), new URL("../packages/browser/dist/styles.css", import.meta.url));
