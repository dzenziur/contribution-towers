// Entry point of the command line tool.
//   node src/cli.ts fetch <login> [--out data/data.json]
// The token comes from the GITHUB_TOKEN environment variable; it is never read from a file or an argument,
// so it cannot end up in shell history or in the repository.

import { mkdir, writeFile } from "node:fs/promises";
import { dirname } from "node:path";
import { parseArgs } from "node:util";
import { createClient } from "./github/client.ts";
import { fetchContributionData } from "./github/fetch-data.ts";

const USAGE = "Usage: node src/cli.ts fetch <login> [--out data/data.json]";

async function main(argv: string[]): Promise<number> {
  const { values, positionals } = parseArgs({
    args: argv,
    allowPositionals: true,
    options: { out: { type: "string", default: "data/data.json" } },
  });
  const [command, login] = positionals;
  if (command !== "fetch" || !login) {
    console.error(USAGE);
    return 2;
  }
  const token = process.env["GITHUB_TOKEN"];
  if (!token) {
    console.error("Set the GITHUB_TOKEN environment variable first (in GitHub Actions it is provided automatically).");
    return 2;
  }

  const data = await fetchContributionData(createClient({ token }), { login, now: new Date() });
  await mkdir(dirname(values.out), { recursive: true });
  await writeFile(values.out, JSON.stringify(data, null, 2) + "\n");

  const total = data.years.reduce((sum, y) => sum + y.total, 0);
  console.log(`Wrote ${values.out}: ${data.years.length} years, ${total} contributions, ${data.repositories.length} repositories with commits.`);
  for (const warning of data.warnings) console.warn(`Warning: ${warning}`);
  return 0;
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
