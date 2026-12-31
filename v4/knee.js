// ברכיים (עדן 26.12.2026). כלל שנמדד על הסט הראשון: 51 ברכיים, 14 הגנות ברגל, 4 ירידות, 3 זוויות (qa/knee_eval.mjs)
// גובה = כמה הברך מתחת לאגן, באורכי גו. עמידה 0.65-0.75, בעיטה נמוכה סביב 0.3, ברך בגובה האגן
// ברך או הגנה: בברך האגן נדחף והגו לא נשען קדימה. בהגנה הברך עולה גבוה יותר והגו זקוף או נשען קדימה
export const LEG = { L: [23, 25, 27], R: [24, 26, 28] }, isKnee = (k) => /knee/.test(k || ""), isLeg = (k) => /knee|teep|low/.test(k || ""), isElbow = (k) => /elbow/.test(k || "");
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
// ברך או טיפ (26.12.2026): LegLifts מוצא את הרמת הרגל, ורשת קטנה מחליטה לפי שנייה של תנועה מה זו הייתה. אימון: qa/leg_data.mjs ואז qa/leg_train.py
const LT = Array.from({ length: 12 }, (_, i) => -500 + 75 * i), LP = [24, 26, 28, 32, 23, 25, 27, 12, 11, 0], TAIL = 340;
const med = (a) => { const s = [...a].sort((x, y) => x - y), n = s.length; return n % 2 ? s[n >> 1] : (s[n / 2 - 1] + s[n / 2]) / 2; };
export function legFeat(F, side, asp) { // F = [{ t: יחסית לשיא, w, lm }]. רגל שמאל = שיקוף, כאילו תמיד ימין. מחזיר { x, yaw, send }
  const R = side === "R", ii = LP.map((i) => (R || !i ? i : i % 2 ? i + 1 : i - 1)), sg = R ? 1 : -1, t = F.map((f) => f.t), P = F.map((f) => ii.map((i) => [sg * f.w[i].x, f.w[i].y, f.w[i].z])), L = F.map((f) => ii.map((i) => [sg * f.lm[i].x * asp, f.lm[i].y]));
  let b = t.map((_, i) => i).filter((i) => t[i] < -450); if (b.length <= 4) b = t.map((_, i) => i).filter((i) => t[i] < t[0] + 300); if (!b.length) return null;
  const avg = (p, i, j) => p[i].map((v, k) => (v + p[j][k]) / 2), size = (p) => { const h = avg(p, 0, 4), s = avg(p, 7, 8); return Math.hypot(...s.map((v, k) => v - h[k])); };
  const yaw = Math.atan2(med(b.map((i) => P[i][0][2] - P[i][4][2])), -med(b.map((i) => P[i][0][0] - P[i][4][0]))), c = Math.cos(yaw), s = Math.sin(yaw), T = med(b.map((i) => size(P[i]))) + 1e-6, T2 = med(b.map((i) => size(L[i]))) + 1e-6, H0 = [0, 1].map((k) => med(b.map((i) => avg(L[i], 0, 4)[k])));
  const rows = P.map((p, i) => { const h = avg(p, 0, 4), q = p.map((v) => { const [x, y, z] = v.map((n, k) => (n - h[k]) / T); return [x * c + z * s, y, z * c - x * s]; }), l = L[i], g = avg(l, 0, 4), at = (n) => l[n].map((v, k) => (v - g[k]) / T2); return [...[1, 2, 3, 5, 6].flatMap((n) => q[n]), ...[0, 1, 2].map((k) => (q[7][k] + q[8][k] + q[9][k]) / 3), ...[1, 2, 3, 6].flatMap(at), ...g.map((v, k) => (v - H0[k]) / T2)]; });
  const x = LT.flatMap((at) => { let j = t.findIndex((v) => v >= at); if (j < 0) return rows.at(-1); if (!j) return rows[0]; const a = (at - t[j - 1]) / (t[j] - t[j - 1] || 1); return rows[j].map((v, k) => rows[j - 1][k] * (1 - a) + v * a); });
  const [h, , a] = LEG[side], sc = F.filter((f) => f.t > -450 && f.t < 350).map((f) => (Math.hypot(f.w[a].x - f.w[h].x, f.w[a].z - f.w[h].z) - (f.w[a].y - f.w[h].y)) / (Math.hypot(...torso(f.w)) || 1));
  return { x: [...x, s, c], yaw: (yaw * 180) / Math.PI, send: Math.max(...sc.map((_, i) => Math.min(...sc.slice(Math.max(0, i - 1), i + 2)))) }; // send = כמה כף הרגל נשלחה קדימה ולמעלה, הרגע הכי חזק ב-3 פריימים
}
export function legProb(nets, x) { // [אחר, ברך, טיפ]
  const A = nets.map((n) => { const v = x.map((q, i) => (q - n.mu[i]) / n.sd[i]), h = n.a.map((w, k) => Math.max(0, w.reduce((s, q, i) => s + q * v[i], n.ab[k]))), z = n.b.map((w, k) => w.reduce((s, q, i) => s + q * h[i], n.bb[k])), m = Math.max(...z), e = z.map((q) => Math.exp(q - m)), S = e.reduce((p, q) => p + q); return e.map((q) => q / S); });
  return A[0].map((_, k) => A.reduce((s, p) => s + p[k], 0) / A.length);
}
export const legKind = ([o, k, p], yaw, send) => (p > 0.3 && p > k && send > 0.7 && Math.abs(yaw) < 30 ? "teep" /* 7.6: מול המצלמה ורואים שכף הרגל נשלחה (הטעיות שם עד 0.42). 27.12 טיפ קדמי אמיתי נפסל */ : p > o && p > k ? (Math.abs(yaw) >= 30 && send < 0.9 && p < 0.9 ? null : "teep") : k > o ? "knee" : null); // מהצד רואים אם כף הרגל נשלחה: הטעיה והגנה ברגל לא נספרות כטיפ. מול המצלמה זה לא נמדד. בסאק הרגל נעצרת כפופה ולא נשלחת, אז ביטחון גבוה מספיק
// לואו קיק (8.1): LegSwings מוצא את ההנפה, ושתי רשתות קטנות מחליטות יחד: אחת לפי התנועה לאורך זמן (legFeat) ואחת לפי מדידות פשוטות (swingFeat). אימון: qa/low_data.mjs ואז qa/low_train.py
export const LOW = { d: 1.15, p: 0.5, tail: 355, askP: 0.65 }; // askP: כשהמאמן ביקש לואו ברגל הזאת, מספיקה הנפה קטנה (min של LegSwings) אם הרשת בטוחה יותר. לואו ישר אל המצלמה נמדד 0.97-1.04 (28.12)
// // d: הנפה קטנה יותר היא צעד או רעידה של הזיהוי (לואו אמיתי 1.17 ומעלה, חוץ מ-2 מתוך 70)
const bend = (w, [h, k, a]) => { const p = AX.map((c) => w[h][c] - w[k][c]), q = AX.map((c) => w[a][c] - w[k][c]); return (Math.acos(Math.max(-1, Math.min(1, p.reduce((s, v, i) => s + v * q[i], 0) / (Math.hypot(...p) * Math.hypot(...q) || 1)))) * 180) / Math.PI; };
export function swingFeat(F, side, d, asp) { // F כמו ב-legFeat. כמה הרגל ישרה, גובה כף הרגל והברך, כמה רחוק נשלחה, הישענות הגו, וכמה זזו שתי כפות הרגליים בתמונה
  const leg = LEG[side], ot = LEG[side === "L" ? "R" : "L"][2], [h, , a] = leg, M = F.filter((f) => Math.abs(f.t) < 350).map(({ w, lm }) => ({ ka: bend(w, leg), fl: footLow(w, leg), kl: kneeLow(w, leg), hz: Math.hypot(w[a].x - w[h].x, w[a].z - w[h].z) / (Math.hypot(...torso(w)) || 1), lean: leanBack(w), T: Math.hypot(((lm[11].x + lm[12].x - lm[23].x - lm[24].x) / 2) * asp, (lm[11].y + lm[12].y - lm[23].y - lm[24].y) / 2) || 1, ax: lm[a].x * asp, ay: lm[a].y, ox: lm[ot].x * asp, oy: lm[ot].y }));
  if (M.length < 5) return null; const mx = (k) => Math.max(...M.map((m) => m[k])), mn = (k) => Math.min(...M.map((m) => m[k])), pk = M.reduce((p, m) => (m.hz - m.fl > p.hz - p.fl ? m : p)), T = M[M.length >> 1].T, go = (x, y) => Math.hypot(mx(x) - mn(x), mx(y) - mn(y)) / T;
  return [pk.ka, mn("fl"), pk.fl, mn("kl"), mx("hz"), pk.hz, pk.lean, go("ox", "oy"), go("ax", "ay"), mx("T") / mn("T"), mn("ka"), d];
}
// בלואו קיק היד של אותו צד נזרקת לאיזון, ונספרת כישר או כהוק (27.12: ב-13 מתוך 21 קומבינציות, 0.2-0.53 שנ' לפני הבעיטה. קרוס אמיתי לפני לואו: 1.1 ומעלה). hits = [{ k, t, arm }], ימין = מספר זוגי גם ביד וגם ברגל
export const noSwing = (hits) => hits.filter((h) => isLeg(h.k) || !hits.some((x) => /low/.test(x.k) && x.arm % 2 === h.arm % 2 && x.t > h.t && x.t - h.t < 600));
export function lowProb(N, F, side, d, asp) { const f = F.length > 11 && legFeat(F, side, asp), m = f && swingFeat(F, side, d, asp); return m ? (legProb(N.t, f.x)[1] + legProb(N.p, m.map((v, i) => Math.min(Math.max(v, N.lo[i]), N.hi[i])))[1]) / 2 : 0; }
export class Legs { // { t, side, kind: "knee" | "teep" | null, p } כ-0.35 שנ' אחרי השיא. null = הרמת רגל שהיא לא מכה
  constructor(nets, asp = 9 / 16, low = null) { this.n = nets; this.low = low; this.want = null; /* הרגל שביקשנו עכשיו ללואו */ this.asp = asp; this.find = new LegLifts(); this.sw = new LegSwings(); this.F = []; this.q = []; this.lq = []; this.hit = this.lowAt = -1e9; }
  get w() { const [L, R] = this.find.w; return { L: L[1], R: R[1] }; }
  reset() { this.find.reset(); this.sw.reset(); this.F = []; this.q = []; this.lq = []; }
  get busy() { return !!(this.q.length || this.find.c || (this.low && (this.lq.length || this.sw.c || Object.values(this.sw.s).some((x) => x.cur?.d >= LOW.d)))); } // רגל באוויר או בבדיקה: עוד לא יודעים אם זו מכה
  around(t) { return this.F.filter((f) => f.t > t - 1500).map((f) => ({ ...f, t: f.t - t })); }
  lowKick(now) { // אותה תנועה נתפסת גם כהרמת רגל: קודם מחכים להחלטה אם זו ברך או טיפ
    const e = this.lq[0]; if (!e || now - e.t < LOW.tail || this.find.c || this.q.some((c) => Math.abs(c.t - e.t) < 700)) return null; this.lq.shift();
    if (Math.abs(e.t - this.hit) < 700) return null; const p = lowProb(this.low, this.around(e.t).filter((f) => f.t < LOW.tail - 10), e.side, e.d, this.asp); if (!(p > (e.d < LOW.d ? LOW.askP : LOW.p))) return null;
    this.hit = this.lowAt = e.t; return { t: e.t, side: e.side, kind: "low", p: [1 - p, p], d: e.d };
  }
  update(w, lm, now) {
    if (this.F.length && now - this.F.at(-1).t > 500) this.reset(); this.F.push({ t: now, w, lm }); while (this.F[0].t < now - 2600) this.F.shift();
    const e = this.find.update(w, now, (i) => (lm[i].visibility ?? 1) >= 0.4); if (e) this.q.push(e);
    if (this.low) { const s = this.sw.update(w, lm, now); if (s && (s.d >= LOW.d || this.want === s.side)) this.lq.push(s); }
    if (!this.q.length || now - this.q[0].t < TAIL) return this.low ? this.lowKick(now) : null;
    const c = this.q.shift(), F = this.around(c.t), look = (side) => { const f = F.length > 11 && legFeat(F, side, this.asp); if (!f) return null; const p = legProb(this.n, f.x); return { ...c, side, kind: legKind(p, f.yaw, f.send), p, send: f.send, yaw: f.yaw }; };
    const a = look(c.side), b = look(c.side === "L" ? "R" : "L"); const r = (a && b && a.p[0] > 0.5 && b.kind && b.p[0] < 0.2 ? b : a) || { ...c, kind: null }; if (r.kind) { if (Math.abs(r.t - this.lowAt) < 700) return null; this.hit = r.t; } return r; // 7.5: מהצד המאתר תופס לפעמים את הרגל השנייה. אם ברגל שלו אין מכה ובשנייה יש בבירור, זו השנייה
  }
}
// לואו קיק, שלב ההקלטה (7.6): הברך כמעט לא עולה, אז מודדים כמה כף הרגל התרחקה מהמקום שלה בעמידה, באורכי גו. כל הנפה מצפצפת, והסוג והרגל = מה שביקשנו
export class LegSwings { // { t, side, kind: "low", d } כשכף הרגל בדרך חזרה
  constructor(o = {}) { this.o = { on: 0.45, min: 0.95, gap: 700, stuck: 1500, ...o }; this.last = -1e9; this.reset(); }
  reset() { this.s = { L: {}, R: {} }; this.c = null; }
  update(w, lm, now) {
    const o = this.o, T = Math.hypot(...torso(w)) || 1;
    for (const side of ["L", "R"]) {
      const [h, , a] = LEG[side], S = this.s[side]; if ([h, a].some((i) => (lm[i].visibility ?? 1) < 0.4)) { S.cur = null; continue; }
      const v = AX.map((c) => (w[a][c] - w[h][c]) / T); S.base ??= v; const d = Math.hypot(...v.map((q, i) => q - S.base[i]));
      if (d < o.on) { const dt = Math.min(now - (S.t ?? now), 100); S.base = S.base.map((q, i) => q + (dt / 350) * (v[i] - q)); }
      S.t = now; if (d >= o.on) { if (!S.cur || d > S.cur.d) S.cur = { t: now, d, from: S.cur?.from ?? now }; if (now - S.cur.from > o.stuck) { S.base = v; S.cur = null; } } // החליף עמידה: לומדים את המקום החדש
      if (S.cur && d < 0.7 * S.cur.d) { const e = S.cur; S.cur = null; if (e.d >= o.min && e.t - this.last > o.gap && (!this.c || e.d > this.c.d)) this.c = { t: e.t, d: e.d, side, at: this.c?.at ?? now }; }
    }
    if (!this.c || now - this.c.at < 200) return null; // הגוף מסתובב, אז גם הרגל שעומדת "זזה". לוקחים את זו שהתרחקה יותר
    const { t, d, side } = this.c; this.c = null; this.last = t; return { t, d, side, kind: "low" };
  }
}
