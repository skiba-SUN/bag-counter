// 6.0 (25.12.2026): רשת קטנה שמסתכלת על כל התנועה (1.3 שנ'), במקום כללים של "היד יצאה וחזרה לגארד".
// למה: ברצף מהיר היד לא חוזרת לגארד, אז מ-5 הוקים נספרו 1-2. כאן כל מכה היא שיא בזמן, ולא יציאה וחזרה.
// אימון: qa/tcn_data.mjs ואז qa/tcn_train.py. אותו חישוב בדיוק כמו שם (qa/tcn_check.mjs משווה).
export const TPTS = [0, 11, 12, 13, 14, 15, 16, 23, 24, 25, 26, 27, 28, 7, 8];
const MIR = [0, 2, 1, 4, 3, 6, 5, 8, 7, 10, 9, 12, 11, 14, 13], USE = [0, 1, 2, 3, 4, 5, 6, 7, 8, 11, 12], DIL = [1, 2, 4, 6, 6], R = 38, LA = 7, HZ = 30;
export const TK = ["none", "straight", "hook", "upper"];
export class MotionNet {
  constructor(net, arm) { this.n = net; this.right = arm === 16; this.h = net.i.b.length; this.reset(); }
  reset() { this.x = []; this.P = []; this.C = null; this.tor = []; this.prev = null; this.next = null; this.last = -1e9; this.lastKind = 0; this.lo = 1; this.k = 0; this.V = []; this.hold = null; this.reach = []; }
  // w = 33 נקודות עולם, v = נראות. מחזיר מכות שזוהו עכשיו: [{ t, kind, p }] (באיחור של כ-0.3 שנ')
  push(w, lm, now) {
    const f = { t: now, p: TPTS.map((_, i) => { const q = w[TPTS[this.right ? MIR[i] : i]]; return [this.right ? -q.x : q.x, q.y, q.z]; }), v: [5, 6].map((i) => lm[TPTS[this.right ? MIR[i] : i]].visibility ?? 1) };
    if (this.prev && now - this.prev.t > 500) this.reset();
    this.V.push([now, f.v[0]]); while (this.V[0][0] < now - 1200) this.V.shift();
    if (!this.prev) { this.prev = f; this.next = now; return []; }
    const out = [], a0 = this.prev;
    while (this.next <= now) { const a = (this.next - a0.t) / Math.max(now - a0.t, 1); this.tick(a0.p.map((q, i) => q.map((c, j) => c * (1 - a) + f.p[i][j] * a)), f.v, this.next); const h = this.peak(); if (h) out.push(h); this.next += 1000 / HZ; }
    this.prev = f; return out;
  }
  tick(p, v, t) {
    this.reach.push([t, Math.hypot(...p[5].map((c, k) => c - p[1][k]))]); if (this.reach.length > 75) this.reach.shift();
    const mid = (i, j) => p[i].map((c, k) => (c + p[j][k]) / 2), s = mid(1, 2), h = mid(7, 8), T0 = Math.hypot(...s.map((c, k) => c - h[k]));
    this.tor.push(T0); if (this.tor.length > 300) this.tor.shift();
    if (!(this.k++ % 15) || this.tor.length < 30) this.T = Math.max([...this.tor].sort((a, b) => a - b)[this.tor.length >> 1], 1e-3);
    const yaw = Math.atan2(p[8][2] - p[7][2], p[7][0] - p[8][0]), al = 1 / (1.5 * HZ);
    if (!this.C) this.C = [Math.cos(yaw), Math.sin(yaw)]; this.C = [this.C[0] + al * (Math.cos(yaw) - this.C[0]), this.C[1] + al * (Math.sin(yaw) - this.C[1])];
    const psi = Math.atan2(this.C[1], this.C[0]), c = Math.cos(psi), n = Math.sin(psi), r = p.map(([x, y, z]) => [(x * c - z * n) / this.T, y / this.T, (x * n + z * c) / this.T]), d = (i, j) => r[i].map((q, k) => q - r[j][k]);
    const x = [...USE.flatMap((i) => r[i]), ...d(5, 1), ...d(5, 3), ...d(5, 0), ...v].map((q, i) => (q - this.n.mu[i]) / this.n.sd[i]);
    this.x.push({ t, x: Float32Array.from(x) }); if (this.x.length > R + 1) this.x.shift();
    this.P.push({ t: this.x[Math.max(0, this.x.length - 1 - LA)].t, p: this.forward() }); if (this.P.length > 24) this.P.shift();
    if (this.keep) { const K = this.keep, e = this.P.at(-1), q = [t, 0, 0, 0, this.reach.at(-1)[1], v[0]]; K.push(q); if (K.length > 450) K.shift(); const row = K.findLast((x) => x[0] === e.t); if (row) row.splice(1, 3, e.p[1], e.p[2], e.p[3]); } // 15 שנ' בשביל weak ב-coach.js: [זמן, ביטחון לפי TK, כמה היד פתוחה, כמה רואים אותה]
  }
  forward() { // כמה רשתות שאומנו מהתחלה שונה (n.more): ממוצע ההצבעות. זיוף של רשת אחת נופל
    const A = [this.n, ...(this.n.more || [])].map((n) => this.one(n)); return A[0].map((_, k) => A.reduce((s, p) => s + p[k], 0) / A.length);
  }
  one(N) {
    const H = this.h; let L = []; for (let i = 0; i <= R; i++) { const x = this.x[Math.max(0, this.x.length - 1 - R + i)].x, o = new Float32Array(H); for (let h = 0; h < H; h++) { let s = N.i.b[h]; const w = N.i.w[h]; for (let j = 0; j < x.length; j++) s += w[j] * x[j]; o[h] = s; } L.push(o); }
    let need = [R]; const plan = []; for (let q = DIL.length - 1; q >= 0; q--) { plan.unshift(need); const s = new Set(); for (const i of need) { s.add(i); s.add(i - DIL[q]); s.add(i - 2 * DIL[q]); } need = [...s]; } // רק הנקודות שמשפיעות על הפלט
    DIL.forEach((D, q) => { const C = N.c[q], M = []; for (const i of plan[q]) { const o = new Float32Array(H), a = L[i - 2 * D], b = L[i - D], e = L[i]; for (let h = 0; h < H; h++) { let s = C.b[h]; const w = C.w[h]; for (let j = 0; j < H; j++) s += w[0][j] * a[j] + w[1][j] * b[j] + w[2][j] * e[j]; o[h] = e[h] + Math.max(0, s); } M[i] = o; } L = M; });
    const z = N.o.b.map((b, k) => b + N.o.w[k].reduce((s, w, j) => s + w * L[R][j], 0)), m = Math.max(...z), e = z.map((q) => Math.exp(q - m)), S = e.reduce((a, b) => a + b, 0); return e.map((q) => q / S);
  }
  peak(th = this.n.th ?? 0.6) { // שיא מקומי, אחרי ששני פריימים ירדו ממנו
    const P = this.P, n = P.length; if (n < 6) return null;
    const q = (i) => [1, 2, 3].map((k) => 0.25 * P[i - 1].p[k] + 0.5 * P[i].p[k] + 0.25 * P[i + 1].p[k]), top = (i) => Math.max(...q(i)), kind = (i) => q(i).indexOf(top(i)) + 1, i = n - 4, s = top(i);
    if (this.hold) { const h = this.hold; if (top(n - 2) > 0.3 && P[n - 2].t - h.t < 270) return null; this.hold = null; return this.emit(h.t, h.p, top); } // 7.2: התנועה עוד לא נגמרה והסוג מתחלף באמצע
    this.lo = Math.min(this.lo, s);
    if (s < th || top(i + 1) > s || top(i + 2) > s || top(i - 1) > s || P[i].t - this.last < 300) return null;
    if (!this.V.some(([t, v]) => t > P[i].t - 150 && v >= 0.3)) return null; // היד נראתה ברגע המכה (6.7) או מיד אחריה (כמו ב-6.6). כל אחד לבדו זרק מכות אמיתיות: עד 6.6 8 מ-150, ומ-6.7 2 הוקים שהיד בהם מוסתרת בפגיעה
    if ([n - 3, n - 2].some((j) => top(j) > 0.4 && kind(j) !== kind(i))) { this.hold = { t: P[i].t, p: s }; return null; }
    return this.emit(P[i].t, s, top);
  }
  stayed(a, b) { // 8.0: היד נשארה בחוץ בין שני רגעים (מכה איטית שמוחזקת ואז חוזרת): לא התקפלה אפילו ב-15%. ג'ב כפול אמיתי תמיד מתקפל
    const at = (t) => Math.max(...this.reach.filter(([q]) => Math.abs(q - t) < 100).map(([, r]) => r)), low = Math.min(...this.reach.filter(([q]) => q >= a && q <= b).map(([, r]) => r)); return low > 0.85 * Math.min(at(a), at(b));
  }
  emit(t, p, top) { // הסוג לפי כל התנועה ולא לפי הרגע החזק: קרוס שמתחיל כמו הוק (26.12) נקרא "הוק ימין"
    const P = this.P, i = P.findIndex((x) => x.t === t); let a = i, b = i; while (a > 1 && top(a - 1) > 0.3 && P[a - 1].t > Math.max(this.last + 170, t - 300)) a--; while (b < P.length - 2 && top(b + 1) > 0.3 && P[b + 1].t < t + 270) b++; // לא נכנסים לתוך המכה שלפני ולא לזו שאחרי
    const S = [1, 2, 3].map((k) => P.slice(a, b + 1).reduce((n, x) => n + x.p[k], 0)), kind = S.indexOf(Math.max(...S)) + 1;
    if (t - this.last < 480 && kind === this.lastKind && this.lo > (kind === 1 ? 0.4 : 0.15)) { this.last = t; return null; } // עדיין אותה מכה, גם בדרך חזרה. // אפרקט איטי נתן שני שיאים (25.12: 4 נספרו כ-6). מכה חדשה מאותו סוג = הזיהוי ירד באמת ביניהן
    if (kind === 1 && this.lastKind === 1 && t - this.last < 1500 && this.stayed(this.last, t)) { this.last = t; this.lo = 1; return null; }
    this.last = t; this.lastKind = kind; this.lo = 1; return { t, kind: TK[kind], p };
  }
}
