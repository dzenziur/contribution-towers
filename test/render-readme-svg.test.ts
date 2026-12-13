import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { MAX_SVG_BYTES, renderReadmeSvg } from "../src/render/readme-svg.ts";
import { demoData } from "../src/core/demo.ts";
import { barShares, estimateLanguages, languageAmount, listedLanguages, NO_LANGUAGE_NOTE } from "../src/core/languages.ts";
import { daysInRange, peakCount } from "../src/core/stats.ts";
import { statGroups } from "../src/core/summary.ts";
import { sampleData } from "./fixtures.ts";

describe("renderReadmeSvg", () => {
  const svg = renderReadmeSvg(sampleData());

  it("is one self-contained SVG document", () => {
    assert.ok(svg.startsWith("<svg "));
    assert.ok(svg.endsWith("</svg>"));
    assert.match(svg, /viewBox="0 0 880 600"/);
    assert.doesNotMatch(svg, /<script|<image|href=|@import|url\(http/, "nothing that a README renderer would block or fetch");
  });

  it("hints at the interactive page without a link inside the image", () => {
    assert.match(svg, />Interactive version/);
  });

  it("stays within the size budget", () => {
    assert.ok(Buffer.byteLength(svg) < MAX_SVG_BYTES, `${Buffer.byteLength(svg)} bytes`);
  });

  it("has a dark theme, reduced-motion handling and the animation", () => {
    assert.match(svg, /@media \(prefers-color-scheme:dark\)/);
    assert.match(svg, /@media \(prefers-reduced-motion:reduce\)/);
    assert.match(svg, /@keyframes loop/);
  });

  it("loops a few times and then stays: the last keyframe is the finished picture, and the animation is not set to repeat", () => {
    assert.match(svg, /100%\{opacity:1;transform:none\}/);
    assert.doesNotMatch(svg, /infinite/, "it must come to rest, not run for ever");
    assert.match(svg, /\.b\{animation:loop \d+ms linear both\}/);
  });

  it("draws a flat tile for every day and a tower on top for each day with contributions", () => {
    const days = sampleData().days;
    assert.equal(svg.match(/<g><polygon class="e\d"/g)?.length, days.length, "one tile per day, so the empty calendar shows between the plays");
    assert.equal(svg.match(/<g class="b l\d+ d\d+"/g)?.length, days.filter((d) => d.count > 0).length);
  });

  it("shows the totals and the streaks in text and in the description", () => {
    const total = sampleData().recent.total;
    assert.match(svg, new RegExp(`>${total}</text>`));
    for (const name of ["Contributions", "Total", "Busiest day", "Active days", "Runs", "Longest run", "Current run"]) {
      assert.ok(svg.includes(`>${name}`), `missing ${name}`);
    }
    assert.match(svg, new RegExp(`aria-label="${total} contributions`));
  });

  it("colors the towers with the ramp of each theme through CSS, not on every polygon", () => {
    assert.doesNotMatch(svg, /<polygon fill=/);
    assert.match(svg, /\.l\d+ \.k0\{fill:#[0-9a-f]{6}\}/);
    const dark = svg.slice(svg.indexOf("@media (prefers-color-scheme:dark){.g0"));
    assert.match(dark, /\.l\d+ \.k0\{fill:#[0-9a-f]{6}\}/, "a second set of colors for the dark theme");
  });

  it("gives every tower a start delay through a shared class, so the towers rise one after another", () => {
    const used = new Set([...svg.matchAll(/<g class="b l\d+ (d\d+)"/g)].map((m) => m[1]));
    assert.ok(used.size > 5, "several different moments, not one");
    for (const cls of used) assert.match(svg, new RegExp(`\\.${cls}\\{animation-delay:-\\d+ms\\}`), `a rule for ${cls}`);
  });

  it("has a soft glow behind the calendar in the colors of each theme", () => {
    assert.match(svg, /<radialGradient id="glow"/);
    assert.match(svg, /fill="url\(#glow\)"/);
    assert.match(svg, /\.g0,\.g1,\.g2\{stop-color:#168aad\}/);
    assert.match(svg, /@media \(prefers-color-scheme:dark\)\{\.g0,\.g1,\.g2\{stop-color:#34a0a4\}/);
    assert.ok(svg.indexOf('fill="url(#glow)"') < svg.indexOf('class="plate"'), "the glow lies under the calendar");
  });

  it("escapes a language name that contains markup", () => {
    assert.doesNotMatch(svg, /<script>alert/);
    assert.match(svg, /&lt;script&gt;alert/, 'the name is shown escaped (it may be cut short for the layout)');
  });

  it("never prints NaN or undefined", () => {
    assert.doesNotMatch(svg, /NaN|undefined/);
  });

  it("does not contain the name of a private repository or the login", () => {
    const data = sampleData();
    data.repositories[1]!.name = null;
    const output = renderReadmeSvg(data);
    assert.ok(!output.includes("octo-example"));
  });

  it("renders an account without any days", () => {
    const empty = renderReadmeSvg(sampleData({ days: [], repositories: [], recent: { total: 0, commits: 0, issues: 0, pullRequests: 0, reviews: 0, repositories: 0, restricted: 0 } }));
    assert.ok(empty.startsWith("<svg "));
    assert.doesNotMatch(empty, /NaN|undefined|Infinity/);
    assert.ok(empty.includes(NO_LANGUAGE_NOTE));
    assert.doesNotMatch(empty, />Other activity</, "no contributions, so no row of them");
  });
});

describe("the languages in the README image", () => {
  const rows = (svg: string): { name: string; amount: string }[] =>
    [...svg.matchAll(/<text class="lname"[^>]*>([^<]*)<\/text><text class="lamt"[^>]*>([^<]*)<\/text>/g)].map((m) => ({ name: m[1]!, amount: m[2]! }));

  it("shows commit counts, not percents, and ends with the other activity", () => {
    const list = rows(renderReadmeSvg(demoData(new Date("2026-12-13T09:00:00Z"))));
    assert.ok(list.length > 0);
    for (const row of list) assert.doesNotMatch(row.amount, /%/);
    assert.match(list[0]!.amount, /^~\d+ commits?$/);
    assert.equal(list.at(-1)?.name, "Other activity");
    assert.match(list.at(-1)!.amount, /^\d+ contributions?$/);
  });

  it("lists the same rows as the page does: nine languages and the other activity at most", () => {
    const data = demoData(new Date("2026-12-13T09:00:00Z"));
    const expected = listedLanguages(estimateLanguages(data.repositories, data.days, data.activityRange)).filter((l) => l.commits > 0);
    const list = rows(renderReadmeSvg(data));
    assert.equal(list.length, 10);
    assert.deepEqual(list.map((r) => r.name), expected.map((l) => l.name));
    assert.deepEqual(list.map((r) => r.amount), expected.map(languageAmount));
  });

  it("for an account with contributions but no commits shows the note and the other activity with its count", () => {
    const svg = renderReadmeSvg(sampleData({ repositories: [] }));
    assert.ok(svg.includes(NO_LANGUAGE_NOTE));
    assert.match(svg, />Other activity<\/text><text class="lamt"[^>]*>\d+ contributions<\/text>/);
  });
});

describe("the image says the same as the page", () => {
  const decode = (text: string): string => text.replaceAll("&lt;", "<").replaceAll("&gt;", ">").replaceAll("&quot;", '"').replaceAll("&#39;", "'").replaceAll("&amp;", "&");

  // The page and the image must not drift apart: every text in the image is one the page shows too (the cards and the language
  // list are built from the same functions), except the hint that sends a reader of the README to the page.
  it("has no text of its own except the hint to the interactive page", () => {
    for (const data of [demoData(new Date("2026-12-13T09:00:00Z")), sampleData(), sampleData({ repositories: [] })]) {
      const svg = renderReadmeSvg(data);
      const nodes = [...svg.matchAll(/<text[^>]*>([\s\S]*?)<\/text>/g)].map((m) => decode(m[1]!.replace(/<[^>]+>/g, "")));
      const rangeDays = daysInRange(data.days, data.activityRange.from, data.activityRange.to);
      const allowed = new Set<string>(["", "Languages", "Interactive version →", "1", String(peakCount(rangeDays)), NO_LANGUAGE_NOTE]);
      for (const group of statGroups(data, rangeDays)) {
        allowed.add(group.title);
        for (const item of group.items) for (const text of [item.name, item.value, `${item.value}${item.unit}`, item.sub]) allowed.add(text);
      }
      const listed = listedLanguages(estimateLanguages(data.repositories, data.days, data.activityRange)).filter((l) => l.commits > 0);
      for (const language of listed) for (const text of [language.name, languageAmount(language)]) allowed.add(text);
      // The one deliberate difference: a very long language name is cut with "…" in the image, which cannot shorten text by itself.
      const known = (node: string): boolean => allowed.has(node) || (node.endsWith("…") && [...allowed].some((a) => a.startsWith(node.slice(0, -1))));
      for (const node of nodes) assert.ok(known(node), `the image has a text the page does not: "${node}"`);
    }
  });

  it("calls the language card just \"Languages\", like the page", () => {
    const svg = renderReadmeSvg(sampleData());
    assert.match(svg, /class="title"[^>]*>Languages<\/text>/);
    assert.doesNotMatch(svg, /estimated/);
  });

  it("draws each bar as the row's share of all contributions, as the page does", () => {
    const data = demoData(new Date("2026-12-13T09:00:00Z"));
    const svg = renderReadmeSvg(data);
    const listed = listedLanguages(estimateLanguages(data.repositories, data.days, data.activityRange)).filter((l) => l.commits > 0);
    const widths = [...svg.matchAll(/<rect x="[\d.]+" y="[\d.]+" width="([\d.]+)" height="3" rx="1.5" fill="#/g)].map((m) => Number(m[1]));
    const expected = barShares(listed).map((share) => share * 200);
    assert.equal(widths.length, expected.length);
    // the image writes a length with one decimal
    widths.forEach((w, i) => assert.ok(Math.abs(w - expected[i]!) < 0.06, `bar ${i}: ${w} instead of ${expected[i]}`));
    assert.ok(Math.max(...widths) < 200, "no bar fills the track when the contributions are shared between rows");
  });
});

describe("the towers in the README image", () => {
  /** The demo year with four very busy days in a row of weeks, in the middle of the calendar where the Runs card is near. */
  function withPeaks() {
    const data = demoData(new Date("2026-12-13T12:00:00Z"));
    const busy = new Set(["2026-09-06", "2026-09-13", "2026-09-20", "2026-09-27"]); // one weekday row, four weeks in a row
    const days = data.days.map((d) => (busy.has(d.date) ? { ...d, count: 80 } : d));
    return { ...data, days };
  }

  /** Every point of every tower that lies inside a card, in picture units. */
  function pointsInsideCards(svg: string): number {
    const [, tx, ty] = /<g transform="translate\(([-\d.]+),([-\d.]+)\)"/.exec(svg) as unknown as [string, string, string] ?? ["", "0", "0"];
    const cards = [...svg.matchAll(/<rect class="card" x="([\d.]+)" y="([\d.]+)" width="([\d.]+)" height="([\d.]+)"/g)].map((m) => ({ x: Number(m[1]), y: Number(m[2]), w: Number(m[3]), h: Number(m[4]) }));
    let inside = 0;
    for (const m of svg.matchAll(/<polygon class="k\d" points="([^"]+)"/g)) {
      for (const pair of m[1]!.split(" ")) {
        const [px, py] = pair.split(",").map(Number) as [number, number];
        const x = px + Number(tx), y = py + Number(ty);
        if (cards.some((c) => x > c.x && x < c.x + c.w && y > c.y && y < c.y + c.h)) inside++;
      }
    }
    return inside;
  }

  it("never reach into a card, even when several very busy days stand near it", () => {
    assert.equal(pointsInsideCards(renderReadmeSvg(withPeaks())), 0);
  });

  it("do not reach into a card in the plain demo year either", () => {
    assert.equal(pointsInsideCards(renderReadmeSvg(demoData(new Date("2026-12-13T12:00:00Z")))), 0);
  });
});
