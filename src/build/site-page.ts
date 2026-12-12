// The HTML shell of the interactive page: styles, the empty containers that src/site/main.ts fills,
// the data as JSON, and the bundled script. One self-contained file, no network requests.

import type { ContributionData } from "../core/data.ts";

const STYLES = `
/* The calendar fills the panel; the numbers, the color key and the languages sit in its empty corners (contributions and runs stacked in the upper right, the languages in the lower left, the color key in the lower right). Below 1100px everything stacks. */
:root{--bg:#fff;--fg:#1f2328;--muted:#656d76;--border:#d0d7de;--panel:#f6f8fa;--plate:#eaeef2;--accent:#168aad;--stage:radial-gradient(ellipse 66% 62% at 50% 50%,rgba(22,138,173,.34) 0%,rgba(22,138,173,.16) 45%,rgba(22,138,173,0) 82%),radial-gradient(ellipse at 50% 40%,#f4f9fc 0%,#e3eaf0 100%)}
@media (prefers-color-scheme:dark){:root{--bg:#0d1117;--fg:#e6edf3;--muted:#8b949e;--border:#30363d;--panel:#161b22;--plate:#161b22;--accent:#76c893;--stage:radial-gradient(ellipse 62% 58% at 50% 50%,rgba(52,160,164,.24) 0%,rgba(52,160,164,.09) 45%,rgba(52,160,164,0) 78%),radial-gradient(ellipse at 50% 40%,#1b2230 0%,#0d1117 100%)}}
*{box-sizing:border-box}
body{margin:0;padding:24px 16px;background:var(--bg);color:var(--fg);font-family:-apple-system,BlinkMacSystemFont,"Segoe UI",Helvetica,Arial,sans-serif}
main{max-width:1288px;margin:0 auto}
h1{font-size:22px;margin:0 0 4px}
h2{font-size:17px;font-weight:650;margin:0 0 14px}
p.sub{margin:0 0 16px;color:var(--muted);font-size:14px}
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
button.lang{display:grid;grid-template-columns:14px 1fr auto;gap:3px 8px;align-items:center;text-align:left;width:100%;font-size:14px}
button.lang[aria-pressed="true"]{border-color:var(--fg);background:rgba(128,128,128,.15)}
.swatch{width:12px;height:12px;border-radius:3px}
.bar{grid-column:1/-1;height:4px;background:rgba(128,128,128,.2);border-radius:2px;overflow:hidden}
.bar span{display:block;height:100%}
.amount{font-size:13px;color:var(--muted);text-align:right;white-space:nowrap}
@media (max-width:1100px){#stage,#cards{grid-area:auto}#cards{pointer-events:auto;grid-template-columns:repeat(auto-fit,minmax(320px,1fr));grid-template-rows:none;padding:0}#contributions,#runs,#legend,#langpanel{grid-area:auto;justify-self:start;align-self:start;margin:0}#info{grid-area:auto;position:fixed;left:50%;bottom:12px;transform:translateX(-50%);z-index:5;width:max-content;max-width:calc(100% - 24px);margin:0;pointer-events:none}#langpanel{width:auto}#langs{grid-template-columns:repeat(auto-fill,minmax(230px,1fr))}}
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
    <section id="cards">
      <div id="contributions"></div>
      <div id="runs"></div>
      <div id="info"></div>
      <div id="legend"></div>
      <section id="langpanel" class="box">
        <h2>Languages</h2>
        <div id="langs"></div>
      </section>
    </section>
    <div id="stage" class="panel">
      <svg id="scene" viewBox="-480 -290 960 560" role="img" aria-label="3D contribution calendar"></svg>
    </div>
  </div>
</main>
<script type="application/json" id="data">${jsonForScript(data)}</script>
<script>${script}</script>
</body>
</html>
`;
}
