import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { DEMO_LOGIN, demoData } from "../src/core/demo.ts";
import { addDays } from "../src/core/dates.ts";
import { estimateLanguages } from "../src/core/languages.ts";
import { activeDayCount, bestDay } from "../src/core/stats.ts";
import { streaks } from "../src/core/streaks.ts";
import { MAX_SVG_BYTES, renderReadmeSvg } from "../src/render/readme-svg.ts";

const NOW = new Date("2026-12-13T09:00:00Z");

describe("demoData", () => {
  const data = demoData(NOW);

  it("is a full year of 366 days that ends today, in order", () => {
    assert.equal(data.days.length, 366);
    assert.equal(data.days.at(-1)?.date, "2026-12-13");
    assert.equal(data.activityRange.to, "2026-12-13");
    assert.equal(data.activityRange.from, addDays("2026-12-13", -365));
    assert.deepEqual(data.days.map((d) => d.date), [...data.days.map((d) => d.date)].sort());
  });

  it("gives the same year for the same date, and shifts with the date", () => {
    assert.deepEqual(demoData(NOW), data);
    assert.deepEqual(demoData(new Date("2026-12-13T23:00:00Z")), data, "the time of day does not matter");
    assert.notDeepEqual(demoData(new Date("2026-12-14T09:00:00Z")).days.map((d) => d.count), data.days.map((d) => d.count));
  });

  it("is marked as a demo, so the page can say so; fetched data never is", () => {
    assert.equal(data.demo, true);
  });

  it("is made up: a fictional login and no real repository names", () => {
    assert.equal(data.login, DEMO_LOGIN);
    for (const repo of data.repositories) assert.ok(repo.name === null || repo.name.startsWith(`${DEMO_LOGIN}/`));
    assert.ok(data.repositories.some((r) => r.isPrivate && r.name === null), "a private repository, without its name");
  });

  it("has an eventful year: many active days, a long run, a big day, a current run, a quiet fortnight", () => {
    assert.ok(activeDayCount(data.days) > 170 && activeDayCount(data.days) < 300);
    const run = streaks(data.days, "2026-12-13");
    assert.ok(run.longest.length >= 23, `longest ${run.longest.length}`);
    assert.equal(run.current.length, 9);
    assert.ok((bestDay(data.days)?.count ?? 0) >= 30);
    let quiet = 0;
    let longestQuiet = 0;
    for (const d of data.days) {
      quiet = d.count === 0 ? quiet + 1 : 0;
      longestQuiet = Math.max(longestQuiet, quiet);
    }
    assert.ok(longestQuiet >= 14, "a vacation");
  });

  it("adds up like GitHub's numbers: the parts make the total, and the total is the sum of the days", () => {
    const sum = data.days.reduce((s, d) => s + d.count, 0);
    const r = data.recent;
    assert.equal(r.total, sum);
    assert.equal(r.commits + r.issues + r.pullRequests + r.reviews + r.repositories + r.restricted, r.total);
    for (const value of Object.values(r)) assert.ok(value >= 0 && Number.isInteger(value));
  });

  it("never puts more commits on a day than the day has contributions", () => {
    const perDay = new Map<string, number>();
    for (const repo of data.repositories) for (const d of repo.commitDays) perDay.set(d.date, (perDay.get(d.date) ?? 0) + d.count);
    const counts = new Map(data.days.map((d) => [d.date, d.count]));
    for (const [date, commits] of perDay) assert.ok(commits <= (counts.get(date) ?? 0), date);
    assert.equal([...perDay.values()].reduce((a, b) => a + b, 0), data.recent.commits);
  });

  it("shows many languages, with the other activity last", () => {
    const languages = estimateLanguages(data.repositories, data.days, data.activityRange);
    assert.ok(languages.length >= 9, `${languages.length} entries`);
    assert.equal(languages.at(-1)?.other, true);
    assert.ok(languages.filter((l) => !l.other).every((l) => /^#[0-9a-fA-F]{6}$/.test(l.color)));
  });

  it("makes an image within the size budget", () => {
    const svg = renderReadmeSvg(data);
    assert.ok(Buffer.byteLength(svg) < MAX_SVG_BYTES, `${Buffer.byteLength(svg)} bytes`);
    assert.doesNotMatch(svg, /NaN|undefined/);
  });
});
