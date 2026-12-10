// The HTML shell of the interactive page: styles, the empty containers that src/site/main.ts fills,
// the data as JSON, and the bundled script. One self-contained file, no network requests.

import type { ContributionData } from "../core/data.ts";

const STYLES = `
:root{--bg:#fff;--fg:#1f2328;--muted:#656d76;--border:#d0d7de;--panel:#f6f8fa;--plate:#eaeef2;--accent:#2da44e;--stage:radial-gradient(ellipse at 50% 40%,#fff 0%,#eef1f5 100%)}
@media (prefers-color-scheme:dark){:root{--bg:#0d1117;--fg:#e6edf3;--muted:#8b949e;--border:#30363d;--panel:#161b22;--plate:#161b22;--accent:#3fb950;--stage:radial-gradient(ellipse at 50% 40%,#1b2230 0%,#0d1117 100%)}}
*{box-sizing:border-box}
body{margin:0;padding:24px 16px;background:var(--bg);color:var(--fg);font-family:-apple-system,BlinkMacSystemFont,"Segoe UI",Helvetica,Arial,sans-serif}
main{max-width:1440px;margin:0 auto}
h1{font-size:22px;margin:0 0 4px}
h2{font-size:14px;margin:0 0 8px}
p.sub{margin:0 0 16px;color:var(--muted);font-size:14px}
button{font:inherit;padding:6px 12px;margin:0;border:1px solid var(--border);border-radius:6px;background:transparent;color:var(--fg);cursor:pointer}
button:hover{background:rgba(128,128,128,.12)}
.panel{border:1px solid var(--border);border-radius:12px;background:var(--panel);padding:16px}
.note{font-size:12px;color:var(--muted);margin:8px 0 0}
#layout{display:grid;grid-template-columns:200px minmax(0,1fr) 300px;gap:16px;align-items:start}
#cards{display:grid;gap:12px}
.card{border:1px solid var(--border);border-radius:12px;background:var(--panel);padding:14px 12px;text-align:center}
.card .num{font-size:30px;font-weight:650;line-height:1.1}
.card .name{font-size:13px;margin-top:4px}
.card .sub{font-size:12px;color:var(--muted);margin-top:2px}
#stage{position:relative;padding:0;overflow:hidden;container-type:inline-size;container-name:stage}
#scene{width:100%;height:auto;display:block;user-select:none;background:var(--stage)}
.plate{fill:var(--plate);stroke:var(--border);stroke-width:1}
.mlabel{fill:var(--muted);font-size:11px;pointer-events:none}
#radarbox{position:absolute;top:12px;right:12px;width:290px;padding:10px 12px}
#bar{display:flex;flex-wrap:wrap;align-items:center;gap:12px;padding:12px 16px;border-top:1px solid var(--border)}
#info{flex:1 1 240px;font-size:14px;min-height:1.4em}
#legend{display:flex;align-items:center;gap:8px;font-size:12px;color:var(--muted)}
#legend .ramp{width:120px;height:10px;border-radius:5px}
@container stage (max-width:820px){#radarbox{position:static;width:auto;margin:12px 16px 0}}
#radar svg{width:100%;height:auto;display:block}
.rring{fill:none;stroke:var(--border);stroke-width:1}
.rline{stroke:var(--border);stroke-width:1}
.rarea{fill:var(--accent);fill-opacity:.28;stroke:var(--accent);stroke-width:2;stroke-linejoin:round}
.rdot{fill:var(--accent)}
.rlabel{fill:var(--fg);font-size:12px}
.rcount{fill:var(--muted)}
#langs{display:grid;gap:6px}
button.lang{display:grid;grid-template-columns:14px 1fr auto;gap:4px 10px;align-items:center;text-align:left;width:100%}
button.lang[aria-pressed="true"]{border-color:var(--fg);background:rgba(128,128,128,.15)}
.swatch{width:12px;height:12px;border-radius:3px}
.bar{grid-column:1/-1;height:6px;background:rgba(128,128,128,.2);border-radius:3px;overflow:hidden}
.bar span{display:block;height:100%}
.amount{font-size:13px;color:var(--muted);text-align:right;white-space:nowrap}
#langinfo{min-height:1.4em;margin-top:8px;font-size:14px}
@media (max-width:1100px){#layout{grid-template-columns:1fr}#cards{grid-template-columns:repeat(4,1fr)}#radarbox{position:static;width:auto;margin:12px 16px 0}}
@media (max-width:560px){#cards{grid-template-columns:repeat(2,1fr)}}
`;

/** JSON that is safe inside <script type="application/json">: "<" can never start a closing tag or a comment. */
export function jsonForScript(data: ContributionData): string {
  return JSON.stringify(data).replace(/</g, "\\u003c");
}

export function renderSitePage(data: ContributionData, script: string): string {
  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Contribution calendar</title>
<style>${STYLES}</style>
</head>
<body>
<main>
  <h1>Contribution calendar</h1>
  <p class="sub">Hover a day for details. Click a language to light up the days it appears on.</p>
  <div id="layout">
    <aside id="cards"></aside>
    <div id="stage" class="panel">
      <svg id="scene" viewBox="-480 -290 960 560" role="img" aria-label="3D contribution calendar"></svg>
      <div id="radarbox">
        <h2>Activity</h2>
        <div id="radar"></div>
        <p class="note">Scaled by square root; the counts are exact.</p>
      </div>
      <div id="bar">
        <div id="info"></div>
        <div id="legend"></div>
      </div>
    </div>
    <aside class="panel">
      <h2>Languages</h2>
      <div id="langs"></div>
      <div id="langinfo"></div>
      <p class="note">Estimated per repository: the commits of a day are split by the language shares of that repository. Other activity (private work, issues, pull requests, reviews, repositories without language data) is shown separately.</p>
    </aside>
  </div>
</main>
<script type="application/json" id="data">${jsonForScript(data)}</script>
<script>${script}</script>
</body>
</html>
`;
}
