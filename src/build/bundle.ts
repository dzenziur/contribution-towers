// Bundles the browser code (src/site/main.ts and everything it imports) into one script string.
// esbuild reads TypeScript directly; it does not type-check, `make check` does that.

import { fileURLToPath } from "node:url";
import { build } from "esbuild";

export async function bundleSite(): Promise<string> {
  const result = await build({
    entryPoints: [fileURLToPath(new URL("../site/main.ts", import.meta.url))],
    bundle: true,
    write: false,
    format: "iife",
    target: "es2022",
    minify: true,
    legalComments: "none",
    logLevel: "silent",
  });
  const file = result.outputFiles[0];
  if (file === undefined) throw new Error("esbuild produced no output");
  // The script is placed inside <script>; a literal "</script" in it would end the element early.
  return file.text.replace(/<\/script/gi, "<\\/script");
}
