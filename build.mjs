import { build } from "esbuild";
import { mkdirSync, copyFileSync, writeFileSync } from "node:fs";

// Keep the sample renderer in a separate, readable file. esbuild accepts
// only JSON literals in compound defines, so bind the calls after bundling.
const ids = [2, 3, 4, 5, 6, 7, 8, 10, 11, 12, 13, 14, 16, 17, 19, 20, 22, 23];
const images = Object.fromEntries(
  ids.map((id) => [id, "__SAMPLE_" + id + "__"]),
);
async function bundle(path, define = {}) {
  const result = await build({
    entryPoints: [path],
    bundle: true,
    minify: true,
    write: false,
    legalComments: "inline",
    target: "es2022",
    define,
  });
  return result.outputFiles[0].text;
}
const worker = await bundle("src/worker.ts");
const code = await bundle("src/App.tsx", {
  WORKER: JSON.stringify(worker),
  PHOTOS: JSON.stringify(images),
});
mkdirSync("docs", { recursive: true });
copyFileSync("src/index.html", "docs/index.html");
copyFileSync("src/styles.css", "docs/style.css");
copyFileSync("src/sample.js", "docs/sample.js");
writeFileSync("docs/.nojekyll", "");
writeFileSync(
  "docs/app.js",
  code
    .replace(/"__SAMPLE_(\d+)__"/g, "drawSample($1)")
    .replace(/<\/script/gi, "<\\/script"),
);
