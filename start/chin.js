// מד סנטר במעלות (עדן 24.12.2026): כמה הסנטר עולה מעל המקום הרגיל שלו באותו סט, ובאיזה שלב של המכה זה מתחיל.
// טהור, בלי DOM. הזווית = כמה האף גבוה מקו האוזניים, בתלת-ממד. בהרמה מכוונת (24.12) היא עלתה ב-20° בערך; הרעש בגארד הוא ±4-5°.
import { vis } from "./counters.js";
const D = 180 / Math.PI;
export const CHIN = {
  bias: 8,        // ראש מהצד נמדד נמוך יותר מראש מלפנים (נמדד על 22 סטים): מתקנים לפי סיבוב הראש
  back: 110,      // הראש מסובב יותר מזה: לא רואים פנים, לא מודדים
  cover: 0.3,     // אמה או אגרוף קרובים לאף יותר מזה (באורכי גו, בתמונה): הפנים מוסתרות והזיהוי ממציא. נבדק בפריימים 24.12: כל הקריאות מעל 28° היו כאלה
  base: 0.3,      // המקום הרגיל = אחוזון 30 של הסט, ולא הגארד הראשון: אז מסתכלים על המסך
  // 24.12, לפי מה שעדן ראה ב-26 תמונות: "סנטר למעלה" = האף פונה לתקרה ולא ליריב, לא רק "עלה מהרגיל"
  up: 17,         // כמה מעלות מעל הרגיל (תמונה 22: "קצת למעלה", 21°. 3 ו-4 עלו 17°-20° אבל האף עדיין לא פנה למעלה)
  high: 25,       // בוודאות (תמונה 18: 28°)
  nose: -9,       // קו אוזן-אף, במעלות. ראש ישר ≈ -20, הרמה מכוונת ≈ -8. מתחת לזה האף לא פונה למעלה, גם אם עלה מהרגיל
  shoulder: 0.23, // הכתף קרובה לסנטר מזה (באורכי גו, בתמונה) = מכסה אותו, וזה בסדר (תמונה 21)
};
export const kindOf = (k) => (/hook/.test(k) ? "hook" : /upper/.test(k) ? "upper" : "straight");
export const level = (up, nose, sh = 1) => nose < CHIN.nose || up < CHIN.up ? 0 : up >= CHIN.high ? 2 : sh < CHIN.shoulder ? 0 : 1; // 0 תקין, 1 מתחיל לעלות, 2 למעלה
export function shoulderGap(lm, W, H) { // מרחק הכתף הקרובה מקצה הסנטר, בתמונה, באורכי גו
  const P = (i) => [lm[i].x * W, lm[i].y * H], n = P(0), a = P(9), b = P(10), m = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2], c = [m[0] + 0.8 * (m[0] - n[0]), m[1] + 0.8 * (m[1] - n[1])], s = [P(11), P(12)], h = [P(23), P(24)];
  const t = Math.hypot((s[0][0] + s[1][0] - h[0][0] - h[1][0]) / 2, (s[0][1] + s[1][1] - h[0][1] - h[1][1]) / 2) || 1;
  return Math.min(...s.map((x) => Math.hypot(x[0] - c[0], x[1] - c[1]))) / t;
}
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
// מול המצלמה (גוף עד 30°) הזווית בתלת-ממד כמעט לא זזה: "גבוה" נתן אותו מספר כמו "קצת" (סט הסנטר, 25.12). שם מודדים בתמונה: כמה האף מעל קו האוזניים, באחוזי גו
// בסט הסנטר: רגיל 9-, קצת 7-, גבוה 2-. בתמונות שעדן שפט רק 18 ("בוודאות") עוברת
export function frontUp(w, lm, W, H) { // null = לא מול המצלמה
  if (Math.abs(Math.atan2(w[24].z - w[23].z, w[23].x - w[24].x)) * D > 30) return null;
  const P = (i) => [lm[i].x * W, lm[i].y * H], a = P(11), b = P(12), c = P(23), d = P(24), t = Math.hypot((a[0] + b[0] - c[0] - d[0]) / 2, (a[1] + b[1] - c[1] - d[1]) / 2) || 1;
  return (100 * ((P(7)[1] + P(8)[1]) / 2 - P(0)[1])) / t;
}
const FRONT = { abs: -4, rise: 4.5 }, front = (v, base) => v != null && base != null && v > FRONT.abs && v - base > FRONT.rise;
export class ChinGauge { // חי: up = כמה מעלות מעל הרגיל ב-20 השניות האחרונות
  constructor() { this.buf = []; this.all = []; this.fr = []; this.last = []; this.up = null; this.b = null; this.at = 0; }
  update(w, lm, now, W, H) {
    const p = headPitch(w, lm, W, H);
    if (p == null) { this.up = null; this.last = []; return null; }
    this.last.push(p); if (this.last.length > 5) this.last.shift();
    if (!this.buf.length || now - this.buf.at(-1)[0] >= 100) { this.buf.push([now, p]); this.all.push(p); }
    while (now - this.buf[0][0] > 20000) this.buf.shift();
    if (this.buf.length < 15) return (this.up = null);
    if (this.b == null || now - this.at > 500) { this.at = now; this.b = pct(this.buf.map((x) => x[1]), CHIN.base); this.bs = pct(this.all, CHIN.base); }
    const m = pct(this.last, 0.5); this.lv = level(m - this.b, m, shoulderGap(lm, W, H));
    const f = frontUp(w, lm, W, H); if (f != null && this.fr.length < 6000) this.fr.push(f); if (this.fr.length > 60 && front(f, pct(this.fr.slice(-600), CHIN.base))) this.lv = 2; this.setUp = m - this.bs; // מול כל הסט, כמו בסיכום
    return (this.up = m - this.b);
  }
}
export const PHASE = ["ביציאה למכה", "באמצע המכה, סביב השיא", "בחזרה מהמכה"];
// frames = [{t, lm, w}], hits = [{ t: שיא, kind, t0, t1 }] (t0/t1 = תחילת היציאה וסוף החזרה, אם נמדדו)
export function analyzeChin(frames, hits, W, H) {
  const P = []; for (const f of frames) { const p = headPitch(f.w, f.lm, W, H); if (p != null) P.push({ t: f.t, p, sh: shoulderGap(f.lm, W, H), fv: frontUp(f.w, f.lm, W, H) }); }
  const fb = pct(P.map((x) => x.fv).filter((x) => x != null), CHIN.base);
  P.forEach((x, i) => { x.s = pct(P.slice(Math.max(0, i - 8), i + 9).filter((y) => Math.abs(y.t - x.t) < 85).map((y) => y.p), 0.5); });
  if (P.length < 30) return null;
  const base = pct(P.map((x) => x.s), CHIN.base), per = [];
  for (const h of hits) {
    const t0 = h.t0 ?? h.t - 250, t1 = h.t1 ?? h.t + 250, a = t0 + 0.4 * (h.t - t0), F = P.filter((x) => x.t >= t0 - 100 && x.t <= t1 + 100);
    if (F.length < 5) { per.push({ t: h.t, k: h.k, kind: h.kind, up: null }); continue; }
    F.forEach((x) => (x.lv = front(x.fv, fb) ? 2 : level(x.s - base, x.s, x.sh)));
    const mx = F.reduce((m, x) => (x.lv > m.lv || (x.lv === m.lv && x.s > m.s) ? x : m)), raw = mx.s - base, up = Math.round(raw), ph = (t) => (t < a ? 0 : t <= h.t + 60 ? 1 : 2);
    const first = F.find((x) => x.lv > 0); // הרגע שבו עבר את הסף הראשון = השלב שבו הסנטר התחיל לעלות
    const by = [0, 1, 2].map((k) => { const q = F.filter((x) => ph(x.t) === k); return q.length ? Math.round(Math.max(...q.map((x) => x.s)) - base) : null; });
    per.push({ t: h.t, k: h.k, kind: h.kind, up, phAt: ph(mx.t), lv: mx.lv, nose: Math.round(mx.s), sh: +mx.sh.toFixed(2), phase: first ? ph(first.t) : null, by, at: mx.t });
  }
  const M = per.filter((x) => x.up != null), bad = M.filter((x) => x.lv > 0), n = [0, 1, 2].map((k) => bad.filter((x) => x.phase === k).length);
  return { base: Math.round(base), of: M.length, ok: M.length - bad.length, high: M.filter((x) => x.lv === 2).length, avg: M.length ? Math.round(M.reduce((s, x) => s + x.up, 0) / M.length) : null, max: M.length ? Math.max(...M.map((x) => x.up)) : null, phases: n, per };
}
export function chinLines(c) {
  if (!c || c.of < 3) return [];
  const L = [`🙂 סנטר: ${c.ok} מתוך ${c.of} מכות תקין${c.ok < c.of ? ` · עלה בממוצע ${c.avg}°, הכי הרבה ${c.max}°` : ", האף לא פנה לתקרה"}`], bad = c.of - c.ok, k = c.phases.indexOf(Math.max(...c.phases));
  if (bad >= 4 && c.phases[k] >= bad / 2) L.push(`💡 כשהוא עולה, זה בדרך כלל ${PHASE[k]} (${c.phases[k]} מתוך ${bad})`);
  return L;
}
// עד max צילומים (עדן 25.12: גם כשהסנטר תקין, כדי לראות את עצמנו). קודם מכות שבהן הוא עלה, אחת לכל סוג, ואז הגבוהות מהשאר, סוג אחר בכל פעם
export const pickShots = (P, max = 4) => {
  const R = [...P].sort((a, b) => b.lv - a.lv || b.up - a.up), first = R.filter((x, i) => R.findIndex((y) => y.k === x.k) === i), bad = first.filter((x) => x.lv > 0);
  return [...bad, ...[...first.filter((x) => !x.lv), ...R.filter((x) => !first.includes(x))].slice(0, Math.max(0, max - bad.length))];
};
export function worstShots(c, shots) { // shots = [{ t, up, cv }] שצולמו בזמן הסט. צילום אחד לא חוזר בשתי מכות
  if (!c) return [];
  const used = new Set();
  return pickShots(c.per.filter((x) => x.up != null).sort((a, b) => b.lv - a.lv || b.up - a.up).flatMap((x) => {
    const s = shots.filter((s) => !used.has(s) && Math.abs(s.t - x.at) <= 300).sort((a, b) => Math.abs(a.t - x.at) - Math.abs(b.t - x.at))[0]; if (!s) return [];
    used.add(s); return [{ k: x.k, up: x.up, lv: x.lv, ph: x.phAt, cv: s.cv }];
  }));
}
export const chinMeta = (c) => c && { ...c, per: c.per.map((x) => [x.t, x.up, x.lv ?? null, x.phase ?? null, x.by ?? null, x.nose ?? null, x.sh ?? null]) };
