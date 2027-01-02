// זוגות: מי זרק מה ומתי, ומי היה מהיר יותר. טהור, בלי DOM, כדי שאותו קוד ייבדק ב-qa/duo_sim.mjs.
// הזיהוי עצמו הוא MotionNet מהמנוע המשותף. כאן רק מצמידים אותו לשני אנשים.
import { MotionNet } from "./tcn.js";
import { TCN } from "./tcn_net.js";
import { Snap } from "./snap.js";
import { CALLS, CRIT } from "./calls.js";

export * from "./calls.js";
// אותם שמות כמו בקריאות: מכה ישרה ביד הקדמית היא ג'ב, באחורית קרוס
export const hitName = (h, stance) => (h.kind === "straight" ? CALLS[h.arm === CALLS.jab.arm(stance) ? "jab" : "cross"].name : `${h.kind === "hook" ? "הוק" : "אפרקט"} ${h.arm === 15 ? "שמאל" : "ימין"}`);
// מכות שבאו ברצף אחת אחרי השנייה = קומבינציה
export const combos = (hits, gap = 1100) => [...hits].sort((a, b) => a.t - b.t).reduce((g, h) => { if (g.length && h.t - g.at(-1).at(-1).t <= gap) g.at(-1).push(h); else g.push([h]); return g; }, []);
export const med = (a) => (a.length ? [...a].sort((x, y) => x - y)[a.length >> 1] : null);

// [זמן, מרחק היד מהגארד] מחצי שנייה לפני המכה ועד to אחריה. null = אין מספיק תמונות לפני המכה
function reach(buf, arm, h, to) {
  const sh = arm === 15 ? 11 : 12, P = buf.filter((f) => f.t > h - 1000 && f.t < h + to).map((f) => [f.t, f.w[arm].x - f.w[sh].x, f.w[arm].y - f.w[sh].y, f.w[arm].z - f.w[sh].z]);
  const pre = P.filter((p) => p[0] < h - 350); if (pre.length < 3) return null;
  const g = [1, 2, 3].map((i) => med(pre.map((p) => p[i]))); return P.filter((p) => p[0] > h - 500).map((p) => [p[0], Math.hypot(p[1] - g[0], p[2] - g[1], p[3] - g[2])]);
}

// מתי היד יצאה: ממוצע הרגעים שבהם היא עברה 35%, 50% ו-65% מהדרך, עם השלמה בין תמונות. יציב יותר מרגע אחד.
// לא timeHits מ-feedback.js: הוא נועד לסיכום סט, מודד מ-10% מהדרך, ופוסל מכה כשיש מעט תמונות. כאן חייבים מדידה גם ב-15 בשנייה
export function strikeTime(buf, arm, h) {
  const d = reach(buf, arm, h, 200); if (!d || d.length < 4) return null;
  const top = Math.max(...d.map((x) => x[1])); if (top < 0.15) return null;
  const k = d.findIndex((x) => x[1] >= 0.8 * top);
  const at = (lv) => { for (let i = k; i > 0; i--) if (d[i - 1][1] < lv && d[i][1] >= lv) return d[i - 1][0] + ((d[i][0] - d[i - 1][0]) * (lv - d[i - 1][1])) / (d[i][1] - d[i - 1][1]); return null; };
  const a = [0.35, 0.5, 0.65].map((r) => at(r * top)); return a.every((x) => x != null) ? (a[0] + a[1] + a[2]) / 3 : null;
}

// כמה זמן לקחו היציאה והחזרה, ומתי היד חזרה לגארד. null = לא נמדד. היציאה: 20% עד 90% מהדרך.
// החזרה: מ-90% עד קו קבוע, 40% מהמרחק מהגארד. לא עד המקום שבו היד נעצרה: אחרת מי שמחזיר רק חצי דרך היה מנצח. נבדק מול חלופות על הקלטות ב-15 תמונות בשנייה (README)
export function phases(buf, arm, h) {
  const no = { len: null, ret: null, back: null }, d = reach(buf, arm, h, 800); if (!d) return no;
  let k = -1; d.forEach((x, i) => { if (x[0] > h - 250 && x[0] < h + 200 && (k < 0 || x[1] > d[k][1])) k = i; }); if (k < 1) return no;
  // side: התמונות מהשיא והלאה, בכיוון אחד. מחזיר מתי היד הייתה ב-r מהדרך שבין lo לשיא
  const top = d[k][1]; if (top < 0.15) return no;
  const cross = (side, lo) => (r) => { const v = lo + r * (top - lo), i = side.findIndex((x) => x[1] <= v), a = side[i - 1], b = side[i]; return a ? a[0] + ((b[0] - a[0]) * (a[1] - v)) / (a[1] - b[1]) : null; };
  const span = (a, b) => (a == null || b == null || b - a < 40 || b - a > 500 ? null : b - a); // מחוץ לזה הזיהוי קפץ
  const way = d.slice(0, k + 1).reverse(), lo = Math.min(...way.map((x) => x[1])), up = cross(way, lo), dn = cross(d.slice(k).filter((x) => x[0] < d[k][0] + 600), 0), ret = span(dn(0.9), dn(0.4));
  return { len: top - lo < 0.15 ? null : span(up(0.2), up(0.9)), ret, back: ret == null ? null : dn(0.4) };
}

export class Player {
  constructor(stance) { this.stance = stance; this.nets = [15, 16].map((a) => [a, new MotionNet(TCN, a), new Snap(a)]); this.buf = []; this.hits = []; this.beat = { 15: -1e9, 16: -1e9 }; }
  push(w, lm, t) { // מחזיר את הידיים שמכה שלהן מגיעה עכשיו לשיא: להשמיע חבטה. כמו במאסטר, רשת קטנה ומהירה שלא סופרת (snap.js), ומכה שהיא פספסה נשמעת כשהרשת הגדולה ספרה
    const now = [];
    this.buf.push({ t, w }); while (this.buf[0].t < t - 3000) this.buf.shift();
    for (const [arm, net, snap] of this.nets) {
      const got = net.push(w, lm, t); let go = snap.push(w, lm, t, net.P);
      for (const h of got) { this.hits.push({ t: h.t, kind: h.kind, arm }); if (h.t - 330 > this.beat[arm]) go = true; }
      if (go) { this.beat[arm] = t; now.push(arm); }
    }
    for (const h of this.hits) if (h.out === undefined && t > h.t + 300) h.out = strikeTime(this.buf, h.arm, h.t); // null = לא הצלחנו למדוד
    for (const h of this.hits) if (h.back === undefined && t > h.t + 800) Object.assign(h, phases(this.buf, h.arm, h.t)); // החזרה נגמרת מאוחר יותר
    return now;
  }
}

// call = { k, t: תחילת הקריאה, said: סוף הדיבור }. התשובה של כל אחד היא המכה הראשונה אחרי הקריאה. crit: מפתח ב-CRIT, ms הוא הזמן שלפיו משווים
export function answer(p, call, crit = "react") {
  const h = p.hits.filter((x) => x.t > call.t + 250).sort((a, b) => a.t - b.t)[0]; if (!h) return { st: "none" };
  const ms = (x, from = 0) => (x == null ? null : Math.round(x - from)), all = { react: ms(h.out, call.said), out: ms(h.len), ret: ms(h.ret), all: ms(h.back, call.said) };
  const c = CALLS[call.k], ok = h.kind === c.kind && h.arm === c.arm(p.stance);
  return { st: ok ? "ok" : "other", saw: hitName(h, p.stance), ms: all[crit] ?? null, all, ready: h[CRIT[crit].needs] !== undefined };
}
// 0 = כחול, 1 = אדום, "tie", או null כשאין מה להשוות. מכה אחרת לא מנצחת, אבל גם לא נקראת טעות: אולי הזיהוי טעה
const duel = (a, b, tie) => (a == null || b == null ? null : { win: Math.abs(b - a) < tie ? "tie" : b > a ? 0 : 1, gap: Math.abs(b - a) });
export function judge(a, b, crit = "react") {
  const no = (why) => ({ win: null, gap: null, why }), oks = (a.st === "ok") + (b.st === "ok"); if (oks < 2) return no(oks ? "one" : "none");
  const { parts, tie } = CRIT[crit]; if (!parts) { const d = duel(a.ms, b.ms, tie); return d ? { ...d, why: "" } : no("time"); }
  // הטוב מ-3: חלק שלא נמדד או שהיה תיקו לא נותן נקודה לאף אחד. פחות משני חלקים שנמדדו = אין הכרעה, כי זה כבר לא השוואה של כמה דברים
  const per = parts.map((k) => duel(a.all[k], b.all[k], CRIT[k].tie)?.win ?? null); if (per.filter((w) => w != null).length < 2) return { ...no("time"), per };
  const pts = [0, 1].map((i) => per.filter((w) => w === i).length); return { win: pts[0] === pts[1] ? "tie" : pts[0] > pts[1] ? 0 : 1, gap: null, why: "", per, pts };
}
// במה שחקן i ניצח
export const wonParts = (res, crit, i) => CRIT[crit].parts.filter((_, k) => res.per?.[k] === i).map((k) => CRIT[k].name).join(", ");

// מכה בלי הכרעה (לא תיקו) לא נספרת, וקוראים אחרת במקומה. הגבול: עד פי שניים קריאות, שהמשחק לא יימשך בלי סוף כשהטלפון לא קולט
export const decided = (calls) => calls.filter((c) => c.res.win != null).length;
export const isOver = (calls, n) => decided(calls) >= n || calls.length >= 2 * n;

// השורה הראשונה בתוצאות
export function headline(wins, ties, n, names) {
  const [a, b] = wins; if (!n) return "נעצר לפני המכה הראשונה";
  if (a !== b) return `${names[a > b ? 0 : 1]} ניצח ${Math.max(a, b)}:${Math.min(a, b)}`;
  return a || ties ? `תיקו ${a}:${b}` : "אין הכרעה";
}

// חיפוש שניים בתמונה מלאה: מי בכל חצי. אם שניים באותו חצי, הברור יותר
export function bySide(lms) { const r = [null, null], sc = (lm) => lm.reduce((s, q) => s + (q.visibility ?? 1), 0); lms.forEach((lm, i) => { const s = (lm[23].x + lm[24].x) / 2 < 0.5 ? 0 : 1; if (r[s] == null || sc(lm) > sc(lms[r[s]])) r[s] = i; }); return r; }
