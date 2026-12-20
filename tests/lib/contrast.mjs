// WCAG 2.1 relative luminance and contrast ratio, shared by the theme tests.
// Colours are plain #rrggbb strings; an optional alpha composites over a base.

export function parseHex(hex) {
  const m = String(hex).trim().match(/^#?([0-9a-f]{6})$/i);
  if (!m) throw new Error('not a 6-digit hex colour: ' + hex);
  const n = parseInt(m[1], 16);
  return { r: (n >> 16) & 255, g: (n >> 8) & 255, b: n & 255 };
}

export function toHex({ r, g, b }) {
  return '#' + [r, g, b].map((v) => Math.round(v).toString(16).padStart(2, '0')).join('');
}

export function mix(fg, bg, alpha) {
  const f = parseHex(fg), b = parseHex(bg);
  return toHex({ r: f.r * alpha + b.r * (1 - alpha), g: f.g * alpha + b.g * (1 - alpha), b: f.b * alpha + b.b * (1 - alpha) });
}

function channel(v) {
  const s = v / 255;
  return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
}

export function luminance(hex) {
  const { r, g, b } = parseHex(hex);
  return 0.2126 * channel(r) + 0.7152 * channel(g) + 0.0722 * channel(b);
}

export function contrast(a, b) {
  const la = luminance(a), lb = luminance(b);
  return (Math.max(la, lb) + 0.05) / (Math.min(la, lb) + 0.05);
}

// Hue in degrees, used to prove no navy/blue survived the red identity.
export function hue(hex) {
  const { r, g, b } = parseHex(hex);
  const rn = r / 255, gn = g / 255, bn = b / 255;
  const mx = Math.max(rn, gn, bn), mn = Math.min(rn, gn, bn);
  if (mx === mn) return 0;
  const d = mx - mn;
  let h;
  if (mx === rn) h = ((gn - bn) / d + (gn < bn ? 6 : 0));
  else if (mx === gn) h = (bn - rn) / d + 2;
  else h = (rn - gn) / d + 4;
  return h * 60;
}

export function saturation(hex) {
  const { r, g, b } = parseHex(hex);
  const rn = r / 255, gn = g / 255, bn = b / 255;
  const mx = Math.max(rn, gn, bn), mn = Math.min(rn, gn, bn);
  const l = (mx + mn) / 2;
  if (mx === mn) return 0;
  return l > 0.5 ? (mx - mn) / (2 - mx - mn) : (mx - mn) / (mx + mn);
}

// A colour that reads as navy/blue: cool hue, visible saturation, not near-white.
export function isNavy(hex) {
  const h = hue(hex), s = saturation(hex), l = luminance(hex);
  return h >= 185 && h <= 265 && s > 0.15 && l < 0.85;
}
