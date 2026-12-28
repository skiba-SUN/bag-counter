// האנימציות של המכה (עדן 27.12.2026): אחת קבועה ברגע הפגיעה, 3 למהירים, 3 לאיטיים, וכמה שיאים יחד = משולבת.
// כל אחת מקבלת k מ-0 עד 1 ונגמרת לבד. לתצוגה בלבד. אדום = המכה נספרה. תכלת ולבן = שיא. תכלת כבוי = איטי
const B = "74,170,225", R = "224,52,43", W = "236,232,224", TAU = 6.2832;
const H = (n) => { const s = Math.sin(n * 127.1 + 11.7) * 43758.5453; return s - Math.floor(s); };
const ez = (x) => 1 - (1 - Math.min(1, Math.max(0, x))) ** 3, mix = (a, b, t) => a + (b - a) * t, at = (a, b, t) => [mix(a[0], b[0], t), mix(a[1], b[1], t)];
const line = (g, pts, c, a, w) => { g.beginPath(); pts.forEach((p, i) => (i ? g.lineTo(...p) : g.moveTo(...p))); g.strokeStyle = `rgba(${c},${a * 0.25})`; g.lineWidth = w * 4; g.stroke(); g.strokeStyle = `rgba(${c},${a})`; g.lineWidth = w; g.stroke(); };
const zig = (a, b, amp, n, seed) => { const d = [b[0] - a[0], b[1] - a[1]], l = Math.hypot(...d) || 1; return Array.from({ length: n + 1 }, (_, i) => { const t = i / n, j = i && i < n ? (H(i * 3 + seed) - 0.5) * 2 * amp : 0; return [a[0] + d[0] * t - (d[1] / l) * j, a[1] + d[1] * t + (d[0] / l) * j]; }); };
const ring = (g, x, y, rx, ry, c, a, w) => { if (a <= 0) return; g.beginPath(); g.ellipse(x, y, Math.max(0.1, rx), Math.max(0.1, ry), 0, 0, TAU); g.strokeStyle = `rgba(${c},${a})`; g.lineWidth = w; g.stroke(); };

// o = { tip: הפגיעה, limb: [כתף, מרפק, יד], head, T: אורך הגו, u: עובי, seed }
export function impact(g, k, o) { // הקבועה: האיבר נדלק באדום, זיקים וטבעת
  const { tip: [x, y], limb, T, u } = o, a = 1 - k, r = T * 0.5, hot = Math.max(0, 1 - k * 1.25);
  g.lineCap = g.lineJoin = "round"; const P = new Path2D(); limb.forEach((p, i) => (i ? P.lineTo(...p) : P.moveTo(...p)));
  for (const [w, q, c] of [[T * 0.26, 0.4, R], [T * 0.12, 0.6, R], [u * 2, 1, W]]) { g.strokeStyle = `rgba(${c},${q * hot})`; g.lineWidth = w; g.stroke(P); }
  const f = g.createRadialGradient(x, y, 0, x, y, r); f.addColorStop(0, `rgba(${W},${a})`); f.addColorStop(0.1, `rgba(${R},${a})`); f.addColorStop(0.32, `rgba(${R},${0.8 * a})`); f.addColorStop(1, `rgba(${R},0)`); g.fillStyle = f; g.fillRect(x - r, y - r, r * 2, r * 2);
  for (const c of [R, W]) { g.beginPath(); for (let i = c === R ? 0 : 1; i < 26; i += c === R ? (i % 3 === 2 ? 2 : 1) : 3) { const q = H(i + o.seed) * TAU, s = T * (0.25 + 0.75 * H(i + 5)) * ez(k), l = a * T * (0.05 + 0.12 * H(i + 8)), X = x + Math.cos(q) * s, Y = y + Math.sin(q) * s + T * 0.25 * k * k; g.moveTo(X, Y); g.lineTo(X - Math.cos(q) * l, Y - Math.sin(q) * l); } g.strokeStyle = `rgba(${c},${a})`; g.lineWidth = u * 1.5; g.stroke(); }
  ring(g, x, y, T * 0.72 * ez(k), T * 0.72 * ez(k), W, a * 0.8, u * (0.4 + 1.8 * a));
}
const FX = {
  fastout(g, k, o) { // יציאה: ברק מהכתף אל נקודת הפגיעה, וקווי מהירות
    const { tip, limb: [s], T, u } = o, n = Math.floor(k * 16), a = k < 0.7 ? 1 : (1 - k) / 0.3, h = ez(k * 5), e = at(s, tip, h), ext = at(s, tip, 1.35);
    g.beginPath(); g.moveTo(...s); g.lineTo(...at(s, ext, h)); for (const [w, q] of [[0.42, 0.16], [0.22, 0.3], [0.08, 0.6]]) { g.strokeStyle = `rgba(${B},${q * a})`; g.lineWidth = T * w; g.stroke(); }
    for (let j = 0; j < 3; j++) line(g, zig(s, j ? at(e, ext, 0.2 * j) : e, T * (0.06 + 0.05 * j), 9, n * 7 + j * 31), j ? B : W, a * (j ? 0.7 : 1), u * (j ? 1.8 : 3.6));
    const d = [tip[0] - s[0], tip[1] - s[1]], l = Math.hypot(...d) || 1; g.beginPath(); for (let i = 0; i < 20; i++) { const off = (H(i + 3) - 0.5) * T * 1.3, q = (k * 2.2 + H(i)) % 1, p0 = [s[0] + d[0] * q * 1.3 - (d[1] / l) * off, s[1] + d[1] * q * 1.3 + (d[0] / l) * off]; g.moveTo(...p0); g.lineTo(p0[0] - (d[0] / l) * T * 0.45, p0[1] - (d[1] / l) * T * 0.45); } g.strokeStyle = `rgba(${B},${a})`; g.lineWidth = u * 2.2; g.stroke();
  },
  fastret(g, k, o) { // חזרה: הכל נשאב מהפגיעה אל הסנטר, וטבעות שנסגרות שם
    const { tip, head, T, u } = o; for (const c of [B, W]) { g.beginPath(); for (let i = c === B ? 0 : 1; i < 44; i += c === B ? 1 : 4) { const q = Math.min(1, Math.max(0, k * 1.9 - H(i) * 0.7)), z = Math.max(0, q - 0.12), sp = (H(i + 9) - 0.5) * T * 1.3, p = (t) => { const m = at(tip, head, t * t); return [m[0] + sp * Math.sin(t * 3.1416) * 0.7 + sp * 0.25 * (1 - t), m[1] + (H(i + 4) - 0.5) * T * 0.9 * (1 - t) - Math.sin(t * 3.1416) * T * 0.15]; }; if (q <= 0 || q >= 1) continue; g.moveTo(...p(z)); g.lineTo(...p(q)); } g.strokeStyle = `rgba(${c},.95)`; g.lineWidth = u * 1.8; g.stroke(); }
const chin = [head[0], head[1] + T * 0.2], q = ez(k * 1.8), z = ez(Math.max(0, k * 1.8 - 0.35)), al = k < 0.6 ? 1 : (1 - k) / 0.4; for (const [w, c, m] of [[0.2, B, 0.35], [0.07, W, 1]]) { g.beginPath(); g.moveTo(...at(tip, chin, z)); g.lineTo(...at(tip, chin, q)); g.strokeStyle = `rgba(${c},${m * al})`; g.lineWidth = T * w; g.stroke(); } // כוכב שביט מהאגרוף אל הסנטר. בלי עיגול על הראש: זה שייך לתגובה
    const d = [chin[0] - tip[0], chin[1] - tip[1]], l = Math.hypot(...d) || 1, X = d[0] / l, Y = d[1] / l, r = T * 0.16; for (let i = 0; i < 3; i++) { const p = at(tip, chin, (k * 1.5 + i / 3) % 1); g.beginPath(); g.moveTo(p[0] - X * r - Y * r, p[1] - Y * r + X * r); g.lineTo(...p); g.lineTo(p[0] - X * r + Y * r, p[1] - Y * r - X * r); g.strokeStyle = `rgba(${W},${al})`; g.lineWidth = u * 3; g.stroke(); }
  },
  fastreact(g, k, o) { // תגובה: הבזק מהראש שמתפצל, וגל שעובר על כל הגוף
    const { head: [x, y], T, u } = o, n = Math.floor(k * 14), a = k < 0.6 ? 1 : (1 - k) / 0.4;
    for (let i = 0; i < 7; i++) { const q = (i / 7) * TAU + H(i + n) * 0.7, r = T * (0.5 + 0.55 * H(i * 5 + n)); line(g, zig([x + Math.cos(q) * T * 0.24, y + Math.sin(q) * T * 0.24], [x + Math.cos(q) * r, y + Math.sin(q) * r], T * 0.06, 5, n * 11 + i * 17), i % 3 ? B : W, a, u * 2.6); }
    ring(g, x, y, T * 0.24, T * 0.24, W, a, u * 2.4); const q = ez(k); for (const d of [0, 0.12]) ring(g, x, y + T * 2.6 * Math.max(0, q - d), T * (0.35 + 0.45 * q), T * 0.12, d ? B : W, a * 0.9, u * 1.8);
  },
  slowout(g, k, o) { // יציאה איטית: אבק כבד שנושר מהיד
const { limb, tip, mid, T, u } = o, a = Math.sin(Math.min(1, k * 1.1) * 3.1416) ** 0.6, P = [limb[0], limb[1], limb[2], mid]; for (const [c, q, z] of [[B, 0.8, 1], [W, 0.7, 0.55]]) { g.beginPath(); for (let i = z < 1 ? 1 : 0; i < 150; i += z < 1 ? 5 : 1) { const t = H(i) * 3, j = Math.min(2, Math.floor(t)), p = at(P[j], P[j + 1], t - j), d = k * k * T * (0.7 + 1.5 * H(i + 7)), s = u * (2 + 3.4 * H(i + 2)) * z; g.rect(p[0] + (H(i + 5) - 0.5) * T * 0.4 + Math.sin(k * 5 + i) * T * 0.04, p[1] + d, s, s); } g.fillStyle = `rgba(${c},${a * q})`; g.fill(); }
  },
  slowret(g, k, o) { // חזרה איטית: צלליות של היד נשארות באוויר ודועכות אחת אחת
    const { limb, tip, head, T, u } = o; g.lineCap = g.lineJoin = "round"; for (let i = 0; i < 5; i++) { const q = i / 4, a = Math.max(0, 1 - Math.abs(k * 1.5 - 0.15 - q) * 1.3) * 0.55; if (a <= 0) continue; const h = at(tip, [head[0], head[1] + T * 0.25], q), e = at(at(limb[0], tip, 0.5), [limb[0][0], limb[0][1] + T * 0.45], q), P = new Path2D(); P.moveTo(...limb[0]); P.lineTo(...e); P.lineTo(...h); g.setLineDash([u * 3, u * 9]); g.strokeStyle = `rgba(${W},${Math.min(1, a * 1.8)})`; g.lineWidth = u * 4.5; g.stroke(P); g.setLineDash([]); }
  },
  slowreact(g, k, o) { // תגובה איטית: שעון סביב הראש שמחוג עובר עליו
    const { head: [x, y], T, u } = o, a = Math.min(1, k * 6, (1 - k) * 4), r = T * 0.5, h = -1.5708 + k * TAU * 0.9; g.beginPath(); for (let i = 0; i < 24; i++) { const q = (i / 24) * TAU - 1.5708, z = i % 6 ? 0.9 : 0.8; g.moveTo(x + Math.cos(q) * r, y + Math.sin(q) * r); g.lineTo(x + Math.cos(q) * r * z, y + Math.sin(q) * r * z); } g.strokeStyle = `rgba(${B},${a * 0.55})`; g.lineWidth = u * 2.2; g.stroke();
    g.beginPath(); g.arc(x, y, r * 1.08, -1.5708, h); g.strokeStyle = `rgba(${B},${a})`; g.lineWidth = u * 9; g.stroke(); line(g, [[x + Math.cos(h) * r * 0.55, y + Math.sin(h) * r * 0.55], [x + Math.cos(h) * r, y + Math.sin(h) * r]], W, a, u * 1.6);
  },
};
export const VERDICT_MS = 1000;
export function verdict(g, k, v, o) { // v = { fast, slow } מ-records.js
  g.save(); g.lineCap = "round"; g.lineJoin = "round"; for (const m of v.slow) FX["slow" + m](g, k, o);
  if (v.fast.length === 1) FX["fast" + v.fast[0]](g, k, o); else if (v.fast.length) burst(g, k, o, v.fast.length); g.restore();
}
function burst(g, k, o, n) { // משולב: אירוע אחד גדול ולא שלוש שכבות. עמוד אור מהרצפה, גלי הדף, וברקים לכל כיוון
  const { mid: [x, y], T, u } = o, a = k < 0.5 ? 1 : (1 - k) / 0.5, w = T * (0.5 + 0.5 * ez(k * 3)) * (n === 3 ? 1.25 : 1), f = Math.floor(k * 15), G = g.createLinearGradient(x - w, 0, x + w, 0); for (const [p, c, q] of [[0, B, 0], [0.3, B, 0.35], [0.5, W, 0.42], [0.7, B, 0.35], [1, B, 0]]) G.addColorStop(p, `rgba(${c},${q * a})`); g.fillStyle = G; g.fillRect(x - w, y - T * 4, w * 2, T * 6);
  for (let i = 0; i < n; i++) { const q = Math.min(1, Math.max(0, k * 1.5 - i * 0.16)); if (q > 0 && q < 1) { ring(g, x, y, T * 2.6 * ez(q), T * 2.6 * ez(q), B, (1 - q) * 0.35, u * 14); ring(g, x, y, T * 2.6 * ez(q), T * 2.6 * ez(q), W, 1 - q, u * 4); } }
  for (let i = 0; i < n * 3; i++) { const q = (i / (n * 3)) * TAU + H(i + f) * 0.4, r0 = T * 0.75, r1 = T * (1.3 + 0.9 * H(i * 5 + f)); line(g, zig([x + Math.cos(q) * r0, y + Math.sin(q) * r0], [x + Math.cos(q) * r1, y + Math.sin(q) * r1], T * 0.1, 6, f * 13 + i * 19), i % 2 ? B : W, a, u * 3.2); }
  g.beginPath(); for (let i = 0; i < 40; i++) { const q = (k * 1.4 + H(i) * 0.5) % 1, X = x + (H(i + 6) - 0.5) * T * 2.4, Y = y + T * 1.8 - q * T * (2.4 + 1.6 * H(i + 2)); g.moveTo(X, Y); g.lineTo(X, Y - T * 0.18 * (1 - q)); } g.strokeStyle = `rgba(${W},${1 - k})`; g.lineWidth = u * 2.6; g.stroke();
}
