// למה מכה לא נקלטה (עדן 31.12.2026: "כל פעם שיש כשל, היא עוזרת לו להבין איך הוא יכול לשפר את התפיסה של האפליקציה אליו"). סיבה אחת, פעולה אחת. לא ברור = אומרים שלא ברור ושואלים. בלי DOM, נבדק ב-qa/why.mjs
import { CFG } from "./journey_cfg.js"; import { toBody, ARM } from "./counters.js"; import { LEG } from "./knee.js";
const W = CFG.why, med = (a) => { const s = [...a].sort((x, y) => x - y); return s.length ? s[s.length >> 1] : null; };
const LIMB = { 15: ARM.L, 16: ARM.R, [LEG.L[2]]: LEG.L, [LEG.R[2]]: LEG.R };
// כל הגוף בתמונה. bodyCheck.ok מחמיר יותר (גם גודל, גם נראות של כל רגל), ובאמצע אימון עבר רק ב-61% מהתמונות של עדן. כאן: אף נקודה לא מחוץ לתמונה (122 מ-124 סטים)
export const wholeBody = (lm, b) => !!b?.core && [0, 11, 12, 23, 24, 25, 26, 27, 28].every((i) => lm[i].x > -0.02 && lm[i].x < 1.02 && lm[i].y > -0.02 && lm[i].y < 1.02);
// שורה לכל תמונה: כמה רואים כל איבר, איפה הוא ביחס לגוף, אם כל הגוף נראה, וכמה הגוף רועד
export function seeRow(lm, world, body, now, prev = null) {
  const B = toBody(world), v = {}, at = {}; for (const [id, [s, m, w]] of Object.entries(LIMB)) { const d = (a, b) => Math.hypot(B[a].x - B[b].x, B[a].y - B[b].y, B[a].z - B[b].z), L = d(s, m) + d(m, w) || 1; v[id] = Math.min(lm[w].visibility ?? 1, (lm[m].visibility ?? 1) + 0.2); at[id] = ["x", "y", "z"].map((k) => (B[w][k] - B[s][k]) / L); }
  const T = Math.hypot(lm[11].x - lm[23].x, lm[11].y - lm[23].y) || 1, c = [11, 12, 23, 24].flatMap((i) => [lm[i].x / T, lm[i].y / T]); return { t: now, v, at, body: !!body, c, d: prev ? c.map((x, i) => x - prev.c[i]) : null, j: prev?.d ? med(c.map((x, i) => Math.abs(x - prev.c[i] - prev.d[i]))) : 0 }; // j: שינוי כיוון של נקודות הגו בין תמונות. גוף שזז זז חלק, זיהוי לא יציב קופץ
}
export function moved(see, limb, from, to = Infinity) { const R = see.filter((r) => r.t >= from && r.t <= to).map((r) => r.at[limb]); let m = 0; const a = R[0]; for (const b of R) m = Math.max(m, Math.hypot(...b.map((x, i) => x - a[i]))); return m > W.move; }
export const bodyShare = (see, from, to = Infinity) => { const R = see.filter((r) => r.t >= from && r.t <= to); return R.length ? R.filter((r) => r.body).length / R.length : 0; };
// limb = היד או הרגל שביקשנו · got = מכה אחרת שזוהתה · same = כמה פעמים כבר היה אותו בלבול. count: 0 = כישלון של הזיהוי שנספר, null = לא נספר
export function whyMiss({ see, from, now, limb, got = null, same = 0, move = false, fps = null, lum = null }) {
  const R = see.filter((r) => r.t >= from && r.t <= now), v = med(R.map((r) => r.v[limb])), body = bodyShare(see, from, now), out = (code, count = null) => ({ code, count, body: body >= CFG.body });
  if (lum != null && lum < W.dark) return out("dark", got ? 0 : null);
  if (!R.length || body < CFG.body || v < W.vis) return out("hidden");
  if (got) return fps != null && fps < W.fps ? out("slow", 0) : same + 1 >= W.repeat ? out("confuse", 0) : out("once", 0);
  if (med(R.map((r) => r.j)) > W.shake) return out("shake");
  if (!move && !moved(see, limb, from, now)) return out("nothrow");
  if (fps != null && fps < W.fps) return out("slow");
  return out("unclear");
}
export const WHY_TEXT = { w_dark: "חשוך לי. תדליק אור", w_light: "אני לא רואה יציב. תוסיף אור", w_slow: "הטלפון איטי. תסגור אפליקציות אחרות", w_hidden: "אני לא רואה את כל הגוף", w_ease: "לא ראיתי תנועה. להאט?", w_threw1: "לא ברור לי. זרקת? יד אחת למעלה, כן. שתי ידיים, לא", w_threw: "לא ברור לי. זרקת?", w_eased: "בסדר, לאט יותר" };
export const WHY_SAY = { dark: "w_dark", shake: "w_light", slow: "w_slow" }; // hidden = כיוון, מ-missHint. confuse = סשן שיפורים. nothrow ו-unclear = שאלה
// התאמת סף אישית, במצב צל בלבד: רושמים מה היא הייתה מחליטה, ולא משנים שום ספירה. לומדת רק ממכות שהמתאמן אישר שזרק ולא נקלטו
export const SHADOW = { base: 0.6, low: 0.4, min: 3 };
export function shadowTh(misses) { const p = misses.filter((x) => x != null && x < SHADOW.base).sort((a, b) => a - b); return p.length < SHADOW.min ? SHADOW.base : Math.max(SHADOW.low, Math.min(SHADOW.base, +(p[Math.floor(p.length / 4)] - 0.02).toFixed(2))); }
