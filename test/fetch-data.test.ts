import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { DATA_VERSION } from "../src/core/data.ts";
import type { GraphqlClient } from "../src/github/client.ts";
import { fetchContributionData } from "../src/github/fetch-data.ts";
import { REPOSITORY_ACTIVITY_QUERY, YEARS_QUERY, YEAR_SUMMARY_QUERY } from "../src/github/queries.ts";
import { activity, LOGIN, repo, yearsResponse, yearSummary } from "./fixtures.ts";

const NOW = new Date("2026-12-10T12:00:00Z");

/** A client that answers from fixtures and remembers every call. */
function fakeClient(years: number[] | null) {
  const calls: { query: string; variables: Record<string, string> }[] = [];
  const client = (async (query: string, variables: Record<string, string>) => {
    calls.push({ query, variables });
    if (query === YEARS_QUERY) {
      return years === null ? { user: null } : yearsResponse(years);
    }
    if (query === YEAR_SUMMARY_QUERY) {
      const year = Number(variables["from"]?.slice(0, 4));
      return yearSummary([{ date: `${year}-03-01`, count: year - 2000 }], { commits: 1 });
    }
    if (query === REPOSITORY_ACTIVITY_QUERY) {
      return activity(repo(`${LOGIN}/alpha`, [{ occurredAt: "2026-11-01T10:00:00Z", commitCount: 2 }]));
    }
    throw new Error("unexpected query");
  }) as GraphqlClient;
  return { client, calls };
}

describe("fetchContributionData", () => {
  it("builds data.json from one years call, one call per year, one for the last 12 months and four activity windows", async () => {
    const { client, calls } = fakeClient([2026, 2024, 2025]);
    const data = await fetchContributionData(client, { login: LOGIN, now: NOW });

    assert.equal(calls.length, 1 + 3 + 1 + 4);
    assert.equal(data.version, DATA_VERSION);
    assert.equal(data.login, LOGIN);
    assert.equal(data.generatedAt, "2026-12-10T12:00:00.000Z");
    assert.deepEqual(data.years.map((y) => y.year), [2024, 2025, 2026]);
    assert.deepEqual(data.days.map((d) => d.date), ["2024-03-01", "2025-03-01", "2026-03-01"]);
    assert.equal(data.activityRange.to, "2026-12-10");
    assert.equal(data.repositories.length, 1);
    assert.deepEqual(data.warnings, []);
  });

  it("asks for each year with its own window", async () => {
    const { client, calls } = fakeClient([2025, 2026]);
    await fetchContributionData(client, { login: LOGIN, now: NOW });

    const summaryCalls = calls.filter((c) => c.query === YEAR_SUMMARY_QUERY);
    assert.deepEqual(summaryCalls.slice(0, 2).map((c) => c.variables["from"]), ["2025-01-01T00:00:00.000Z", "2026-01-01T00:00:00.000Z"]);
    assert.equal(summaryCalls[1]?.variables["to"], NOW.toISOString());
  });

  it("takes the last-12-months totals from a window that ends now and starts 365 days earlier", async () => {
    const { client, calls } = fakeClient([2025, 2026]);
    const data = await fetchContributionData(client, { login: LOGIN, now: NOW });

    const recentCall = calls.filter((c) => c.query === YEAR_SUMMARY_QUERY)[2];
    assert.equal(recentCall?.variables["to"], NOW.toISOString());
    assert.equal(recentCall?.variables["from"]?.slice(0, 10), "2025-12-10");
    assert.equal(data.activityRange.from, "2025-12-10");
    // The fake answers a window by the year it starts in: 2025 gives total 25.
    assert.equal(data.recent.total, 25);
    assert.equal(data.recent.commits, 1);
    assert.ok(!("year" in data.recent));
  });

  it("adds the same repository from four windows into one", async () => {
    const { client } = fakeClient([2026]);
    const data = await fetchContributionData(client, { login: LOGIN, now: NOW });
    // The fake returns the same commit day in every window, so the four answers add up.
    assert.deepEqual(data.repositories[0]?.commitDays, [{ date: "2026-11-01", count: 8 }]);
  });

  it("throws a clear error for an unknown user", async () => {
    const { client } = fakeClient(null);
    await assert.rejects(() => fetchContributionData(client, { login: "nobody", now: NOW }), /"nobody" was not found/);
  });

  it("works for an account without any contribution year", async () => {
    const { client } = fakeClient([]);
    const data = await fetchContributionData(client, { login: LOGIN, now: NOW });
    assert.deepEqual(data.years, []);
    assert.deepEqual(data.days, []);
  });
});
