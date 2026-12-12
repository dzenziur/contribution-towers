import assert from "node:assert/strict";
import { describe, it } from "node:test";
import type { LanguageUsage } from "../src/core/languages.ts";
import { amountText, countText, dateText, dayCardHtml, dayLabel, dayLanguages, periodCardHtml } from "../src/render/dayinfo.ts";
import type { Cell } from "../src/render/scene.ts";

const lang = (name: string, days: Record<string, number>, other = false): LanguageUsage => ({
  name,
  color: other ? "#8b949e" : "#3572a5",
  commits: Object.values(days).reduce((a, b) => a + b, 0),
  days,
  other,
});

// 2026-05-16 is a Saturday (weekday 6).
const SATURDAY: Cell = { date: "2026-05-16", count: 18, week: 20, weekday: 6 };

describe("dayLanguages", () => {
  const languages = [
    lang("Python", { "2026-05-16": 15.4 }),
    lang("Shell", { "2026-05-16": 0.4 }),
    lang("Makefile", { "2026-05-16": 1.2 }),
    lang("Other activity", { "2026-05-16": 1.4 }, true),
  ];

  it("lists the biggest share first and puts the other activity last", () => {
    assert.deepEqual(dayLanguages(languages, "2026-05-16").map((l) => l.name), ["Python", "Makefile", "Other activity"]);
  });

  it("rounds the amounts and marks only the remainder as other", () => {
    const [python, makefile, other] = dayLanguages(languages, "2026-05-16");
    assert.equal(python?.amount, 15);
    assert.equal(makefile?.amount, 1);
    assert.equal(other?.amount, 1);
    assert.equal(other?.other, true);
    assert.equal(python?.other, false);
  });

  it("leaves out a language with less than half a commit on that day", () => {
    assert.ok(!dayLanguages(languages, "2026-05-16").some((l) => l.name === "Shell"));
  });

  it("names at most the requested number of languages but still adds the other activity", () => {
    const many = ["A", "B", "C", "D", "E"].map((n, i) => lang(n, { "2026-05-16": 10 - i }));
    const result = dayLanguages([...many, lang("Other activity", { "2026-05-16": 3 }, true)], "2026-05-16", 2);
    assert.deepEqual(result.map((l) => l.name), ["A", "B", "Other activity"]);
  });

  it("gives an empty list for a day without data", () => {
    assert.deepEqual(dayLanguages(languages, "2026-01-01"), []);
    assert.deepEqual(dayLanguages([], "2026-05-16"), []);
  });

  it("shows at least 1 for a share between a half and one", () => {
    assert.equal(dayLanguages([lang("Go", { "2026-05-16": 0.6 })], "2026-05-16")[0]?.amount, 1);
  });
});

describe("texts", () => {
  it("counts contributions with the right plural", () => {
    assert.equal(countText(0), "No contributions");
    assert.equal(countText(1), "1 contribution");
    assert.equal(countText(2), "2 contributions");
  });

  it("writes the weekday and the date", () => {
    assert.equal(dateText(SATURDAY), "Saturday, May 16, 2026");
    assert.equal(dateText({ date: "2026-05-17", weekday: 0 }), "Sunday, May 17, 2026");
  });

  it("marks estimates with a tilde and the exact other activity without one", () => {
    assert.equal(amountText({ name: "Python", color: "#000000", amount: 15, other: false }), "~15");
    assert.equal(amountText({ name: "Other activity", color: "#000000", amount: 3, other: true }), "3");
  });

  it("builds a label for screen readers that says the languages are estimated", () => {
    const label = dayLabel(SATURDAY, [{ name: "Python", color: "#3572a5", amount: 15, other: false }]);
    assert.equal(label, "Saturday, May 16, 2026: 18 contributions (Python ~15, estimated)");
    assert.equal(dayLabel({ ...SATURDAY, count: 0 }, []), "Saturday, May 16, 2026: No contributions");
  });
});

describe("dayCardHtml", () => {
  const chips = [{ name: "Python", color: "#3572a5", amount: 15, other: false }];

  it("shows the date, the count and a chip for every language, without the word estimated", () => {
    const html = dayCardHtml(SATURDAY, chips, false);
    assert.match(html, /<strong>Saturday, May 16, 2026<\/strong>/);
    assert.match(html, /18 contributions/);
    assert.match(html, /<span class="chip"><i style="background:#3572a5"><\/i>Python ~15<\/span>/);
    assert.doesNotMatch(html, /estimated/i);
    assert.doesNotMatch(html, /class="pin"/);
  });

  it("adds the note about clearing only for a selected day", () => {
    assert.match(dayCardHtml(SATURDAY, chips, true), /class="pin">Selected\. Click it again, or press Esc, to clear\./);
  });

  it("has no language row for a day without languages", () => {
    assert.doesNotMatch(dayCardHtml(SATURDAY, [], false), /class="dl"/);
  });

  it("escapes a language name that comes from GitHub", () => {
    const html = dayCardHtml(SATURDAY, [{ name: "<img src=x onerror=alert(1)>", color: "#000000", amount: 1, other: false }], false);
    assert.doesNotMatch(html, /<img/);
    assert.match(html, /&lt;img/);
  });
});

describe("periodCardHtml", () => {
  it("names the period and totals its contributions", () => {
    const html = periodCardHtml("Longest run", "May 9 → May 21", 135, false);
    assert.match(html, /<strong>Longest run: May 9 → May 21<\/strong>/);
    assert.match(html, /135 contributions/);
    assert.doesNotMatch(html, /class="pin"/);
  });

  it("uses the singular for one contribution and marks a selected period", () => {
    const html = periodCardHtml("Current run", "Dec 7", 1, true);
    assert.match(html, /1 contribution</);
    assert.match(html, /class="pin"/);
  });

  it("escapes the name and the label", () => {
    assert.doesNotMatch(periodCardHtml("<b>", "<i>", 2, false), /<b>|<i>/);
  });
});
