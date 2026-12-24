// מד סנטר במעלות (עדן 24.12.2026): כמה הסנטר עולה מעל המקום הרגיל שלו באותו סט, ובאיזה שלב של המכה זה מתחיל.
// טהור, בלי DOM. הזווית = כמה האף גבוה מקו האוזניים, בתלת-ממד. בהרמה מכוונת (24.12) היא עלתה ב-20° בערך; הרעש בגארד הוא ±4-5°.
import { vis } from "./counters.js";
const D = 180 / Math.PI;
export const CHIN = {
  bias: 8,        // ראש מהצד נמדד נמוך יותר מראש מלפנים (נמדד על 22 סטים): מתקנים לפי סיבוב הראש
  back: 110,      // הראש מסובב יותר מזה: לא רואים פנים, לא מודדים
  cover: 0.3,     // אמה או אגרוף קרובים לאף יותר מזה (באורכי גו, בתמונה): הפנים מוסתרות והזיהוי ממציא. נבדק בפריימים 24.12: כל הקריאות מעל 28° היו כאלה
  base: 0.3,      // המקום הרגיל = אחוזון 30 של הסט, ולא הגארד הראשון: אז מסתכלים על המסך
  // [עד כאן תקין, מכאן גבוה]. בהוק ובאפרקט הגוף עולה עם המכה, אז נותנים יותר. לפי הפיזור במכות של עדן, לא לפי ספר: לשינוי חופשי
  lim: { straight: [10, 15], hook: [12, 18], upper: [14, 20] },
};
export const kindOf = (k) => (/hook/.test(k) ? "hook" : /upper/.test(k) ? "upper" : "straight");
export const level = (deg, kind) => { const [a, b] = CHIN.lim[kind]; return deg < a ? 0 : deg < b ? 1 : 2; }; // 0 תקין, 1 עולה קצת, 2 גבוה
const pct = (a, p) => { const s = [...a].sort((x, y) => x - y); return s.length ? s[Math.floor(p * (s.length - 1))] : null; };
const toSeg = (p, a, b) => { const dx = b[0] - a[0], dy = b[1] - a[1], t = Math.max(0, Math.min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / (dx * dx + dy * dy || 1))); return Math.hypot(p[0] - a[0] - t * dx, p[1] - a[1] - t * dy); };
export function covered(lm, W = 9, H = 16) { // האמה, מהמרפק ועד קצה האגרוף (35% אחרי שורש כף היד), מול מרכז הפנים
  const P = (i) => [lm[i].x * W, lm[i].y * H], n = P(0), s = [11, 12].map(P), h = [23, 24].map(P);
  const torso = Math.hypot((s[0][0] + s[1][0] - h[0][0] - h[1][0]) / 2, (s[0][1] + s[1][1] - h[0][1] - h[1][1]) / 2) || 1;
  return Math.min(...[[13, 15], [14, 16]].map(([e, w]) => { const a = P(e), b = P(w); return toSeg(n, a, [b[0] + 0.35 * (b[0] - a[0]), b[1] + 0.35 * (b[1] - a[1])]); })) < CHIN.cover * torso;
}
export function headPitch(w, lm, W, H) { // מעלות, או null כשאי אפשר למדוד
  if (vis(lm, 0) < 0.5 || Math.max(vis(lm, 7), vis(lm, 8)) < 0.5 || covered(lm, W, H)) return null;
  const x = (w[7].x + w[8].x) / 2, y = (w[7].y + w[8].y) / 2, z = (w[7].z + w[8].z) / 2, n = w[0], yaw = Math.atan2(n.x - x, z - n.z);
  if (Math.abs(yaw) * D > CHIN.back) return null;
  return Math.atan2(y - n.y, Math.hypot(n.x - x, n.z - z)) * D + CHIN.bias * Math.sin(yaw) ** 2;
}
export class ChinGauge { // חי: up = כמה מעלות מעל הרגיל ב-20 השניות האחרונות
  constructor() { this.buf = []; this.all = []; this.last = []; this.up = null; this.b = null; this.at = 0; }
  update(w, lm, now, W, H) {
    const p = headPitch(w, lm, W, H);
    if (p == null) { this.up = null; this.last = []; return null; }
    this.last.push(p); if (this.last.length > 5) this.last.shift();
    if (!this.buf.length || now - this.buf.at(-1)[0] >= 100) { this.buf.push([now, p]); this.all.push(p); }
    while (now - this.buf[0][0] > 20000) this.buf.shift();
    if (this.buf.length < 15) return (this.up = null);
    if (this.b == null || now - this.at > 500) { this.at = now; this.b = pct(this.buf.map((x) => x[1]), CHIN.base); this.bs = pct(this.all, CHIN.base); }
    const m = pct(this.last, 0.5); this.setUp = m - this.bs; // מול כל הסט, כמו בסיכום
    return (this.up = m - this.b);
  }
}
export const PHASE = ["ביציאה למכה", "באמצע המכה, סביב השיא", "בחזרה מהמכה"];
// frames = [{t, lm, w}], hits = [{ t: שיא, kind, t0, t1 }] (t0/t1 = תחילת היציאה וסוף החזרה, אם נמדדו)
export function analyzeChin(frames, hits, W, H) {
  const P = []; for (const f of frames) { const p = headPitch(f.w, f.lm, W, H); if (p != null) P.push({ t: f.t, p }); }
  P.forEach((x, i) => { x.s = pct(P.slice(Math.max(0, i - 8), i + 9).filter((y) => Math.abs(y.t - x.t) < 85).map((y) => y.p), 0.5); });
  if (P.length < 30) return null;
  const base = pct(P.map((x) => x.s), CHIN.base), per = [];
  for (const h of hits) {
    const t0 = h.t0 ?? h.t - 250, t1 = h.t1 ?? h.t + 250, a = t0 + 0.4 * (h.t - t0), F = P.filter((x) => x.t >= t0 - 100 && x.t <= t1 + 100);
    if (F.length < 5) { per.push({ t: h.t, k: h.k, kind: h.kind, up: null }); continue; }
    const mx = F.reduce((m, x) => (x.s > m.s ? x : m)), raw = mx.s - base, up = Math.round(raw), lim = CHIN.lim[h.kind][0], ph = (t) => (t < a ? 0 : t <= h.t + 60 ? 1 : 2);
    const first = F.find((x) => x.s - base >= lim); // הרגע שבו עבר את הסף הראשון = השלב שבו הסנטר התחיל לעלות
    const by = [0, 1, 2].map((k) => { const q = F.filter((x) => ph(x.t) === k); return q.length ? Math.round(Math.max(...q.map((x) => x.s)) - base) : null; });
    per.push({ t: h.t, k: h.k, kind: h.kind, up, phAt: ph(mx.t), lv: level(raw, h.kind), phase: first ? ph(first.t) : null, by, at: mx.t });
  }
  const M = per.filter((x) => x.up != null), bad = M.filter((x) => x.lv > 0), n = [0, 1, 2].map((k) => bad.filter((x) => x.phase === k).length);
  return { base: Math.round(base), of: M.length, ok: M.length - bad.length, high: M.filter((x) => x.lv === 2).length, avg: M.length ? Math.round(M.reduce((s, x) => s + x.up, 0) / M.length) : null, max: M.length ? Math.max(...M.map((x) => x.up)) : null, phases: n, per };
}
export function chinLines(c) {
  if (!c || c.of < 3) return [];
  const L = [`🙂 סנטר: ${c.ok} מתוך ${c.of} מכות תקין · עלה בממוצע ${c.avg}°, הכי הרבה ${c.max}°`], bad = c.of - c.ok, k = c.phases.indexOf(Math.max(...c.phases));
  if (bad >= 4 && c.phases[k] >= bad / 2) L.push(`💡 כשהוא עולה, זה בדרך כלל ${PHASE[k]} (${c.phases[k]} מתוך ${bad})`);
  return L;
}
// לכל סוג מכה שבו הסנטר עלה: המכה הכי גבוהה שיש לה צילום. shots = [{ t, up, cv }] שצולמו בזמן הסט
export function worstShots(c, shots) {
  if (!c) return [];
  return [...new Set(c.per.map((x) => x.k))].flatMap((k) => {
    const M = c.per.filter((x) => x.k === k && x.up != null), bad = M.filter((x) => x.lv > 0).sort((a, b) => b.up - a.up);
    for (const x of bad) { const s = shots.filter((s) => Math.abs(s.t - x.at) <= 300).sort((a, b) => Math.abs(a.t - x.at) - Math.abs(b.t - x.at))[0]; if (s) return [{ k, up: x.up, lv: x.lv, ph: x.phAt, cv: s.cv }]; }
    return [];
  });
}
export const chinMeta = (c) => c && { ...c, per: c.per.map((x) => [x.t, x.up, x.lv ?? null, x.phase ?? null, x.by ?? null]) };
