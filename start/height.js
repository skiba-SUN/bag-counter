// P487 (עדן 20.12.2026): ג'ב או קרוס לראש או לבטן, לפי גובה היד ברגע שהיא הכי ישרה. בלי DOM, נבדק ב-qa/height.mjs
// הסולם הוא הגוף עצמו: 0 = קו המותניים, 1 = קו הכתפיים. לכן המרחק מהטלפון וגובה המתאמן לא משנים.
import { armMetrics } from "./counters.js";
const mid = (w, a, b) => (w[a].y + w[b].y) / 2;
// tilt = נטיית הטלפון (meta.tilt[0], 90 = ישר). כשהטלפון נשען לאחור, יד שנשלחת קדימה נראית נמוכה מכפי שהיא: ב-9° הקרוס ירד ב-0.15
const level = (w, tilt) => { const a = ((90 - (tilt ?? 90)) * Math.PI) / 180, c = Math.cos(a), n = Math.sin(a); return a ? w.map((p) => ({ x: p.x, y: p.y * c - p.z * n, z: p.y * n + p.z * c })) : w; };
export function heightNow(w0, arm, tilt) { const w = level(w0, tilt);  const s = mid(w, 11, 12), h = mid(w, 23, 24), T = h - s; return T > 0.1 ? (h - w[arm[2]].y) / T : null; } // y גדל כלפי מטה
const med = (xs) => [...xs].sort((a, b) => a - b)[xs.length >> 1];
// frames = [{ t, w, lm }]. t = הזמן שהזיהוי דיווח. מחפשים סביבו את הרגע שבו היד הכי ישרה, ולוקחים חציון של הפריימים לידו
export function heightAt(frames, arm, t, o = {}) {
  const { pre = 250, post = 250, win = 50, tilt = null, minVis = 0.5 } = o, F = frames.filter((f) => f.t >= t - pre && f.t <= t + post); if (F.length < 4) return { h: null };
  const R = F.map((f) => armMetrics(f.w, arm).reach), i = R.indexOf(Math.max(...R)), P = F.filter((f) => Math.abs(f.t - F[i].t) <= win), hs = P.map((f) => heightNow(f.w, arm, tilt)).filter((x) => x != null); if (!hs.length || (F[i].lm[arm[2]].visibility ?? 1) < minVis) return { h: null }; // יד מוסתרת: לא מנחשים
  const before = frames.filter((f) => f.t >= F[i].t - 1200 && f.t < F[i].t - 500), sh = (f) => (f.lm[11].y + f.lm[12].y) / 2, tor = (f) => Math.abs((f.lm[23].y + f.lm[24].y) / 2 - sh(f)) || 1;
  const dip = before.length > 3 ? (sh(F[i]) - med(before.map(sh))) / med(before.map(tor)) : null; // כמה הכתפיים ירדו לעומת לפני המכה, באורכי פלג גוף עליון (מי שיורד לבטן מתכופף)
  return { h: med(hs), reach: R[i], dip, at: F[i].t };
}
