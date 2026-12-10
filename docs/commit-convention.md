# Commit convention

Commits go straight to `main`. The history is meant to be read as the story of the project, so each
commit is small, says one thing, and leaves the repository working.

## Format

```
type(scope): subject
```

- **One line, no body.** At most 72 characters.
- **Subject:** imperative mood, lowercase, no trailing period (`add`, not `added` or `adds`).
- **No trailers** (no `Co-Authored-By`).

## Types

| Type | Use for |
|---|---|
| `feat` | new capability |
| `fix` | a bug fix |
| `test` | adding or changing tests only |
| `docs` | README and documentation |
| `refactor` | restructuring with no behavior change |
| `build` | dependencies, Dockerfile, pinned versions |
| `ci` | CI workflows |
| `chore` | housekeeping: `.gitignore`, formatting |

## Scopes

| Scope | Part of the project |
|---|---|
| `github` | GraphQL client, queries, response types (`src/github/`) |
| `core` | pure logic: days, streaks, language estimate, statistics (`src/core/`) |
| `render` | isometric geometry, colors, SVG output (`src/render/`) |
| `site` | the interactive page, browser code (`src/site/`) |
| `build` | page template and bundling (`src/build/`) |
| `cli` | the command line entry point (`src/cli.ts`) |
| `ci` | GitHub Actions workflows (`.github/workflows/`) |
| `deps` | dependencies and their versions |
| `docs` | README and documentation |
| `repo` | repository housekeeping: `.gitignore`, `Makefile`, config files |

When a change touches no single part, use `repo`.

## Rules

1. **One logical change per commit.** If the message needs "and", split it.
2. **Every commit leaves the project working** (build and tests pass).
3. **Describe the work, not the bookkeeping.** The message says what was built or changed, never that
   a stage or task was "closed".
4. **Never commit data, credentials or generated artifacts** (`.env`, `data/`, build output).

## Example history

```
chore(repo): add project scaffold
build(deps): add typescript and node types
feat(github): fetch the contribution calendar
test(core): cover streaks around an empty year
```
