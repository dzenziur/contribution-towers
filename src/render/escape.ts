// Escaping for text that ends up inside SVG or HTML. Repository languages and user names come from outside,
// so every such string goes through here before it is written into markup.

export function escapeXml(text: string): string {
  return text
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}
