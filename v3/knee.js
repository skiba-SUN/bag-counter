// ברכיים (עדן 26.12.2026). כלל שנמדד על הסט הראשון: 51 ברכיים, 14 הגנות ברגל, 4 ירידות, 3 זוויות (qa/knee_eval.mjs)
// גובה = כמה הברך מתחת לאגן, באורכי גו. עמידה 0.65-0.75, בעיטה נמוכה סביב 0.3, ברך בגובה האגן
// ברך או הגנה: בברך האגן נדחף והגו לא נשען קדימה. בהגנה הברך עולה גבוה יותר והגו זקוף או נשען קדימה
export const LEG = { L: [23, 25, 27], R: [24, 26, 28] }, isKnee = (k) => /knee/.test(k || ""), isLeg = (k) => /knee|teep/.test(k || "");
const AX = ["x", "y", "z"], mid = (a, b) => AX.map((c) => (a[c] + b[c]) / 2);
export const torso = (w) => { const s = mid(w[11], w[12]), h = mid(w[23], w[24]); return s.map((v, i) => v - h[i]); };
export const kneeLow = (w, [h, k]) => (w[k].y - w[h].y) / (Math.hypot(...torso(w)) || 1);
export const footLow = (w, [h, , a]) => (w[a].y - w[h].y) / (Math.hypot(...torso(w)) || 1); // כמה כף הרגל מתחת לאגן. עמידה סביב 1.5, ברך 0.8, טיפ קרוב ל-0
export function leanBack(w) { // חיובי = הגו נשען אחורה. קדימה = לאן האף פונה, במאונך לקו האגן
  const t = torso(w), dx = w[23].x - w[24].x, dz = w[23].z - w[24].z, l = Math.hypot(dx, dz) || 1; let fx = -dz / l, fz = dx / l; const e = mid(w[7], w[8]);
  if (fx * (w[0].x - e[0]) + fz * (w[0].z - e[2]) < 0) { fx = -fx; fz = -fz; }
  return -(t[0] * fx + t[2] * fz) / (Math.hypot(...t) || 1);
}
export class KneeWatch {
  constructor(leg, o = {}) { this.leg = leg; this.o = { up: 0.36, diff: 0.25, down: 0.15, gap: 300, m: kneeLow, ...o }; this.reset(); this.last = -1e9; }
  reset() { this.min = null; }
  // מחזיר { t, low, lean } כשהברך התחילה לרדת. diff: הרגל השנייה נשארה למטה, כדי שירידה בשתי הברכיים לא תיספר
  update(w, now) {
    const o = this.o, a = o.m(w, this.leg), b = o.m(w, this.leg === LEG.L ? LEG.R : LEG.L);
    if (!this.min) { if (a < o.up && b - a > o.diff && now - this.last > o.gap) this.min = { low: a, t: now, lean: leanBack(w) }; return null; }
    if (a < this.min.low) this.min = { low: a, t: now, lean: this.min.lean * 0.5 + leanBack(w) * 0.5 };
    if (a < this.min.low + o.down) return null;
    const m = this.min; this.min = null; this.last = now; return m;
  }
}
export const isCheck = ({ low, lean }) => lean < -0.105 || 2 * lean + low < -0.27; // הגנה או ירידה, לא ברך
// שתי הרגליים יחד: מהצד המודל מחליף ביניהן לרגע, ואז אותה ברך נראית פעמיים. מחכים 150 מ"ש ולוקחים את הרגל שעלתה גבוה יותר
export class Knees {
  constructor() { this.w = { L: new KneeWatch(LEG.L), R: new KneeWatch(LEG.R) }; this.last = -1e9; this.c = null; }
  reset() { this.w.L.reset(); this.w.R.reset(); this.c = null; }
  hide() { this.w.L.reset(); this.w.R.reset(); this.off = true; } // רגל מוסתרת בפריים הזה: לא מודדים, אבל ברך שכבר נתפסה לא הולכת לאיבוד
  update(w, now) { // מחזיר { t, side, check } או null
    if (this.off) this.off = false; else for (const s of ["L", "R"]) { const e = this.w[s].update(w, now); if (e && e.t - this.last > 450) { if (!this.c) this.c = { ...e, side: s, at: now }; else if (e.low < this.c.low) this.c = { ...e, side: s, at: this.c.at }; } }
    if (!this.c || now - this.c.at < 150) return null;
    const c = this.c; this.c = null; this.last = c.t; return { t: c.t, side: c.side, low: c.low, lean: c.lean, check: isCheck(c) };
  }
}
// טיפים, שלב ההקלטה (עדן 26.12.2026): כל הרמת רגל מצפצפת, לפי הברך או לפי כף הרגל. הסוג (תאילנדי או יפני) = מה שביקשנו. רק אחרי ההקלטה נדע אם אפשר להבדיל
export class LegLifts {
  constructor() { const f = { m: footLow, up: 0.85, diff: 0.5, down: 0.2 }; this.w = [["L", new KneeWatch(LEG.L)], ["R", new KneeWatch(LEG.R)], ["L", new KneeWatch(LEG.L, f)], ["R", new KneeWatch(LEG.R, f)]]; this.last = -1e9; this.c = null; }
  reset() { for (const [, w] of this.w) w.reset(); this.c = null; }
  update(w, now, see = () => true) { // מחזיר { t, side } או null. אותה הרמה נתפסת בשני המדדים ולפעמים בשתי הרגליים: מחכים 250 מ"ש, וכף הרגל קובעת
    this.w.forEach(([side, k], i) => { if (!(i > 1 ? k.leg : k.leg.slice(0, 2)).every(see)) return k.reset(); /* כל רגל לעצמה: מהצד הרגל הרחוקה מוסתרת, והקרובה עדיין נראית */ const e = k.update(w, now); if (e && e.t - this.last > 600 && (!this.c || (i > 1 && !this.c.foot))) this.c = { t: e.t, side, foot: i > 1, at: this.c?.at ?? now }; });
    if (!this.c || now - this.c.at < 250) return null;
    const { t, side } = this.c; this.c = null; this.last = t; return { t, side };
  }
}
