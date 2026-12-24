// 5.0 (24.12.2026): הוק ואפרקט ביחס לעמידה שלפני המכה. בהוק האגן מסתובב עד 90° יחד עם היד, ולכן ביחס לאגן (CycleCounter) היד כמעט לא חוצה את הגוף.
// כאן כיוון האגן נלמד רק כשהיד עומדת, ונשאר קפוא בזמן המכה. כל תנועה (יציאה וחזרה) הופכת ל-30 מדדים, ומסווג לינארי קטן (strike_net.js) אומר: כלום / ישרה / הוק / אפרקט.
// אימון: qa/strike_rows.mjs ואז qa/strike_train.py. בדיקה בלי לרמות (כל סט נבדק במודל שלא ראה אותו): qa/strike_eval.mjs
import { CycleCounter, armMetrics } from "./counters.js";
import { NET } from "./strike_net.js";
export const SEG = { on: 0.35, off: 0.22, rel: 0.45, maxDur: 2500, minDur: 80, follow: 0.1, turn: 0.08 };
const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));
const yaw2 = (l, r) => Math.atan2(r.z - l.z, l.x - r.x); // 0 = פנים למצלמה
export class StanceWatch {
  constructor(arm) { this.arm = arm; this.sg = arm[0] === 11 ? 1 : -1; this.reset(); }
  reset() { this.psi = this.g = this.slow = this.seg = null; this.still = 0; this.last = 0; }
  // מחזיר תנועה שהסתיימה עכשיו, או null. this.seg = תנועה פתוחה
  update(W, now, legs) {
    const [s, e, w] = this.arm, sg = this.sg, m = armMetrics(W, this.arm), L = m.len || 1, yaw = yaw2(W[23], W[24]), sy = yaw2(W[11], W[12]);
    if (this.last && now - this.last > 500) this.seg = null; // היד לא נראתה חצי שנייה: התנועה לא ידועה
    this.last = now; this.psi ??= yaw;
    const c = Math.cos(this.psi), n = Math.sin(this.psi), rot = (p) => [(sg * (p.x * c - p.z * n)) / L, -p.y / L, -(p.x * n + p.z * c) / L]; // [חוצה את הגוף, למעלה, קדימה] באורכי יד
    const p = rot(W[w]), el = rot(W[e]), sh = rot(W[s]);
    this.g ??= p; this.slow ??= p;
    this.slow = this.slow.map((x, i) => x + 0.25 * (p[i] - x));
    this.still = Math.hypot(...p.map((x, i) => x - this.slow[i])) < 0.08 ? this.still || now : 0;
    const d = Math.hypot(...p.map((x, i) => x - this.g[i]));
    if (!this.seg) {
      if (d < SEG.on) {
        if (d < SEG.off || (this.still && now - this.still > 400)) { this.g = this.g.map((x, i) => x + SEG.follow * (p[i] - x)); this.psi += SEG.turn * wrap(yaw - this.psi); }
        return null;
      }
      this.seg = { F: [], max: 0, t0: now, g: this.g };
    }
    const S = this.seg;
    S.F.push({ t: now, d, dp: p.map((x, i) => x - S.g[i]), p, el, sh, ang: m.angle, reach: m.reach, hy: sg * wrap(yaw - this.psi), sy: sg * wrap(sy - this.psi), lift: legs ? Math.abs(W[27].y - W[28].y) : 0 });
    S.max = Math.max(S.max, d);
    const over = now - S.t0 > SEG.maxDur;
    if (d >= Math.max(SEG.off, SEG.rel * S.max) && !over) return null;
    if (over) { this.g = p; this.psi = yaw; }
    this.seg = null;
    return !over && now - S.t0 >= SEG.minDur && S.F.length > 2 ? S : null;
  }
}
const best = (F, k) => F.reduce((a, b) => (k(b) > k(a) ? b : a));
export function features(S) {
  const F = S.F, mx = (k) => Math.max(...F.map(k)), mn = (k) => Math.min(...F.map(k)), pk = best(F, (f) => f.d), up = best(F, (f) => f.dp[1]);
  const fa = (q) => q.p.map((x, i) => x - q.el[i]), ua = pk.el.map((x, i) => x - pk.sh[i]), fp = fa(pk);
  return { dx: pk.dp[0], dy: pk.dp[1], dz: pk.dp[2], xmax: mx((f) => f.dp[0]), xmin: mn((f) => f.dp[0]), ymax: up.dp[1], ymin: mn((f) => f.dp[1]), zmax: mx((f) => f.dp[2]), zmin: mn((f) => f.dp[2]),
    ang: pk.ang / 90, amax: mx((f) => f.ang) / 90, amin: mn((f) => f.ang) / 90, angup: up.ang / 90, rmax: mx((f) => f.reach), elh: pk.el[1] - pk.sh[1], elhmax: mx((f) => f.el[1] - f.sh[1]), elup: up.el[1] - up.sh[1],
    wh: pk.p[1] - pk.sh[1], whmax: mx((f) => f.p[1] - f.sh[1]), whmin: mn((f) => f.p[1] - f.sh[1]), fx: fp[0], fy: fp[1], fz: fp[2], fyup: fa(up)[1], ux: ua[0], uz: ua[2],
    hy: mn((f) => f.hy), hyx: mx((f) => f.hy), sy: mn((f) => f.sy), syx: mx((f) => f.sy), max: S.max, dur: (F.at(-1).t - F[0].t) / 1000, tpk: (pk.t - F[0].t) / 1000, lift: mx((f) => f.lift) };
}
export const KINDS = ["none", "straight", "hook", "upper"];
export function classify(S, net = NET) { // ציון לכל סוג
  const f = features(S), z = net.f.map((k, i) => Math.max(-4, Math.min(4, (f[k] - net.m[i]) / net.s[i])));
  return KINDS.map((_, c) => z.reduce((a, x, i) => a + x * net.w[i][c], net.w[z.length][c]));
}
const peakT = (S) => best(S.F, (f) => f.d).t;
// הוק או אפרקט: סופר כשהמסווג מזהה את המכה, או כשהמונה הישן מזהה והמסווג לא מתנגד בבירור
export class BentCounter extends CycleCounter {
  constructor(arm, kind, opts = {}, net = NET) { super(arm, kind, opts); this.net = net; this.sw = new StanceWatch(arm); this.c = KINDS.indexOf(kind); this.lastHit = -1e9; this.lastEnd = -1e9; this.prev = null; this.need = 0.6; this.veto = 4; this.dead = 600; }
  start(now) { super.start(now); }
  margin(S) { const z = classify(S, this.net); return z[this.c] - Math.max(...z.filter((_, i) => i !== this.c)); }
  update(world, now, legs = true, inGuard = true) {
    const cyc = super.update(world, now, legs, inGuard), S = this.sw.update(world, now, legs);
    if (S) this.prev = S;
    if (S) { const m = this.margin(S); if (m > this.need) return this.hit(peakT(S), now, m); }
    if (!cyc) return false;
    const t = this.hitT, seg = this.sw.seg && this.sw.seg.t0 - 250 <= t && this.sw.seg.F.length > 2 ? this.sw.seg : this.prev && this.prev.t0 - 250 <= t && this.prev.F.at(-1).t + 250 >= t ? this.prev : null;
    const m = seg ? this.margin(seg) : 0;
    return m > -this.veto ? this.hit(t, now, m) : false;
  }
  hit(t, now, m) { // אותה מכה זוהתה בשתי הדרכים, או בחזרה מהמכה: פעם אחת
    if (t - this.lastHit < this.dead) return false;
    this.lastHit = this.hitT = t; this.hitScore = m; return true;
  }
}
