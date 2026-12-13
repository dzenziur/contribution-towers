// What the page says about the project itself: where it lives and under which license.
// Both come from package.json, so a copy of the repository changes them in one place and the page template never holds a login.

export interface ProjectInfo {
  /** The project's web address, such as "https://github.com/owner/name"; null when package.json has no GitHub address we can trust. */
  url: string | null;
  /** The license id from package.json, such as "MIT"; null when missing or not a plain id. */
  license: string | null;
}

export const NO_PROJECT: ProjectInfo = { url: null, license: null };

const GITHUB_URL = /^https:\/\/github\.com\/[A-Za-z0-9_.-]+\/[A-Za-z0-9_.-]+$/;
const LICENSE_ID = /^[A-Za-z0-9.+-]{1,40}$/;

/** Reads the fields from a parsed package.json. Only an https github.com repository address becomes a link. */
export function projectInfo(pkg: unknown): ProjectInfo {
  if (typeof pkg !== "object" || pkg === null) return NO_PROJECT;
  const { repository, license } = pkg as { repository?: unknown; license?: unknown };
  const raw = typeof repository === "string" ? repository : (repository as { url?: unknown } | null | undefined)?.url;
  const url = typeof raw === "string" ? raw.trim().replace(/^git\+/, "").replace(/\.git$/, "") : "";
  return {
    url: GITHUB_URL.test(url) ? url : null,
    license: typeof license === "string" && LICENSE_ID.test(license) ? license : null,
  };
}
