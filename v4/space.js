// העולם שסביב הדמות (עדן 26.12.2026, לפי תמונה ששלח: "תחושה מתקדמת וטכנולוגית סביב הדמות"): עמודי אור, רשת רצפה בפרספקטיבה, וטבעת מדידה גדולה.
// משותף למסך הבית ולאימון. הרקע הקבוע נבנה פעם אחת לכל גודל, ובכל תמונה מצוירות רק הטבעות. לתצוגה בלבד
const B = "74,170,225", R = "224,52,43", W = "236,232,224", TAU = 6.2832;
const H = (n) => { const s = Math.sin(n * 127.1 + 11.7) * 43758.5453; return s - Math.floor(s); };
const cache = new Map();
function base(w, h, u, hz, words) { // hz = קו האופק
  const key = [w, h, Math.round(u * 10), Math.round(hz / 12), !!words].join(); if (cache.has(key)) return cache.get(key); if (cache.size > 3) cache.clear();
  const c = Object.assign(document.createElement("canvas"), { width: w, height: h }), g = c.getContext("2d"), y0 = Math.round(hz / 12) * 12, L = (x0, y0, x1, y1, c, a, t) => { g.strokeStyle = `rgba(${c},${a})`; g.lineWidth = t * u; g.beginPath(); g.moveTo(x0, y0); g.lineTo(x1, y1); g.stroke(); };
  // הרצפה: קווים שמתרחקים אל נקודה אחת
  for (let i = 0; i < 15; i++) { const q = (i / 14) ** 2.1, y = y0 + (h - y0) * q; L(0, y, w, y, B, 0.16 + 0.5 * q, 0.7 + q); } for (let i = -9; i <= 9; i++) L(w / 2 + i * w * 0.035, y0, w / 2 + i * w * 0.27, h, B, 0.42 - Math.abs(i) * 0.02, 0.9);
  // העמודים: צפופים בצדדים, כמעט ריקים באמצע כדי לא להפריע לדמות
  for (let i = 0; i < 54; i++) { const s = H(i) > 0.5 ? 1 : -1, d = H(i + 60) ** 1.7, x = w / 2 + s * (w / 2) * (1 - d * 0.72), far = d, a0 = H(i + 120) * h * 0.55 - h * 0.08, b = Math.min(y0 + (h - y0) * (1 - far) * 0.55, a0 + h * (0.15 + 0.6 * H(i + 180))), hot = H(i + 240) > 0.86; L(x, a0, x, b, hot ? W : B, hot ? 0.75 : 0.16 + 0.4 * H(i + 300) * (1 - far * 0.6), hot ? 1.8 : 0.6 + 1.6 * H(i + 360) * (1 - far)); if (H(i + 420) > 0.62) { const l = (8 + 26 * (1 - far)) * u; L(x - l / 2, a0, x + l / 2, a0, H(i + 480) > 0.5 ? W : B, 0.85 - far * 0.5, 4.4 * (1 - far * 0.6)); } if (H(i + 540) > 0.75) L(x, b, x - s * 18 * u, b + 18 * u, B, 0.45, 1); }
  for (const [x, y, n, m] of [[0.01, 0.12, 4, 12], [0.95, 0.3, 4, 9], [0.02, 0.5, 5, 9]]) for (let i = 0; i < n; i++) for (let j = 0; j < m; j++) { const v = H(i * 7 + j * 13 + x * 100); if (v > 0.4) { g.fillStyle = `rgba(${B},${v * 0.75})`; g.fillRect(x * w + i * 6 * u, y * h + j * 6 * u, 4.6 * u, 4.6 * u); } } // לוחות נתונים
  if (words) { g.textAlign = "center"; for (const [t, x, y, s, c, a] of [["מואי תאי", 0.17, 0.09, 19, R, 0.75], ["ללחום", 0.84, 0.2, 15, R, 0.6], ["מואי תאי", 0.27, 0.34, 10, R, 0.45], ["סקיבה", 0.93, 0.12, 14, B, 0.5]]) { g.font = `800 ${s * u}px Assistant`; g.fillStyle = `rgba(${c},${a})`; [...t].forEach((q, i) => q !== " " && g.fillText(q, x * w, y * h + i * s * 1.55 * u)); } } // אותיות שיורדות בעמודה
  g.globalCompositeOperation = "destination-out"; const f = g.createLinearGradient(0, 0, 0, y0 * 0.25); f.addColorStop(0, "rgba(0,0,0,.75)"); f.addColorStop(1, "rgba(0,0,0,0)"); g.fillStyle = f; g.fillRect(0, 0, w, y0 * 0.25);
  cache.set(key, c); return c;
}
// o = { w, h, cx, cy, r: רדיוס הטבעת, hz: קו האופק, t: שניות, u: עובי, hot: 0 עד 1, lite, words }
export function drawSpace(g, o) {
  const { w, h, cx, cy, r, t, u } = o; g.save(); g.globalCompositeOperation = "lighter"; g.drawImage(base(w, h, u, o.hz, o.words), 0, 0);
  const arc = (q, a, b, c, al, t) => { g.beginPath(); g.arc(cx, cy, r * q, a, b); g.strokeStyle = `rgba(${c},${al})`; g.lineWidth = t * u; g.stroke(); }, C = o.hot > 0.05 ? R : B;
  arc(1, 0, TAU, B, 0.12, 6); arc(1, 0, TAU, B, 0.8, 1.1); arc(1.05, 0, TAU, B, 0.4, 0.8); arc(0.86, 0, TAU, B, 0.45, 0.8);
  for (let i = 0; i < 3; i++) { const a = t * 0.16 + i * 2.1; arc(0.955, a, a + 0.62, i ? B : W, i ? 0.75 : 0.85, 4.5); arc(0.955, a + 0.72, a + 0.82, W, 0.7, 4.5); } for (let i = 0; i < 2; i++) { const a = -t * 0.24 + i * 3.3; arc(0.78, a, a + 0.9, C, 0.7, 2.6); }
  if (!o.lite) { g.setLineDash([2 * u, 5.5 * u]); arc(0.91, 0, TAU, W, 0.5, 5); g.setLineDash([9 * u, 7 * u]); g.lineDashOffset = t * 14 * u; arc(0.82, 0, TAU, B, 0.4, 1.4); g.setLineDash([]); }
  for (let i = 0; i < (o.lite ? 3 : 7); i++) { const x = w / 2 + (H(i + 9) > 0.5 ? 1 : -1) * w * (0.2 + 0.29 * H(i + 20)), q = (t * (0.12 + 0.14 * H(i + 30)) + H(i + 40)) % 1, y = q * o.hz * 1.15, f = g.createLinearGradient(0, y - 60 * u, 0, y); f.addColorStop(0, `rgba(${B},0)`); f.addColorStop(1, `rgba(${W},.95)`); g.fillStyle = f; g.fillRect(x, y - 60 * u, 1.6 * u, 60 * u); } // אור שיורד לאורך העמודים
  g.restore();
}
// מטרה שנדלקת על הפגיעה
export function drawTarget(g, x, y, hot, u, t) {
  const r = u * (27 + 16 * (1 - hot)); g.save(); g.globalCompositeOperation = "lighter"; const f = g.createRadialGradient(x, y, 0, x, y, r * 2); f.addColorStop(0, `rgba(${W},${hot})`); f.addColorStop(0.25, `rgba(${R},${0.85 * hot})`); f.addColorStop(1, `rgba(${R},0)`); g.fillStyle = f; g.fillRect(x - r * 2, y - r * 2, r * 4, r * 4);
  g.strokeStyle = `rgba(${W},${hot})`; for (const [q, w, n] of [[1, 1.4, 0], [1.38, 3, 4]]) { g.lineWidth = w * u; if (!n) { g.beginPath(); g.arc(x, y, r * q, 0, TAU); g.stroke(); } else for (let i = 0; i < n; i++) { g.beginPath(); g.arc(x, y, r * q, t * 1.5 + i * 1.571, t * 1.5 + i * 1.571 + 0.95); g.stroke(); } }
  g.lineWidth = 1.2 * u; g.setLineDash([1.6 * u, 2.6 * u]); g.beginPath(); g.arc(x, y, r * 0.78, 0, TAU); g.stroke(); g.setLineDash([]); g.beginPath(); for (let i = 0; i < 4; i++) { const a = i * 1.571, c = Math.cos(a), s = Math.sin(a); g.moveTo(x + c * r * 1.2, y + s * r * 1.2); g.lineTo(x + c * r * 1.7, y + s * r * 1.7); } g.stroke(); g.restore();
}
