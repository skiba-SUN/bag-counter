// איך לעמוד (עדן 31.12.2026: "הוא לא לגמרי הבין, הוא זז לצדדים... צריך משהו ויזואלי שמראה לו איך הוא צריך לעמוד").
// שני לוחמים על המסך: "ככה" = הזווית שצריך, ו"אתה" = הזווית שלך עכשיו, בזמן אמת. כמו במראה. חץ על הרצפה מראה לאן להסתובב
export const NEAR = 22; // אותו סף כמו בסט המודרך (guide.js)
const BLUE = "#4AAAE1", RED = "#E0342B", W = "#ECE8E0", rad = (d) => (d * Math.PI) / 180;
// גוף בגארד, יחידות של מטר בערך: x = שמאל של הלוחם, y = למעלה, z = קדימה
export const guardPose = { head: [0, 1.62, 0.04], neck: [0, 1.44, 0], fs: [0.19, 1.4, 0.05], bs: [-0.19, 1.4, -0.05], fe: [0.25, 1.14, 0.17], be: [-0.24, 1.13, 0.08], fh: [0.12, 1.46, 0.36], bh: [-0.1, 1.45, 0.22], fp: [0.12, 0.92, 0.03], bp: [-0.12, 0.92, -0.03], fk: [0.17, 0.5, 0.24], bk: [-0.19, 0.5, -0.06], ff: [0.15, 0.06, 0.2], bf: [-0.21, 0.06, -0.3], ft: [0.15, 0.03, 0.4], bt: [-0.25, 0.03, -0.12] };
const body = (lead) => { const s = lead === "R" ? -1 : 1, P = { ...guardPose }; for (const k in P) P[k] = [P[k][0] * s, P[k][1], P[k][2]]; return P; };
// yaw חיובי = כתף שמאל קרובה למצלמה. mirror = מצלמה קדמית: שמאל שלי בצד שמאל של המסך
export function project(P, yaw, mirror) { const a = rad(yaw), c = Math.cos(a), s = Math.sin(a), m = mirror ? -1 : 1, O = {}; for (const k in P) { const [x, y, z] = P[k], X = x * c - z * s, Z = x * s + z * c; O[k] = [X * m, y, Z]; } return O; }
function fighter(g, cx, base, u, yaw, { mirror, lead, col, dim }) {
  const p = project(body(lead), yaw, mirror), pt = (k) => [cx + p[k][0] * u, base - p[k][1] * u], L = []; g.lineCap = g.lineJoin = "round";
  const limb = (ks, w, c) => L.push([ks.reduce((n, k) => n + p[k][2], 0) / ks.length, () => { for (const [x, y] of [["#000", w + 0.05], [c, w]]) { g.strokeStyle = x; g.lineWidth = y * u; g.beginPath(); ks.forEach((k, i) => g[i ? "lineTo" : "moveTo"](...pt(k))); g.stroke(); } }]);
  limb(["bp", "bk", "bf", "bt"], 0.13, dim); limb(["fp", "fk", "ff", "ft"], 0.13, col); limb(["bs", "be", "bh"], 0.1, dim); limb(["fs", "fe", "fh"], 0.1, col);
  L.push([0, () => { g.beginPath(); for (const [i, k] of ["fs", "bs", "bp", "fp"].entries()) g[i ? "lineTo" : "moveTo"](...pt(k)); g.closePath(); g.lineWidth = 0.15 * u; g.strokeStyle = g.fillStyle = col; g.stroke(); g.fill(); }]);
  L.push([p.head[2] + 0.02, () => { const [x, y] = pt("head"), n = project({ n: [0, 0, 1] }, yaw, mirror).n; g.fillStyle = "#000"; g.beginPath(); g.arc(x, y, 0.155 * u, 0, 7); g.fill(); g.fillStyle = col; g.beginPath(); g.ellipse(x, y, 0.12 * u, 0.14 * u, 0, 0, 7); g.fill(); if (n[2] > -0.2) { g.fillStyle = "#000"; const f = x + n[0] * 0.1 * u; for (const d of [-1, 1]) { const e = f + d * 0.045 * u * Math.max(0.35, n[2]); if (Math.abs(e - x) < 0.115 * u) { g.beginPath(); g.arc(e, y - 0.01 * u, 0.018 * u, 0, 7); g.fill(); } } } }]);
  for (const k of ["fh", "bh"]) L.push([p[k][2] + 0.03, () => { const [x, y] = pt(k); g.fillStyle = "#000"; g.beginPath(); g.arc(x, y, 0.105 * u, 0, 7); g.fill(); g.fillStyle = RED; g.beginPath(); g.arc(x, y, 0.085 * u, 0, 7); g.fill(); }]);
  L.sort((a, b) => a[0] - b[0]).forEach((x) => x[1]());
}
// לאן להסתובב על המסך: 1 = הפנים זזות ימינה, -1 = שמאלה, 0 = בזווית
export const side = (to, now, mirror) => (now == null || Math.abs(to - now) < NEAR ? 0 : Math.sign(to - now) * (mirror ? 1 : -1));
export function drawTurn(cv, { to, now, mirror = true, lead = "L", t = 0 }) {
  const w = cv.clientWidth, h = cv.clientHeight, q = Math.min(2, devicePixelRatio || 1); if (!w || !h) return; if (cv.width !== Math.round(w * q)) { cv.width = Math.round(w * q); cv.height = Math.round(h * q); }
  const g = cv.getContext("2d"); g.setTransform(q, 0, 0, q, 0, 0); g.fillStyle = "#000"; g.fillRect(0, 0, w, h);
  const top = Math.max(0, parseFloat(getComputedStyle(cv).paddingTop) || 0), f = Math.min(30, h * 0.095), base = h - f * 2.1, u = Math.min((base - top - 8) / 1.82, w * 0.31), ok = side(to, now, mirror) === 0 && now != null, dir = side(to, now, mirror), A = w * 0.73, B = w * 0.27;
  for (const [x, c] of [[A, BLUE], [B, ok ? BLUE : W]]) { g.strokeStyle = c + "66"; g.lineWidth = 2; g.beginPath(); g.ellipse(x, base - 0.04 * u, 0.5 * u, 0.13 * u, 0, 0, 7); g.stroke(); }
  fighter(g, A, base, u, to, { mirror, lead, col: BLUE, dim: "#2b6d95" }); if (now != null) fighter(g, B, base, u, now, { mirror, lead, col: ok ? BLUE : W, dim: ok ? "#2b6d95" : "#8d8a84" });
  if (dir) { const k = (t / 900) % 1, a0 = Math.PI / 2 + dir * 1.1, a1 = Math.PI / 2 - dir * 1.1, e = a0 + (a1 - a0) * Math.min(1, 0.25 + k), R = [0.66 * u, 0.2 * u], y = base - 0.04 * u, at = (a) => [B + Math.cos(a) * R[0], y + Math.sin(a) * R[1]]; g.strokeStyle = g.fillStyle = RED; g.lineWidth = 0.07 * u; g.lineCap = "round"; g.beginPath(); g.ellipse(B, y, R[0], R[1], 0, a0, e, dir > 0); g.stroke(); const [x, z] = at(e), [x2, z2] = at(e - (a1 > a0 ? 0.12 : -0.12)), n = Math.atan2(z - z2, x - x2), s = 0.17 * u; g.beginPath(); g.moveTo(x + Math.cos(n) * s, z + Math.sin(n) * s); g.lineTo(x + Math.cos(n + 2.3) * s, z + Math.sin(n + 2.3) * s); g.lineTo(x + Math.cos(n - 2.3) * s, z + Math.sin(n - 2.3) * s); g.fill(); } // חץ על הרצפה, בכיוון הסיבוב
  g.font = `800 ${f}px Assistant,system-ui`; g.textAlign = "center"; g.direction = "rtl"; g.fillStyle = BLUE; g.fillText("ככה", A, h - f * 0.4); g.fillStyle = ok ? BLUE : W; g.fillText(ok ? "✓ בדיוק" : now == null ? "לא רואים אותך" : "עכשיו", B, h - f * 0.4);
}
