// The HTML shell of the interactive page: styles, the empty containers that src/site/main.ts fills,
// the data as JSON, and the bundled script. One self-contained file, no network requests.

import type { ContributionData } from "../core/data.ts";
import { formatDate } from "../core/dates.ts";
import { escapeXml } from "../render/escape.ts";
import { NO_PROJECT, type ProjectInfo } from "./project.ts";
import { PORTRAIT_MAX_WIDTH } from "../render/scene.ts";

const STYLES = `
/* The calendar fills the panel; the numbers, the color key and the languages sit in its empty corners (contributions and runs stacked in the upper right, the languages in the lower left, the color key in the lower right). Below 1100px everything stacks. */
:root{--bg:#fff;--fg:#1f2328;--muted:#656d76;--border:#d0d7de;--panel:#f6f8fa;--plate:#eaeef2;--accent:#168aad;--stage:radial-gradient(ellipse 66% 62% at 50% 50%,rgba(22,138,173,.34) 0%,rgba(22,138,173,.16) 45%,rgba(22,138,173,0) 82%),radial-gradient(ellipse at 50% 40%,#f4f9fc 0%,#e3eaf0 100%)}
@media (prefers-color-scheme:dark){:root{--bg:#0d1117;--fg:#e6edf3;--muted:#8b949e;--border:#30363d;--panel:#161b22;--plate:#161b22;--accent:#76c893;--stage:radial-gradient(ellipse 62% 58% at 50% 50%,rgba(52,160,164,.24) 0%,rgba(52,160,164,.09) 45%,rgba(52,160,164,0) 78%),radial-gradient(ellipse at 50% 40%,#1b2230 0%,#0d1117 100%)}}
*{box-sizing:border-box}
body{margin:0;padding:24px 16px;background:var(--bg);color:var(--fg);font-family:-apple-system,BlinkMacSystemFont,"Segoe UI",Helvetica,Arial,sans-serif}
main{max-width:1288px;margin:0 auto}
.head{display:flex;align-items:center;justify-content:space-between;gap:12px 16px;margin-bottom:14px}
h1{font-size:30px;font-weight:800;letter-spacing:-.01em;line-height:1.15;margin:0}
.side{position:relative}
#help{width:38px;height:38px;padding:0;border:2px solid var(--accent);border-radius:50%;color:var(--accent);font-size:22px;font-weight:800;line-height:1}
#help:hover,#help[aria-expanded="true"]{background:var(--accent);color:var(--bg)}
#helptext{position:absolute;top:100%;right:0;z-index:20;width:min(400px,calc(100vw - 32px));margin-top:8px;padding:16px 20px;border:1px solid var(--border);border-radius:12px;background:var(--bg);box-shadow:0 6px 24px rgba(0,0,0,.18);font-size:14px;line-height:1.5}
#helptext[hidden]{display:none}
#helptext h2{font-size:14px;margin:0 0 6px}
#helptext h2:not(:first-child){margin-top:14px}
#helptext p{margin:0}
#helptext ul{margin:0;padding-left:18px}
#helptext li+li{margin-top:4px}
.foot{display:flex;flex-wrap:wrap;justify-content:space-between;gap:4px 24px;margin:14px 2px 0;font-size:13px;color:var(--muted)}
.foot a{color:var(--accent);text-decoration:none}
.foot a:hover{text-decoration:underline}

h2{font-size:17px;font-weight:650;margin:0 0 14px}
button{font:inherit;padding:4px 6px;margin:0;border:1px solid transparent;border-radius:6px;background:transparent;color:var(--fg);cursor:pointer}
button:hover{background:rgba(128,128,128,.12)}
.panel{border:1px solid var(--border);border-radius:12px;background:var(--panel)}
.box{padding:20px 26px;border:1px solid var(--border);border-radius:14px;background:var(--bg);box-shadow:0 1px 4px rgba(0,0,0,.08)}
#layout{display:grid;gap:16px}
#stage,#cards{grid-area:1/1}
#stage{overflow:hidden}
#scene{width:100%;height:auto;max-height:875px;display:block;user-select:none;background:var(--stage)}
.plate{fill:var(--plate);stroke:var(--border);stroke-width:1}
.mlabel{fill:var(--muted);font-size:11px;pointer-events:none}
#folds{display:none}
#cards{z-index:1;pointer-events:none;display:grid;grid-template-columns:auto 1fr auto;grid-template-rows:auto 1fr auto;gap:8px;padding:20px 24px}
#contributions{grid-area:1/3;justify-self:end}
#runs{grid-area:2/3;justify-self:end;align-self:start;margin-top:8px}
.stats{display:flex;gap:34px}
.stat[data-from]{margin:-6px -8px;padding:6px 8px;border-radius:10px;pointer-events:auto;outline:none;transition:background .12s}
.stat[data-from]{cursor:pointer}
.stat[data-from]:hover,.stat[data-from]:focus-visible{background:color-mix(in srgb,var(--accent) 14%,transparent)}
.stat.pinned,.stat.pinned:hover{background:color-mix(in srgb,var(--accent) 24%,transparent);box-shadow:inset 0 0 0 1px var(--accent)}
.stat .numrow{display:flex;align-items:baseline;gap:8px}
.stat .big{font-size:48px;font-weight:700;line-height:1.05;color:var(--accent)}
.stat .unit{font-size:18px;font-weight:600;color:var(--accent)}
.stat .label{font-size:16px;font-weight:650;margin-top:6px}
.stat .sub{font-size:13px;color:var(--muted);margin-top:3px;white-space:nowrap}
#info{grid-area:3/1/4/4;align-self:end;justify-self:center;max-width:540px;margin:0 0 16px;padding:10px 16px;border:1px solid var(--border);border-radius:12px;background:var(--bg);box-shadow:0 1px 4px rgba(0,0,0,.08);text-align:center;font-size:14px}
#info:empty{display:none}
#info strong{font-size:15px}
#info .count{margin-left:10px;font-weight:650;color:var(--accent)}
#info .dl{display:flex;flex-wrap:wrap;justify-content:center;gap:6px;margin-top:8px;font-size:13px}
#info .chip{display:inline-flex;align-items:center;gap:6px;padding:3px 10px;border:1px solid var(--border);border-radius:999px;background:var(--panel)}
#info .chip i{width:9px;height:9px;border-radius:50%}
#info .pin{margin-top:6px;font-size:12px;color:var(--muted)}
#scene.hovering g[data-i]{opacity:.4}
#scene:focus-visible{outline:2px solid var(--accent);outline-offset:-2px}
#scene g[data-i]{transition:opacity .12s}
#scene g[data-i]{cursor:pointer}
@keyframes rise{from{opacity:0;transform:translateY(14px)}to{opacity:1;transform:none}}
@keyframes fade{from{opacity:0}to{opacity:1}}
#scene.intro .plate,#scene.intro #tiles,#scene.intro #boxes g[data-e]{animation:fade .3s ease-out backwards}
#scene.intro #boxes g[data-i]:not([data-e]){animation:rise .5s cubic-bezier(.2,.7,.2,1) backwards;animation-delay:var(--d)}
@media (prefers-reduced-motion:reduce){#scene.intro .plate,#scene.intro #boxes g[data-i]{animation:none}}
#pin,#hover{pointer-events:none}
#pin g,#hover g{opacity:1!important}
#pin polygon,#hover polygon{stroke:var(--fg);stroke-width:1;stroke-linejoin:round}
#legend{grid-area:3/3;align-self:end;justify-self:end;display:flex;align-items:center;gap:6px;font-size:15px;color:var(--muted);margin:0 24px 16px 0}
.steps{display:flex;gap:4px}
.step{width:16.5px;height:16.5px;border-radius:3px}
#langpanel{grid-area:3/1;align-self:end;justify-self:start;pointer-events:auto;width:290px;padding:18px 20px}
#langs{display:grid;grid-template-columns:1fr;gap:2px}
.langnote{margin:0 0 8px;font-size:13px;line-height:1.35;color:var(--muted)}
button.lang{display:grid;grid-template-columns:14px 1fr auto;gap:3px 8px;align-items:center;text-align:left;width:100%;font-size:14px}
button.lang[aria-pressed="true"]{border-color:var(--fg);background:rgba(128,128,128,.15)}
.swatch{width:12px;height:12px;border-radius:3px}
.bar{grid-column:1/-1;height:4px;background:rgba(128,128,128,.2);border-radius:2px;overflow:hidden}
.bar span{display:block;height:100%}
.amount{font-size:13px;color:var(--muted);text-align:right;white-space:nowrap}
@media (max-width:1100px){#layout{grid-template-columns:repeat(auto-fit,minmax(min(100%,440px),1fr))}#cards{grid-area:auto;pointer-events:auto;display:contents}#stage{grid-area:1/1/2/-1}#legend{grid-area:1/1/2/-1;z-index:1;justify-self:end;align-self:end;margin:0 14px 10px 0}#contributions,#runs,#langpanel{grid-area:auto;justify-self:start;align-self:start;margin:0}#info{grid-area:auto;position:fixed;left:50%;bottom:12px;transform:translateX(-50%);z-index:5;width:max-content;max-width:calc(100% - 24px);margin:0;pointer-events:none}#langpanel{width:auto}#langs{grid-template-columns:repeat(auto-fill,minmax(230px,1fr))}}
/* Upright screens (phones, tablets): the same composition as on a computer, only smaller. The calendar is drawn from a taller angle (see PORTRAIT_VIEW), so it fills the panel and leaves the corners free: the two number groups in the upper right, the languages in the lower left, the color key in the lower right. */
@media (max-width:${PORTRAIT_MAX_WIDTH}px){
#layout{grid-template-columns:minmax(0,1fr)}
#stage,#cards{grid-area:1/1}
#cards{pointer-events:none;display:grid;grid-template-columns:auto 1fr auto;grid-template-rows:auto 1fr auto;gap:6px;padding:8px}
#contributions{grid-area:1/3;justify-self:end;align-self:start;margin:0}#runs{grid-area:2/3;justify-self:end;align-self:start;margin:0}
#langpanel{grid-area:3/1/4/3;justify-self:start;align-self:end;width:auto;padding:10px 12px;border-radius:10px}#langs{grid-template-columns:1fr}
#legend{grid-area:3/3;justify-self:end;align-self:end;z-index:auto;font-size:12px;gap:5px;margin:0 4px 2px 0}.steps{gap:3px}.step{width:12px;height:12px;border-radius:2px}
#contributions .box,#runs .box{padding:10px 14px;border-radius:10px}#contributions h2,#runs h2,#langpanel h2{font-size:12px;margin:0 0 6px}
.stats{gap:14px}.stat[data-from]{margin:-4px -6px;padding:4px 6px}.stat .numrow{gap:4px}.stat .big{font-size:30px}.stat .unit{font-size:12px}.stat .label{font-size:12px;margin-top:2px}.stat .sub{font-size:10px;margin-top:1px;white-space:normal}
button.lang{font-size:12px;gap:2px 6px;grid-template-columns:10px 1fr auto}.swatch{width:10px;height:10px}.amount{font-size:11px}.bar{height:3px}
.foot{justify-content:center;text-align:center}
}
/* Phones: the calendar fills the width and the day card sits right under it. The number groups and the languages are folded into three small tabs stacked in the calendar's lower left corner; a tab opens its group in their place (the other tabs step aside, the open tab stays as the way to fold it), over the calendar, and choosing something inside it (a day, a run, a language) keeps it open until that is cleared. */
@media (max-width:560px){
body{padding:16px 12px}h1{font-size:26px}
#layout{gap:8px}
#cards{display:contents;pointer-events:auto}
#folds{display:flex;flex-direction:column;align-items:flex-start;grid-area:1/1;justify-self:start;align-self:end;gap:6px;margin:8px;z-index:3}
button.fold{display:inline-flex;align-items:center;gap:6px;padding:6px 11px;border:1px solid var(--border);border-radius:999px;background:var(--bg);font-size:12px;font-weight:650;box-shadow:0 1px 3px rgba(0,0,0,.1)}
button.fold[aria-expanded="true"]{border-color:var(--accent);color:var(--accent)}
#folds.has-open button.fold:not([aria-expanded="true"]){display:none}
button.fold.active::after{content:"";width:7px;height:7px;border-radius:50%;background:var(--accent)}
#contributions,#runs,#langpanel{display:none;grid-area:1/1;justify-self:start;align-self:end;margin:0 8px 48px;z-index:2}
#contributions.open,#runs.open,#langpanel.open{display:block}
#contributions .box,#runs .box{padding:10px 14px;border-radius:10px}
#langpanel.open{width:min(250px,calc(100% - 16px));max-height:calc(100% - 64px);overflow-y:auto;padding:10px 12px;border-radius:10px}
#legend{grid-area:1/1;justify-self:end;align-self:start;margin:8px 8px 0 0;z-index:2;font-size:10px;gap:4px;pointer-events:none}.step{width:10px;height:10px}
#info{grid-area:2/1;justify-self:stretch;position:static;transform:none;left:auto;bottom:auto;width:auto;max-width:none;margin:0;z-index:auto;pointer-events:auto;min-height:112px;display:flex;flex-direction:column;justify-content:center}
#info:empty{display:flex;color:var(--muted);box-shadow:none;font-size:13px}
#info:empty::before{content:"Tap a day to see its details"}
}
`;

/** JSON that is safe inside <script type="application/json">: "<" can never start a closing tag or a comment. */
export function jsonForScript(data: ContributionData): string {
  return JSON.stringify(data).replace(/</g, "\\u003c");
}

export function renderSitePage(data: ContributionData, script: string, project: ProjectInfo = NO_PROJECT): string {
  const login = escapeXml(data.login);
  const title = `${login}'s Contribution Towers`;
  const updated = formatDate(data.generatedAt.slice(0, 10), true);
  // The demo year is fictional: no link to an account (there is none), and a plain word that the data is made up.
  const footerText = data.demo
    ? `Updated ${updated} · Demo: fictional data, no real account`
    : `Updated ${updated} · <a href="https://github.com/${encodeURIComponent(data.login)}">${login} on GitHub</a>`;
  // A link to the project and its license, read from package.json: a copy of the repository keeps pointing to the original.
  const projectNote = project.url
    ? `\n    <span>Made with <a href="${escapeXml(project.url)}">Contribution Towers</a>${project.license ? ` · ${escapeXml(project.license)} license` : ""}</span>`
    : "";
  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${title}</title>
<style>${STYLES}</style>
</head>
<body>
<main>
  <div class="head">
    <div class="intro">
      <h1>${title}</h1>
    </div>
    <div class="side">
      <button id="help" type="button" aria-expanded="false" aria-controls="helptext" aria-label="About this page" title="About this page">?</button>
      <div id="helptext" role="region" aria-label="About this page" hidden>
        <h2>What this is</h2>
        <p>GitHub activity over the last year. Each tower is one day: the taller and brighter it is, the more contributions.</p>
        <h2>What you can do</h2>
        <ul>
          <li>Hover a day for details; click it to keep it open (click it again or press Esc to clear).</li>
          <li>With the keyboard, move between days with the arrow keys and press Enter to keep one open.</li>
          <li>Click a language to light up the days it appears on.</li>
          <li>Hover or click Busiest day, Longest run or Current run to highlight those days.</li>
          <li>On a phone, the three tabs in the lower left open Contributions, Runs and Languages.</li>
        </ul>
        <h2>About the data</h2>
        <ul>
          <li>Contributions are what GitHub counts on its calendar, such as commits, pull requests, issues, reviews and discussions.</li>
          <li>All numbers, including the runs, cover the same twelve months as the calendar.</li>
          <li>Contributions to private repositories are counted, but GitHub shows only a number for them.</li>
          <li>Languages are estimated from the language shares of each repository. “Other activity” is the rest: commits to less common languages or to no language at all, and the other contributions GitHub counts, such as pull requests, issues, reviews and private work.</li>
        </ul>
      </div>
    </div>
  </div>
  <div id="layout">
    <section id="cards">
      <div id="folds"></div>
      <div id="contributions"></div>
      <div id="runs"></div>
      <div id="info" aria-live="polite"></div>
      <div id="legend"></div>
      <section id="langpanel" class="box">
        <h2>Languages</h2>
        <div id="langs"></div>
      </section>
    </section>
    <div id="stage" class="panel">
      <svg id="scene" viewBox="-480 -290 960 560" tabindex="0" role="group" aria-label="3D contribution calendar. Use the arrow keys to move between days and Enter to keep a day open."></svg>
    </div>
  </div>
  <footer class="foot">
    <span>${footerText}</span>${projectNote}
  </footer>
</main>
<script type="application/json" id="data">${jsonForScript(data)}</script>
<script>${script}</script>
</body>
</html>
`;
}
