// A page for looking at the interactive page the way a phone, a tablet or a dark theme shows it: the built page is put
// into frames of fixed widths, once as it is and once with the dark theme forced on. A frame is as wide as the device,
// so a layout that spills out sideways shows up here, which a resized desktop window does not always reveal.
// It is a developer tool: the result is written to dist/ and never published.

import { escapeXml } from "../render/escape.ts";

export interface FrameSize {
  name: string;
  width: number;
  height: number;
}

/** The sizes to look at: small and large phones and a tablet. */
export const PREVIEW_SIZES: FrameSize[] = [
  { name: "Phone 320", width: 320, height: 700 },
  { name: "Phone 375", width: 375, height: 812 },
  { name: "Phone 414", width: 414, height: 896 },
  { name: "Tablet 768", width: 768, height: 1024 },
];

/**
 * A copy of the page that is always dark. The page asks for the dark theme in its CSS and, to pick colors in its script, in
 * `matchMedia`, so both are changed to "always". Needed because a preview pane cannot switch a local file to the dark theme.
 */
export function forceDark(page: string): string {
  return page.replaceAll("(prefers-color-scheme:dark)", "all").replaceAll("(prefers-color-scheme: dark)", "all");
}

function frames(page: string): string {
  const srcdoc = escapeXml(page); // an attribute value is decoded by the HTML parser, so the page comes out unchanged
  return PREVIEW_SIZES.map(
    (s) =>
      `<figure><div class="device" style="width:${s.width}px"><iframe title="${s.name}" style="width:${s.width}px;height:${s.height}px" srcdoc="${srcdoc}"></iframe></div>` +
      `<figcaption>${s.name} px wide</figcaption></figure>`,
  ).join("");
}

/** The preview document for a built page (`dist/index.html`). */
export function renderPreview(page: string): string {
  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<title>Preview of the page on phones and tablets</title>
<style>
body{margin:0;padding:24px;background:#d8dde3;color:#333;font:14px system-ui,sans-serif}
h1{font-size:18px;margin:0 0 4px}
h2{font-size:15px;margin:28px 0 12px}
.row{display:flex;flex-wrap:wrap;gap:28px;align-items:flex-start}
figure{margin:0}
.device{border:12px solid #1c1f24;border-radius:32px;overflow:hidden;background:#fff;box-sizing:content-box;box-shadow:0 10px 30px rgba(0,0,0,.28)}
iframe{display:block;border:0}
figcaption{margin-top:8px;text-align:center;color:#555}
</style>
</head>
<body>
<h1>Preview of the interactive page</h1>
<div>Each frame is as wide as the device. Scroll inside a frame. The dark row has the dark theme forced on.</div>
<h2>Light</h2>
<div class="row">${frames(page)}</div>
<h2>Dark</h2>
<div class="row">${frames(forceDark(page))}</div>
</body>
</html>
`;
}

// ---- A page for looking at the README image ----

/** The image with the dark rules switched off, so it is light whatever the system theme is. */
export function forceLight(svg: string): string {
  return svg.replaceAll("@media (prefers-color-scheme:dark){", "@media not all{");
}

/** The image with the dark rules always on. */
export function forceDarkImage(svg: string): string {
  return svg.replaceAll("@media (prefers-color-scheme:dark){", "@media all{");
}

const toDataUrl = (svg: string): string => `data:image/svg+xml;base64,${Buffer.from(svg).toString("base64")}`;

/**
 * A page that shows the README image the way GitHub does, as an `<img>`, on a light and on a dark background, each with a
 * Replay button (a new `<img>` starts the animation again) and a clock. `seconds` is the length of the whole animation.
 */
export function renderImagePreview(svg: string, seconds: number): string {
  const panels = [
    { id: "light", title: "Light theme", bg: "#ffffff", fg: "#1f2328", src: toDataUrl(forceLight(svg)) },
    { id: "dark", title: "Dark theme", bg: "#0d1117", fg: "#e6edf3", src: toDataUrl(forceDarkImage(svg)) },
  ];
  const blocks = panels
    .map(
      (p) =>
        `<section style="background:${p.bg};color:${p.fg}"><h2>${p.title}</h2>` +
        `<div class="stage" id="${p.id}"></div>` +
        `<p><button data-target="${p.id}">Replay</button> <span class="clock" id="${p.id}-clock"></span></p></section>`,
    )
    .join("");
  const sources = JSON.stringify(Object.fromEntries(panels.map((p) => [p.id, p.src]))).replaceAll("<", "\\u003c");
  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<title>Preview of the README image</title>
<style>
body{margin:0;padding:24px;background:#d8dde3;font:14px system-ui,sans-serif;color:#333}
h1{font-size:18px;margin:0 0 6px}
.hint{max-width:880px;margin:0 0 20px;line-height:1.5}
section{max-width:880px;padding:16px 20px 12px;margin:0 0 24px;border-radius:8px;box-shadow:0 4px 18px rgba(0,0,0,.18)}
h2{font-size:15px;margin:0 0 8px}
.stage img{display:block;width:100%;max-width:880px;height:auto}
button{font:inherit;padding:5px 14px;cursor:pointer}
.clock{margin-left:10px;font-variant-numeric:tabular-nums;opacity:.8}
</style>
</head>
<body>
<h1>Preview of the README image</h1>
<p class="hint">The picture is shown as an image, the way GitHub shows it in a README (no scripts, no hover). It plays about ${seconds} seconds: an empty
calendar, the towers rise one after another, they stay, fade out, and again, three plays in all; the last play stays. Press Replay to watch it from the start.
Turn on "reduce motion" in your system to see the still version.</p>
${blocks}
<script>
const SOURCES = ${sources};
const SECONDS = ${seconds};
function play(id) {
  const stage = document.getElementById(id);
  const img = new Image();
  img.alt = "Contribution calendar";
  img.src = SOURCES[id];
  stage.replaceChildren(img);
  const clock = document.getElementById(id + "-clock");
  const started = performance.now();
  clearInterval(stage._timer);
  stage._timer = setInterval(() => {
    const t = (performance.now() - started) / 1000;
    clock.textContent = t.toFixed(1) + " s" + (t >= SECONDS ? " (done, it stays still)" : "");
    if (t >= SECONDS) clearInterval(stage._timer);
  }, 100);
}
for (const id of Object.keys(SOURCES)) play(id);
document.querySelectorAll("button[data-target]").forEach((b) => b.addEventListener("click", () => play(b.dataset.target)));
</script>
</body>
</html>
`;
}
