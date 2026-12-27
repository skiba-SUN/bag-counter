// זוגות: מי זרק מה ומתי, ומי היה מהיר יותר. טהור, בלי DOM, כדי שאותו קוד ייבדק ב-qa/duo_sim.mjs.
// הזיהוי עצמו הוא MotionNet מהמנוע המשותף. כאן רק מצמידים אותו לשני אנשים.
import { MotionNet } from "./tcn.js";
import { TCN } from "./tcn_net.js";
import { CALLS, TIE } from "./calls.js";

export * from "./calls.js";
const KIND = { straight: "ישרה", hook: "הוק", upper: "אפרקט" };
export const hitName = (h) => `${KIND[h.kind]} ${h.arm === 15 ? "שמאל" : "ימין"}`;
export const med = (a) => (a.length ? [...a].sort((x, y) => x - y)[a.length >> 1] : null);

// מתי היד יצאה: ממוצע הרגעים שבהם היא עברה 35%, 50% ו-65% מהדרך, עם השלמה בין תמונות. יציב יותר מרגע אחד.
// לא timeHits מ-feedback.js: הוא נועד לסיכום סט, מודד מ-10% מהדרך, ופוסל מכה כשיש מעט תמונות. כאן חייבים מדידה גם ב-15 בשנייה
export function strikeTime(buf, arm, h) {
  const sh = arm === 15 ? 11 : 12, P = buf.filter((f) => f.t > h - 1000 && f.t < h + 300).map((f) => [f.t, f.w[arm].x - f.w[sh].x, f.w[arm].y - f.w[sh].y, f.w[arm].z - f.w[sh].z]);
  const pre = P.filter((p) => p[0] < h - 350); if (pre.length < 3) return null;
  const g = [1, 2, 3].map((i) => med(pre.map((p) => p[i]))), d = P.filter((p) => p[0] > h - 500 && p[0] < h + 200).map((p) => [p[0], Math.hypot(p[1] - g[0], p[2] - g[1], p[3] - g[2])]);
  if (d.length < 4) return null;
  const top = Math.max(...d.map((x) => x[1])); if (top < 0.15) return null;
  const k = d.findIndex((x) => x[1] >= 0.8 * top);
  const at = (lv) => { for (let i = k; i > 0; i--) if (d[i - 1][1] < lv && d[i][1] >= lv) return d[i - 1][0] + ((d[i][0] - d[i - 1][0]) * (lv - d[i - 1][1])) / (d[i][1] - d[i - 1][1]); return null; };
  const a = [0.35, 0.5, 0.65].map((r) => at(r * top)); return a.every((x) => x != null) ? (a[0] + a[1] + a[2]) / 3 : null;
}

export class Player {
  constructor(stance) { this.stance = stance; this.nets = [15, 16].map((a) => [a, new MotionNet(TCN, a)]); this.buf = []; this.hits = []; }
  push(w, lm, t) {
    this.buf.push({ t, w }); while (this.buf[0].t < t - 3000) this.buf.shift();
    for (const [arm, net] of this.nets) for (const h of net.push(w, lm, t)) this.hits.push({ t: h.t, kind: h.kind, arm });
    for (const h of this.hits) if (h.out === undefined && t > h.t + 300) h.out = strikeTime(this.buf, h.arm, h.t); // null = לא הצלחנו למדוד
  }
}

// call = { k, t: תחילת הקריאה, said: סוף הדיבור }. התשובה של כל אחד היא המכה הראשונה אחרי הקריאה
export function answer(p, call, end = Infinity) {
  const h = p.hits.filter((x) => x.t > call.t + 250 && x.t < end).sort((a, b) => a.t - b.t)[0]; if (!h) return { st: "none" };
  const c = CALLS[call.k], ok = h.kind === c.kind && h.arm === c.arm(p.stance);
  return { st: ok ? "ok" : "other", saw: hitName(h), ms: h.out == null ? null : Math.round(h.out - call.said), out: h.out, ready: h.out !== undefined };
}
// 0 = כחול, 1 = אדום, "tie", או null כשאין מה להשוות. מכה אחרת לא מנצחת, אבל גם לא נקראת טעות: אולי הזיהוי טעה
export function judge(a, b, tie = TIE) {
  if (a.st === "ok" && b.st === "ok") { if (a.out == null || b.out == null) return { win: null, gap: null, why: "זמן לא נמדד" }; const gap = Math.round(b.out - a.out); return { win: Math.abs(gap) < tie ? "tie" : gap > 0 ? 0 : 1, gap: Math.abs(gap), why: "" }; }
  if (a.st === "ok" || b.st === "ok") return { win: null, gap: null, why: "זוהתה מכה נכונה רק אצל אחד" };
  return { win: null, gap: null, why: a.st === "none" && b.st === "none" ? "לא זוהתה מכה" : "לא זוהתה המכה שנקראה" };
}

// חיפוש שניים בתמונה מלאה: מי בכל חצי. אם שניים באותו חצי, הברור יותר
export function bySide(lms) { const r = [null, null], sc = (lm) => lm.reduce((s, q) => s + (q.visibility ?? 1), 0); lms.forEach((lm, i) => { const s = (lm[23].x + lm[24].x) / 2 < 0.5 ? 0 : 1; if (r[s] == null || sc(lm) > sc(lms[r[s]])) r[s] = i; }); return r; }
