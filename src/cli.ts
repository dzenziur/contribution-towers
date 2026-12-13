// Entry point of the command line tool.
//   node src/cli.ts fetch <login> [--out data/data.json]     download contribution data (needs GITHUB_TOKEN)
//   node src/cli.ts svg [--data data/data.json] [--out dist/readme.svg]     the image for a profile README
//   node src/cli.ts site [--data data/data.json] [--out dist/index.html]    the interactive page
//   node src/cli.ts preview [--page dist/index.html] [--out dist/preview.html]    the page in phone and tablet frames, light and dark
//   node src/cli.ts demo [--out data/demo.json]    a fictional year of activity to try the page and the image on (no token needed)
//   node src/cli.ts image-preview [--svg dist/readme.svg] [--out dist/image-preview.html]    the README image with a Replay button, light and dark
// The token comes from the GITHUB_TOKEN environment variable; it is never read from a file or an argument,
// so it cannot end up in shell history or in the repository.

import { mkdir, readFile, writeFile } from "node:fs/promises";
import { dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { parseArgs } from "node:util";
import type { ContributionData } from "./core/data.ts";
import { DATA_VERSION } from "./core/data.ts";
import { demoData } from "./core/demo.ts";
import { loopMs, README_LOOP } from "./render/intro.ts";
import { createClient } from "./github/client.ts";
import { fetchContributionData } from "./github/fetch-data.ts";
import { bundleSite } from "./build/bundle.ts";
import { renderImagePreview, renderPreview } from "./build/preview.ts";
import { NO_PROJECT, projectInfo, type ProjectInfo } from "./build/project.ts";
import { renderSitePage } from "./build/site-page.ts";
import { MAX_SVG_BYTES, renderReadmeSvg } from "./render/readme-svg.ts";

const USAGE = `Usage:
  node src/cli.ts fetch <login> [--out data/data.json]
  node src/cli.ts svg [--data data/data.json] [--out dist/readme.svg]
  node src/cli.ts site [--data data/data.json] [--out dist/index.html]
  node src/cli.ts preview [--page dist/index.html] [--out dist/preview.html]
  node src/cli.ts demo [--out data/demo.json]
  node src/cli.ts image-preview [--svg dist/readme.svg] [--out dist/image-preview.html]`;

async function writeOutput(path: string, content: string): Promise<void> {
  await mkdir(dirname(path), { recursive: true });
  await writeFile(path, content);
}

/** The project's address and license from package.json, for the page footer; nothing if the file cannot be read. */
async function readProject(): Promise<ProjectInfo> {
  try {
    return projectInfo(JSON.parse(await readFile(fileURLToPath(new URL("../package.json", import.meta.url)), "utf-8")));
  } catch {
    return NO_PROJECT;
  }
}

async function readData(path: string): Promise<ContributionData> {
  let text: string;
  try {
    text = await readFile(path, "utf-8");
  } catch {
    throw new Error(`Cannot read ${path}. Run the fetch command first.`);
  }
  const data = JSON.parse(text) as ContributionData;
  if (data.version !== DATA_VERSION) {
    throw new Error(`${path} has data version ${data.version}, this tool expects ${DATA_VERSION}. Run fetch again.`);
  }
  return data;
}

async function main(argv: string[]): Promise<number> {
  const { values, positionals } = parseArgs({
    args: argv,
    allowPositionals: true,
    options: { out: { type: "string" }, data: { type: "string", default: "data/data.json" }, page: { type: "string", default: "dist/index.html" }, svg: { type: "string", default: "dist/readme.svg" } },
  });
  const [command, login] = positionals;

  if (command === "fetch" && login) {
    const token = process.env["GITHUB_TOKEN"];
    if (!token) {
      console.error("Set the GITHUB_TOKEN environment variable first (in GitHub Actions it is provided automatically).");
      return 2;
    }
    const out = values.out ?? "data/data.json";
    const data = await fetchContributionData(createClient({ token }), { login, now: new Date() });
    await writeOutput(out, JSON.stringify(data, null, 2) + "\n");
    console.log(
      `Wrote ${out}: ${data.recent.total} contributions from ${data.activityRange.from} to ${data.activityRange.to}, ${data.repositories.length} repositories with commits.`,
    );
    for (const warning of data.warnings) console.warn(`Warning: ${warning}`);
    return 0;
  }

  if (command === "svg") {
    const out = values.out ?? "dist/readme.svg";
    const svg = renderReadmeSvg(await readData(values.data));
    await writeOutput(out, svg);
    const bytes = Buffer.byteLength(svg);
    console.log(`Wrote ${out}: ${bytes} bytes.`);
    if (bytes > MAX_SVG_BYTES) console.warn(`Warning: larger than the ${MAX_SVG_BYTES}-byte budget.`);
    return 0;
  }

  if (command === "site") {
    const out = values.out ?? "dist/index.html";
    const html = renderSitePage(await readData(values.data), await bundleSite(), await readProject());
    await writeOutput(out, html);
    console.log(`Wrote ${out}: ${Buffer.byteLength(html)} bytes.`);
    return 0;
  }

  if (command === "preview") {
    const out = values.out ?? "dist/preview.html";
    let page: string;
    try {
      page = await readFile(values.page, "utf-8");
    } catch {
      throw new Error(`Cannot read ${values.page}. Run the site command first.`);
    }
    const html = renderPreview(page);
    await writeOutput(out, html);
    console.log(`Wrote ${out}: ${Buffer.byteLength(html)} bytes.`);
    return 0;
  }

  if (command === "demo") {
    const out = values.out ?? "data/demo.json";
    const data = demoData(new Date());
    await writeOutput(out, `${JSON.stringify(data)}\n`);
    console.log(`Wrote ${out}: a fictional year, ${data.recent.total} contributions from ${data.activityRange.from} to ${data.activityRange.to}.`);
    return 0;
  }

  if (command === "image-preview") {
    const out = values.out ?? "dist/image-preview.html";
    let svg: string;
    try {
      svg = await readFile(values.svg, "utf-8");
    } catch {
      throw new Error(`Cannot read ${values.svg}. Run the svg command first.`);
    }
    const html = renderImagePreview(svg, Math.ceil(loopMs(README_LOOP) / 1000));
    await writeOutput(out, html);
    console.log(`Wrote ${out}: ${Buffer.byteLength(html)} bytes.`);
    return 0;
  }

  console.error(USAGE);
  return 2;
}

main(process.argv.slice(2)).then(
  (code) => {
    process.exitCode = code;
  },
  (error: unknown) => {
    console.error(error instanceof Error ? error.message : error);
    process.exitCode = 1;
  },
);
