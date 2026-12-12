import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { DATA_VERSION } from "../src/core/data.ts";
import type { GraphqlClient } from "../src/github/client.ts";
import { fetchContributionData } from "../src/github/fetch-data.ts";
import { REPOSITORY_ACTIVITY_QUERY, SUMMARY_QUERY } from "../src/github/queries.ts";
import { activity, LOGIN, repo, summaryResponse } from "./fixtures.ts";

const NOW = new Date("2026-12-10T12:00:00Z");

/** A client that answers from fixtures and remembers every call. `days` is what the summary call returns. */
function fakeClient(days: { date: string; count: number }[] | null) {
  const calls: { query: string; variables: Record<string, string> }[] = [];
  const client = (async (query: string, variables: Record<string, string>) => {
    calls.push({ query, variables });
    if (query === SUMMARY_QUERY) {
      return days === null ? { user: null } : summaryResponse(days, { commits: 1 });
    }
    if (query === REPOSITORY_ACTIVITY_QUERY) {
      return activity(repo(`${LOGIN}/alpha`, [{ occurredAt: "2026-11-01T10:00:00Z", commitCount: 2 }]));
    }
    throw new Error("unexpected query");
  }) as GraphqlClient;
  return { client, calls };
}

describe("fetchContributionData", () => {
  const days = [{ date: "2026-03-01", count: 3 }, { date: "2026-11-02", count: 5 }];

  it("builds data.json from one summary call and four activity windows, and nothing else", async () => {
    const { client, calls } = fakeClient(days);
    const data = await fetchContributionData(client, { login: "octo-example", now: NOW });

    assert.equal(calls.length, 1 + 4);
    assert.equal(calls.filter((c) => c.query === SUMMARY_QUERY).length, 1);
    assert.equal(data.version, DATA_VERSION);
    assert.equal(data.login, LOGIN, "the login comes from GitHub, in its own spelling");
    assert.equal(data.generatedAt, "2026-12-10T12:00:00.000Z");
    assert.deepEqual(data.days.map((d) => d.date), ["2026-03-01", "2026-11-02"]);
    assert.equal(data.activityRange.to, "2026-12-10");
    assert.equal(data.repositories.length, 1);
    assert.deepEqual(data.warnings, []);
    assert.ok(!("years" in data), "no per-year data is kept");
  });

  it("asks for the last 12 months only: a window that ends now and starts 365 days earlier", async () => {
    const { client, calls } = fakeClient(days);
    const data = await fetchContributionData(client, { login: LOGIN, now: NOW });

    const summary = calls.find((c) => c.query === SUMMARY_QUERY);
    assert.equal(summary?.variables["to"], NOW.toISOString());
    assert.equal(summary?.variables["from"]?.slice(0, 10), "2025-12-10");
    assert.equal(data.activityRange.from, "2025-12-10");
    assert.equal(data.recent.total, 8);
    assert.equal(data.recent.commits, 1);
    assert.ok(!("year" in data.recent));
  });

  it("keeps only the days of the period, even when the calendar's weeks reach beyond it", async () => {
    const { client } = fakeClient([
      { date: "2025-12-07", count: 9 }, // the first week reaches back before the period
      { date: "2025-12-10", count: 1 },
      { date: "2026-12-10", count: 2 },
      { date: "2026-12-12", count: 4 }, // and the last week reaches forward past today
    ]);
    const data = await fetchContributionData(client, { login: LOGIN, now: NOW });
    assert.deepEqual(data.days.map((d) => d.date), ["2025-12-10", "2026-12-10"]);
  });

  it("in January still covers a whole year back: January and the months of the year before", async () => {
    const { client, calls } = fakeClient([{ date: "2026-01-05", count: 1 }, { date: "2025-02-20", count: 1 }, { date: "2025-01-03", count: 1 }]);
    const data = await fetchContributionData(client, { login: LOGIN, now: new Date("2026-01-20T12:00:00Z") });

    assert.equal(calls.filter((c) => c.query === SUMMARY_QUERY).length, 1, "still a single summary call across the new year");
    assert.equal(data.activityRange.from, "2025-01-20");
    assert.deepEqual(data.days.map((d) => d.date), ["2025-02-20", "2026-01-05"], "days from both years, in order; the one before the period is dropped");
  });

  it("adds the same repository from four windows into one", async () => {
    const { client } = fakeClient(days);
    const data = await fetchContributionData(client, { login: LOGIN, now: NOW });
    // The fake returns the same commit day in every window, so the four answers add up.
    assert.deepEqual(data.repositories[0]?.commitDays, [{ date: "2026-11-01", count: 8 }]);
  });

  it("throws a clear error for an unknown user", async () => {
    const { client } = fakeClient(null);
    await assert.rejects(() => fetchContributionData(client, { login: "nobody", now: NOW }), /"nobody" was not found/);
  });

  it("works for an account without any contributions in the period", async () => {
    const { client } = fakeClient([]);
    const data = await fetchContributionData(client, { login: LOGIN, now: NOW });
    assert.deepEqual(data.days, []);
    assert.equal(data.recent.total, 0);
  });
});
