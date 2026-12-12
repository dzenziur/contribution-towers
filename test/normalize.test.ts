import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { daysWithin, mergeRepositories, normalizeSummary } from "../src/github/normalize.ts";
import { activity, repo, summaryResponse } from "./fixtures.ts";

describe("normalizeSummary", () => {
  it("maps the login and totals and flattens the weeks into days", () => {
    const raw = summaryResponse(
      [
        { date: "2025-01-01", count: 2 },
        { date: "2025-01-02", count: 0 },
        { date: "2025-01-09", count: 5 },
      ],
      { commits: 6, restricted: 1 },
    );
    const { login, totals, days } = normalizeSummary("a test period", raw);

    assert.equal(login, "octo-example");
    assert.deepEqual(totals, { total: 7, commits: 6, issues: 1, pullRequests: 2, reviews: 3, repositories: 4, restricted: 1 });
    assert.equal(days.length, 3);
    assert.deepEqual(days[2], { date: "2025-01-09", count: 5 });
  });

  it("throws, naming the period, when the user is missing", () => {
    assert.throws(() => normalizeSummary("the last 12 months", { user: null }), /the last 12 months.*not found/);
  });

  it("gives totals without a year", () => {
    const { totals } = normalizeSummary("a test period", summaryResponse([{ date: "2025-01-01", count: 2 }], { commits: 2 }));
    assert.equal(totals.total, 2);
    assert.ok(!("year" in totals));
  });

  it("handles a period without any contributions", () => {
    const { totals, days } = normalizeSummary("a test period", summaryResponse([]));
    assert.equal(totals.total, 0);
    assert.deepEqual(days, []);
  });
});

describe("daysWithin", () => {
  it("sorts ascending and drops the days before the start and after today", () => {
    const kept = daysWithin(
      [
        { date: "2026-06-03", count: 3 },
        { date: "2026-05-30", count: 9 }, // the calendar's first week reaches back before the period
        { date: "2026-06-01", count: 1 },
        { date: "2026-06-02", count: 2 },
        { date: "2026-06-05", count: 4 }, // the last week reaches forward past today
      ],
      "2026-06-01",
      "2026-06-03",
    );
    assert.deepEqual(kept.map((d) => d.date), ["2026-06-01", "2026-06-02", "2026-06-03"]);
  });

  it("keeps the first copy of a date that appears twice", () => {
    const kept = daysWithin([{ date: "2026-06-01", count: 9 }, { date: "2026-06-01", count: 2 }], "2026-06-01", "2026-06-01");
    assert.deepEqual(kept, [{ date: "2026-06-01", count: 9 }]);
  });

  it("keeps a period that crosses the new year in order", () => {
    const kept = daysWithin(
      [{ date: "2026-01-01", count: 1 }, { date: "2025-12-31", count: 1 }, { date: "2025-12-30", count: 1 }],
      "2025-12-30",
      "2026-01-01",
    );
    assert.deepEqual(kept.map((d) => d.date), ["2025-12-30", "2025-12-31", "2026-01-01"]);
  });
});

describe("mergeRepositories", () => {
  it("adds up the commit days of the same repository across windows", () => {
    const { repositories, warnings } = mergeRepositories([
      activity(repo("octo-example/alpha", [{ occurredAt: "2026-01-05T10:00:00Z", commitCount: 2 }])),
      activity(
        repo("octo-example/alpha", [
          { occurredAt: "2026-01-05T18:00:00Z", commitCount: 1 },
          { occurredAt: "2026-04-01T09:00:00Z", commitCount: 4 },
        ]),
      ),
    ]);

    assert.equal(repositories.length, 1);
    assert.deepEqual(repositories[0]?.commitDays, [
      { date: "2026-01-05", count: 3 },
      { date: "2026-04-01", count: 4 },
    ]);
    assert.deepEqual(warnings, []);
  });

  it("keeps languages and drops the name of a private repository", () => {
    const { repositories } = mergeRepositories([
      activity(repo("octo-example/secret", [{ occurredAt: "2026-02-01T00:00:00Z", commitCount: 1 }], { isPrivate: true })),
    ]);
    const first = repositories[0];

    assert.equal(first?.name, null);
    assert.equal(first?.isPrivate, true);
    assert.equal(first?.languageTotalSize, 1000);
    assert.deepEqual(first?.languages[0], { name: "TypeScript", color: "#3178c6", size: 800 });
    assert.equal(first?.languages[1]?.color, null);
    assert.ok(!JSON.stringify(repositories).includes("secret"));
  });

  it("orders repositories by commits, most first", () => {
    const { repositories } = mergeRepositories([
      activity(
        repo("octo-example/small", [{ occurredAt: "2026-02-01T00:00:00Z", commitCount: 1 }]),
        repo("octo-example/big", [{ occurredAt: "2026-02-01T00:00:00Z", commitCount: 9 }]),
      ),
    ]);
    assert.deepEqual(repositories.map((r) => r.name), ["octo-example/big", "octo-example/small"]);
  });

  it("copes with a repository without language data", () => {
    const item = repo("octo-example/empty", [{ occurredAt: "2026-02-01T00:00:00Z", commitCount: 1 }]);
    item.repository.languages = null;
    const { repositories } = mergeRepositories([activity(item)]);
    assert.deepEqual(repositories[0]?.languages, []);
    assert.equal(repositories[0]?.languageTotalSize, 0);
  });

  it("warns when a page of contribution days was cut off", () => {
    const { warnings } = mergeRepositories([
      activity(repo("octo-example/busy", [{ occurredAt: "2026-02-01T00:00:00Z", commitCount: 1 }], { hasNextPage: true })),
    ]);
    assert.equal(warnings.length, 1);
    assert.match(warnings[0] ?? "", /more than 100 contribution days/);
  });

  it("warns when a window returns the maximum number of repositories", () => {
    const many = Array.from({ length: 100 }, (_, i) => repo(`octo-example/r${i}`, [{ occurredAt: "2026-02-01T00:00:00Z", commitCount: 1 }]));
    const { warnings } = mergeRepositories([activity(...many)]);
    assert.match(warnings[0] ?? "", /100 repositories/);
  });
});
