import { readFileSync, readdirSync, writeFileSync } from "node:fs";
import { createHash } from "node:crypto";
// Include lazy-loaded routes and local fonts, even before their first visit.
const paths = readdirSync("dist", { recursive: true, withFileTypes: true })
  .filter((f) => f.isFile())
  .map((f) =>
    (f.parentPath + "/" + f.name).replaceAll("\\", "/").replace(/^dist/, ""),
  )
  .sort();
const source = readFileSync("src/worker.js", "utf8");
const hash = createHash("sha256").update(source);
for (const path of paths) hash.update(path).update(readFileSync("dist" + path));
writeFileSync(
  "dist/sw.js",
  'const cacheName="ddc-' +
    hash.digest("hex").slice(0, 16) +
    '", files=' +
    JSON.stringify(paths) +
    ";\n" +
    source,
);
