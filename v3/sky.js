// הרקע של מסכי הבחירה (עדן 26.12.2026: "ירחים כאלה ברקע עם חלק מהפסים האלה, כל עוד זה לא מפריע לקריאות של הכפתורים").
// הכל מצויר כאן בקוד, ברזולוציה של הטלפון. התמונה עצמה נבנית פעם אחת, ואחר כך זזות רק כמה נקודות אור על הקווים.
const B = [74, 170, 225], W = [236, 232, 224], R = [224, 52, 43], rgb = (c, a) => `rgba(${c},${a})`;
const H = (x, y) => { const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453; return s - Math.floor(s); };
const N = (x, y) => { const i = Math.floor(x), j = Math.floor(y), u = x - i, v = y - j, a = u * u * (3 - 2 * u), b = v * v * (3 - 2 * v), m = (p, q, t) => p + (q - p) * t; return m(m(H(i, j), H(i + 1, j), a), m(H(i, j + 1), H(i + 1, j + 1), a), b); };
const F = (x, y) => N(x, y) * 0.5 + N(x * 2.1, y * 2.1) * 0.27 + N(x * 4.3, y * 4.3) * 0.15 + N(x * 9, y * 9) * 0.08;
function moon(g, k, cx, cy, r, col, lx, ly, seed) { // כדור גרגירי: צפוף בצד המואר, מתפורר לצל
  const n = Math.ceil(r * k), c = Object.assign(document.createElement("canvas"), { width: n * 2, height: n * 2 }), z = c.getContext("2d"), d = z.createImageData(n * 2, n * 2), gr = Math.max(1, k * 0.55), l = Math.hypot(lx, ly, 0.55);
  for (let y = 0, i = 0; y < n * 2; y++) for (let x = 0; x < n * 2; x++, i += 4) {
    const X = (x - n) / n, Y = (y - n) / n, q = X * X + Y * Y; if (q > 1) continue; const Z = Math.sqrt(1 - q), li = (X * lx + Y * ly + Z * 0.55) / l, tx = F(X * 3.2 + seed, Y * 3.2 + seed), v = li * 1.25 + (tx - 0.5) * 1.5 + 0.1, grain = H(Math.floor(x / gr) + seed, Math.floor(y / gr));
    if (v < grain * 0.95) continue; const e = Math.min(1, (1 - Math.sqrt(q)) * n * 0.8), s = 0.72 + 0.28 * Math.min(1, v); d.data[i] = col[0] * s; d.data[i + 1] = col[1] * s; d.data[i + 2] = col[2] * s; d.data[i + 3] = 255 * e;
  }
  z.putImageData(d, 0, 0); g.drawImage(c, cx - r, cy - r, r * 2, r * 2);
  for (let i = 0; i < 260; i++) { const a = Math.atan2(-ly, -lx) + (H(i, seed) - 0.5) * 2.4, q = r * (1.0 + 0.75 * H(i, seed + 3) ** 2.2), s = 0.4 + 0.9 * H(i, seed + 5); g.fillStyle = rgb(col, 0.55 * (1 - (q / r - 1) / 0.8)); g.fillRect(cx + Math.cos(a) * q, cy + Math.sin(a) * q, s, s); } // אבק שנושר מהצד החשוך
}
let cv, paths = [], size = "", base = null;
function build(w, h, k) {
  base = Object.assign(document.createElement("canvas"), { width: Math.round(w * k), height: Math.round(h * k) }); const g = base.getContext("2d"), px = 1 / k, X = (x) => (x / 390) * w, Y = (y) => (y / 844) * h; g.scale(k, k); paths = [];
  const line = (x0, y0, x1, y1, c, a, t = 1, run = 0) => { x0 = X(x0); x1 = X(x1); y0 = Y(y0); y1 = Y(y1); g.strokeStyle = rgb(c, a); g.lineWidth = Math.max(px, t); g.beginPath(); g.moveTo(x0, y0); g.lineTo(x1, y1); g.stroke(); if (run) paths.push([x0, y0, x1, y1, c, run]); };
  const dot = (x, y, r, c, a, hole) => { g.beginPath(); g.arc(X(x), Y(y), r, 0, 7); if (hole) { g.fillStyle = "#000"; g.fill(); g.lineWidth = 1.2; g.strokeStyle = rgb(c, a); g.stroke(); } else { g.fillStyle = rgb(c, a); g.fill(); } };
  const grid = (x, y, nx, ny, s, c, a) => { g.fillStyle = rgb(c, a); for (let i = 0; i < nx; i++) for (let j = 0; j < ny; j++) if (H(i + x, j + y) > 0.12) { g.beginPath(); g.arc(X(x) + i * s, Y(y) + j * s, 1, 0, 7); g.fill(); } };
  // שכבה רחוקה: קווים דקים וחלשים
  for (let i = 0; i < 26; i++) { const x = 10 + H(i, 1) * 370, y = H(i, 2) * 800; if (H(i, 3) > 0.45) line(x, y, x, y + 60 + H(i, 4) * 220, H(i, 5) > 0.6 ? R : B, 0.1 + 0.12 * H(i, 6), 0.7); else line(x, y, x + 40 + H(i, 4) * 150, y, H(i, 5) > 0.6 ? R : W, 0.09 + 0.1 * H(i, 6), 0.7); }
  moon(g, k, X(82), Y(104), 74, R, 0.75, -0.55, 3.1); moon(g, k, X(50), Y(655), 32, W, 0.6, -0.7, 8.4); moon(g, k, X(352), Y(742), 58, B, -0.7, -0.5, 5.7);
  // קווים קרובים שחוצים את הירחים
  for (const [x, a, b, t] of [[52, -5, 150, 1.6], [70, -5, 420, 1.1], [86, -5, 300, 1.6], [104, -5, 214, 1.1]]) line(x, a, x, b, W, 0.75, t, x === 70 ? 5.5 : x === 86 ? 7 : 0);
  line(8, 178, 182, 178, W, 0.6, 1.2, 6); dot(150, 178, 3.4, W, 0.9, true); line(104, 214, 150, 250, W, 0.5, 1); line(150, 250, 250, 250, W, 0.5, 1);
  line(384, 210, 384, 640, R, 0.7, 1.1, 8); dot(384, 262, 4.5, R, 0.95); dot(384, 470, 3, R, 0.9); line(352, 338, 390, 338, R, 0.6, 1.2); dot(352, 338, 3, R, 0.95);
  line(50, 600, 50, 760, W, 0.4, 0.8); line(12, 430, 12, 800, B, 0.6, 1.1, 7); line(20, 480, 20, 700, B, 0.35, 0.8); dot(12, 560, 4, B, 0.95); dot(12, 760, 3.2, W, 0.9, true);
  line(330, 640, 330, 844, W, 0.7, 1.3, 6.5); line(344, 660, 344, 844, W, 0.6, 1); line(366, 610, 366, 844, W, 0.45, 1.6); line(210, 812, 390, 812, B, 0.6, 1.2, 5); dot(236, 812, 3.4, B, 0.95, true); line(12, 800, 60, 836, B, 0.5, 1);
  grid(180, 196, 9, 4, 6, W, 0.45); grid(22, 720, 7, 7, 6.5, B, 0.5); grid(268, 40, 5, 4, 6, R, 0.6);
  size = w + "x" + h + "@" + k;
}
export function initSky(el) { cv = el; }
export function tickSky(now, k, still) { // מצויר רק כשהמסך הזה פתוח
  const w = cv.clientWidth, h = cv.clientHeight; if (!w) return; if (size !== w + "x" + h + "@" + k) { build(w, h, k); cv.width = base.width; cv.height = base.height; cv.last = 0; }
  if (cv.last && (still || now - cv.last < 30)) return; cv.last = now; const g = cv.getContext("2d"); g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, cv.width, cv.height); g.drawImage(base, 0, 0); if (still) return; g.setTransform(k, 0, 0, k, 0, 0); g.globalCompositeOperation = "lighter";
  paths.forEach(([x0, y0, x1, y1, c, T], i) => { const q = ((now / 1000 + i * 1.7) % T) / (T * 0.55); if (q > 1.15) return; const a = Math.max(0, q - 0.15), b = Math.min(1, q); if (b <= a) return; const p = [x0 + (x1 - x0) * a, y0 + (y1 - y0) * a, x0 + (x1 - x0) * b, y0 + (y1 - y0) * b], f = g.createLinearGradient(...p); f.addColorStop(0, rgb(c, 0)); f.addColorStop(1, rgb(W, 1)); g.strokeStyle = f; g.lineWidth = 2; g.beginPath(); g.moveTo(p[0], p[1]); g.lineTo(p[2], p[3]); g.stroke(); }); // אור שרץ על הקווים
  g.globalCompositeOperation = "source-over";
}
