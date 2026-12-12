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
