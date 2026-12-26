// שכבת האור על הגוף (עדן 26.12.2026: "אנימציה מוארת, טכנולוגית, כאילו יש איזה מין תוכנה על הבן אדם עצמו בזמן הסריקה").
// לתצוגה בלבד: מקבלת את נקודות הגוף שהזיהוי כבר חישב, ולא מחזירה לו כלום. לא נכנסת לסרטון שנשמר.
import { drawSpace, drawTarget } from "./space.js";
const B = "74,170,225", R = "224,52,43", W = "236,232,224";
const LIMBS = [[11, 13, 0.085, 0.065, "a15"], [13, 15, 0.065, 0.045, "a15"], [12, 14, 0.085, 0.065, "a16"], [14, 16, 0.065, 0.045, "a16"], [23, 25, 0.13, 0.09, "a27"], [25, 27, 0.085, 0.05, "a27"], [24, 26, 0.13, 0.09, "a28"], [26, 28, 0.085, 0.05, "a28"]]; // עובי ביחס לגו
const CHAIN = { 15: [11, 13, 15], 16: [12, 14, 16], 27: [23, 25, 27], 28: [24, 26, 28] };
const mix = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];

export class BodyLayer {
  constructor() { this.reset(); }
  reset() { this.p = null; this.t = 0; this.hitAt = -1e9; this.limb = 0; this.trail = []; this.spot = null; this.call = null; this.el = null; }
  hit(limb, now, name, spot) { this.hitAt = now; this.limb = limb; this.spot = spot || null; if (name) this.call = { name, at: now, limb, out: null }; } // spot = איפה היד הייתה בשיא, בתמונה
  speed(ms, limb) { if (this.call && this.call.limb === limb) this.call.out = ms; }
  pose(lm, X, Y, now) { // נקודות על המסך, מוחלקות: רעד קטן נעלם, תנועה אמיתית מיידית
    if (!lm) { this.p = null; this.trail = []; return; }
    const same = this.p && now - this.t < 400, near0 = Math.hypot(X(lm[11].x) - X(lm[23].x), Y(lm[11].y) - Y(lm[23].y)) * 0.05 + 1; this.t = now;
    this.p = lm.map((q, i) => { const n = [X(q.x), Y(q.y)], a = this.p?.[i]; return a && same ? mix(a, n, Math.min(1, 0.45 + Math.hypot(a[0] - n[0], a[1] - n[1]) / near0)) : n; });
  }
  // העולם סביב הגוף: מחשיכים את החדר, מציירים את החלל, ומוחקים אותו מהגוף עצמו. כך זה נראה מאחוריו בלי לגזור את התמונה, שעולה בזיהוי
  back(g, lm, X, Y, now, o) {
    this.pose(lm, X, Y, now); const G = g, q0 = Math.min(1, 0.7 / o.k), w = Math.round(g.canvas.width * q0), h = Math.round(g.canvas.height * q0), u = o.u * q0, p = this.p?.map((v) => [v[0] * q0, v[1] * q0]), cv = (this.cv ||= document.createElement("canvas")); // נמדד 26.12: ברזולוציה מלאה הרקע האט את הזיהוי בחמישית. ברזולוציה נמוכה הוא כמעט חינם, ונראה רחוק יותר
    if (cv.width !== w || cv.height !== h) { cv.width = w; cv.height = h; } g = cv.getContext("2d"); g.clearRect(0, 0, w, h); const put = () => G.drawImage(cv, 0, 0, G.canvas.width, G.canvas.height), hot = Math.max(0, 1 - (now - this.hitAt) / 720);
    g.fillStyle = `rgba(0,5,10,${o.scan ? 0.42 : 0.6})`; g.fillRect(0, 0, w, h);
    const m = p && [11, 12, 23, 24].reduce((a, i) => [a[0] + p[i][0] / 4, a[1] + p[i][1] / 4], [0, 0]), T = p ? Math.hypot((p[11][0] + p[12][0] - p[23][0] - p[24][0]) / 2, (p[11][1] + p[12][1] - p[23][1] - p[24][1]) / 2) : h * 0.18, foot = p ? Math.max(p[27][1], p[28][1]) : h * 0.86;
    const c = m || [w / 2, h * 0.5]; this.c = this.c && p ? [this.c[0] + (c[0] - this.c[0]) * 0.2, this.c[1] + (c[1] - this.c[1]) * 0.2, this.c[2] + (T - this.c[2]) * 0.1, this.c[3] + (foot - this.c[3]) * 0.1] : [...c, T, foot];
    drawSpace(g, { w, h, cx: this.c[0], cy: this.c[1] - this.c[2] * 0.25, r: Math.min(this.c[2] * 1.75, w * 0.62), hz: Math.min(h * 0.8, this.c[3] - this.c[2] * 0.75), t: now / 1000, u, hot, lite: o.lite });
    if (!p) return put(); const sh = mix(p[11], p[12], 0.5), S = new Path2D(), D = new Path2D(); g.save(); g.globalCompositeOperation = "destination-out"; g.lineCap = g.lineJoin = "round";
    for (const [a, b] of [[11, 13], [13, 15], [12, 14], [14, 16], [15, 19], [16, 20]]) { S.moveTo(...p[a]); S.lineTo(...p[b]); } for (const [a, b] of [[23, 25], [24, 26], [25, 27], [26, 28], [27, 31], [28, 32]]) { D.moveTo(...p[a]); D.lineTo(...p[b]); }
    const Q = new Path2D(); Q.moveTo(...p[11]); for (const i of [12, 24, 23]) Q.lineTo(...p[i]); Q.closePath(); const K = new Path2D(), e = mix(p[7], p[8], 0.5); K.arc(e[0], e[1] - T * 0.04, T * 0.2, 0, 6.2832); K.moveTo(...e); K.lineTo(...sh);
    for (const [q, a] of [[1.5, 0.3], [1.2, 0.5], [0.95, 0.9]]) { g.fillStyle = g.strokeStyle = `rgba(0,0,0,${a})`; g.lineWidth = T * 0.2 * q; g.stroke(S); g.lineWidth = T * 0.28 * q; g.stroke(D); g.lineWidth = T * 0.24 * q; g.stroke(Q); g.fill(Q); g.lineWidth = T * 0.16 * q; g.stroke(K); g.fill(K); }
    g.restore(); put();
  }
  // נתון שמחובר בקו לגוף. side: 1 = צד ימין של התמונה
  tag(g, from, side, y, big, small, c, a, o) {
    const u = o.u, x = side > 0 ? o.right - u * 12 : o.left + u * 12, f1 = `800 ${u * 36}px Assistant`, f2 = `700 ${u * 20}px Assistant`; g.save(); g.globalAlpha = a; g.direction = "rtl"; g.textAlign = side > 0 ? "right" : "left"; g.textBaseline = "alphabetic"; g.font = f1; const w = Math.max(g.measureText(big).width, small ? ((g.font = f2), g.measureText(small).width) : 0), i = x - side * (w + u * 4);
    const P = new Path2D(); P.moveTo(...from); P.lineTo(i - side * u * 12, y); P.lineTo(x, y); g.strokeStyle = `rgba(${W},.85)`; g.lineWidth = u * 1.1; g.stroke(P); g.beginPath(); g.arc(...from, u * 5, 0, 6.2832); g.stroke();
    g.lineJoin = "round"; g.strokeStyle = "rgba(0,0,0,.85)"; for (const [t, f, dy, k] of [[big, f1, 34, c], [small, f2, 57, W]]) if (t) { g.font = f; g.lineWidth = u * 5; g.strokeText(t, x, y + u * dy); g.fillStyle = `rgb(${k})`; g.fillText(t, x, y + u * dy); } g.restore();
  }
  // o = { u: עובי, act: המכה שמבקשים עכשיו (15/16/27/28), scan: מחפשים את הגוף, bad: לא רואים מספיק, chin: 0 עד 2, lite, wrong: רגל הפוכה }
  draw(g, lm, X, Y, now, o) {
    if (!lm || !this.p) return;
    const p = this.p, see = (...ii) => ii.every((i) => (lm[i].visibility ?? 1) >= 0.35), u = o.u;
    const sh = mix(p[11], p[12], 0.5), hp = mix(p[23], p[24], 0.5), T = Math.hypot(sh[0] - hp[0], sh[1] - hp[1]); if (T < 10) return;
    const top = p[0][1] - T * 0.35, low = Math.max(p[27][1], p[28][1], hp[1] + T) + T * 0.08, C = o.bad ? R : B;
    const q = (now / (o.scan ? 1500 : 3400)) % 2, sy = top + (low - top) * (q < 1 ? q : 2 - q), near = (y) => Math.max(0, 1 - Math.abs(y - sy) / (T * 0.28)); // הסריקה יורדת ועולה
    const edge = new Path2D(), fill = new Path2D(), ribs = [new Path2D(), new Path2D(), new Path2D()], on = new Path2D(), onFill = new Path2D(), rib = (y) => ribs[near(y) > 0.55 ? 2 : near(y) > 0.12 ? 1 : 0];
    for (const [a, b, wa, wb, id] of LIMBS) {
      if (!see(a, b)) continue; const A = p[a], Z = p[b], dx = Z[0] - A[0], dy = Z[1] - A[1], l = Math.hypot(dx, dy); if (l < T * 0.06) continue; // איבר שמכוון למצלמה: אין מה לצייר
      const ax = dx / l, ay = dy / l, nx = -ay, ny = ax, live = o.act && id === "a" + o.act, E = live ? on : edge, F = live ? onFill : fill, s = 0.04, e = 0.97;
      const at = (t, k) => { const w = (wa + (wb - wa) * t) * T * (0.74 + 0.42 * Math.sin(Math.PI * Math.min(1, t * 1.15 + 0.12)) ** 1.5); return [A[0] + dx * t + nx * w * k, A[1] + dy * t + ny * w * k, w]; }; // קו מתאר של שריר: רחב בשליש העליון ונסגר במפרק
      const M = 7, side = (k) => Array.from({ length: M + 1 }, (_, i) => at(s + ((e - s) * i) / M, k)), L = side(-1), Q = side(1); for (const H of [E, F]) { L.forEach((v, i) => (i ? H.lineTo(v[0], v[1]) : H.moveTo(v[0], v[1]))); for (const v of Q.reverse()) H.lineTo(v[0], v[1]); H.closePath(); }
      const n = o.lite ? 6 : Math.max(7, Math.round((l / T) * 22)); for (let i = 1; i < n; i++) { const t = s + ((e - s) * i) / n, k = at(t, -1), m = at(t, 1), b = 0.62 * k[2], H = rib((k[1] + m[1]) / 2); H.moveTo(k[0], k[1]); H.quadraticCurveTo(A[0] + dx * t + ax * b, A[1] + dy * t + ay * b, m[0], m[1]); } // קווי גובה מעוגלים: נותנים נפח
      const c0 = at(0.12, -0.3), c1 = at(0.9, -0.3); ribs[1].moveTo(c0[0], c0[1]); ribs[1].lineTo(c1[0], c1[1]);
    }
    if (see(11, 12, 23, 24)) { // הגו: לוח חזה, מותן צרה, וקווי גובה
      const S = (t, k) => { const l = mix(p[11], p[23], t), r = mix(p[12], p[24], t), m = mix(l, r, 0.5), W2 = Math.max(Math.hypot(r[0] - l[0], r[1] - l[1]) / 2, T * 0.17), d = Math.hypot(r[0] - l[0], r[1] - l[1]) || 1; return [m[0] + ((r[0] - l[0]) / d) * W2 * 1.12 * k, m[1] + ((r[1] - l[1]) / d) * W2 * 1.12 * k]; }; // מהצד הגו לא נעלם: יש לו רוחב מינימלי
      const K = [0, 0.06, 0.16, 0.3, 0.45, 0.6, 0.75, 0.9, 1], V = [0.62, 0.9, 1.04, 1.04, 0.96, 0.86, 0.84, 0.94, 0.9], wv = (t) => { let i = 1; while (i < K.length - 1 && K[i] < t) i++; return V[i - 1] + ((V[i] - V[i - 1]) * (t - K[i - 1])) / (K[i] - K[i - 1]); };
      for (const H of [edge, fill]) { K.forEach((t, i) => (i ? H.lineTo(...S(t, -V[i])) : H.moveTo(...S(t, -V[i])))); for (let i = K.length - 1; i >= 0; i--) H.lineTo(...S(K[i], V[i])); H.closePath(); }
      const n = o.lite ? 9 : 19; for (let i = 1; i < n; i++) { const t = i / n, w = wv(t), a = S(t, -w), b = S(t, w), m = mix(a, b, 0.5), H = rib(m[1]); if (t < 0.36) for (const [p0, p1] of [[-w, -0.06], [0.06, w]]) { const a = S(t, p0), b = S(t, p1), d = Math.sin((t / 0.36) * Math.PI); H.moveTo(...a); H.quadraticCurveTo((a[0] + b[0]) / 2, (a[1] + b[1]) / 2 + T * 0.055 * d, ...b); } /* שתי צלחות חזה */ else { H.moveTo(...a); H.quadraticCurveTo(m[0], m[1] + T * 0.05, ...b); } }
      const a = S(0.05, 0), b = S(0.97, 0); ribs[1].moveTo(...a); ribs[1].lineTo(...b); for (const k of [-0.42, 0.42]) { ribs[0].moveTo(...S(0.38, k)); ribs[0].lineTo(...S(0.95, k * 0.8)); }
    }
    g.save(); g.lineJoin = "miter"; g.lineCap = "butt"; g.fillStyle = `rgba(2,10,16,${o.scan ? 0.15 : 0.3})`; g.fill(fill); g.fill(onFill); g.globalCompositeOperation = "lighter"; // כהה מתחת, כדי שהאור ייראה גם על חולצה בהירה
    const line = (P, c, a, w) => { g.strokeStyle = `rgba(${c},${a * 0.22})`; g.lineWidth = w * 4.5; g.stroke(P); g.strokeStyle = `rgba(${c},${a})`; g.lineWidth = w; g.stroke(P); };
    g.fillStyle = `rgba(${C},.1)`; g.fill(fill); [0.38, 0.7, 1].forEach((a, i) => { g.strokeStyle = `rgba(${i > 1 ? W : C},${a})`; g.lineWidth = u * (i > 1 ? 1.5 : 0.8); g.stroke(ribs[i]); });
    line(edge, C, 0.9, u * 1.2); g.fillStyle = `rgba(${B},.24)`; g.fill(onFill); line(on, W, 1, u * 1.7);
    // מפרקים: מעוין קטן בכל אחד
    const J = new Path2D(); for (const i of [11, 12, 13, 14, 15, 16, 23, 24, 25, 26, 27, 28]) { if (!see(i)) continue; const [x, y] = p[i], r = u * (i === o.act ? 7 : 3.6); J.moveTo(x, y - r); J.lineTo(x + r, y); J.lineTo(x, y + r); J.lineTo(x - r, y); J.closePath(); } g.fillStyle = `rgba(${W},.9)`; g.fill(J);
    // הראש: טבעת שבורה שמסתובבת, וחץ שמראה לאן הסנטר פונה
    if (see(0)) { const ear = mix(p[7], p[8], 0.5), c = mix(ear, p[0], 0.25), r = T * 0.3, t = now / 1000, cc = o.chin > 0 ? R : C, H = new Path2D(), H2 = new Path2D(); for (let i = 0; i < 3; i++) { const a = t * 0.7 + i * 2.094; H.moveTo(c[0] + Math.cos(a) * r, c[1] + Math.sin(a) * r); H.arc(...c, r, a, a + 1.25); } for (let i = 0; i < 2; i++) { const a = -t * 1.1 + i * 3.1416; H2.moveTo(c[0] + Math.cos(a) * r * 1.16, c[1] + Math.sin(a) * r * 1.16); H2.arc(...c, r * 1.16, a, a + 0.6); } line(H, cc, 0.85, u * 1.2); line(H2, W, 0.6, u * 0.8);
      const dx = p[0][0] - ear[0], dy = p[0][1] - ear[1], l = Math.hypot(dx, dy); if (o.chin != null && l > T * 0.03) { const vx = dx / l, vy = dy / l, a = [c[0] + vx * r * 1.42, c[1] + vy * r * 1.42], b = [c[0] + vx * r * 1.06, c[1] + vy * r * 1.06], h = r * 0.2, K = new Path2D(); K.moveTo(...a); K.lineTo(b[0] - vy * h, b[1] + vx * h); K.lineTo(b[0] + vy * h, b[1] - vx * h); K.closePath(); g.fillStyle = `rgba(${cc},.9)`; g.fill(K); } }
    // מישור הסריקה: אליפסה שעוברת על הגוף
    const cx = sh[0] + (hp[0] - sh[0]) * Math.max(0, Math.min(1.6, (sy - sh[1]) / T)), rx = T * (o.scan ? 0.72 : 0.56), sc = new Path2D(); sc.ellipse(cx, sy, rx, rx * 0.17, 0, 0, 6.2832); line(sc, o.bad ? R : W, o.scan ? 0.85 : 0.4, u * 0.9); if (o.scan) { g.fillStyle = `rgba(${C},.16)`; g.fill(sc); }
    // מכה: השביל של היד או הרגל, וגל אור אדום שרץ מהכתף אל הפגיעה
    const hot = Math.max(0, 1 - (now - this.hitAt) / 720), tip = this.limb && p[this.limb]; if (o.act || this.limb) { const k = this.limb && hot ? this.limb : o.act; if (k && see(k)) { if (this.tk !== k) this.trail = []; this.tk = k; this.trail.push([now, ...p[k]]); } } this.trail = this.trail.filter((x) => now - x[0] < 420);
    if (hot && tip && see(this.limb)) { const ch = CHAIN[this.limb].map((i) => p[i]), P2 = new Path2D(); P2.moveTo(...ch[0]); P2.lineTo(...ch[1]); P2.lineTo(...ch[2]); g.lineCap = "round"; g.strokeStyle = `rgba(${R},${0.5 * hot})`; g.lineWidth = T * 0.24; g.stroke(P2); g.strokeStyle = `rgba(${R},${0.55 * hot})`; g.lineWidth = T * 0.13; g.stroke(P2); line(P2, W, hot * 0.9, u * 2.2); /* כל האיבר נדלק באדום: רואים את זה מ-3 מטר */ if (this.trail.length > 2) { const V = new Path2D(); this.trail.forEach((x, i) => (i ? V.lineTo(x[1], x[2]) : V.moveTo(x[1], x[2]))); line(V, R, hot * 0.8, u * 2.4); } }
    g.restore();
    const at = this.spot ? [X(this.spot[0]), Y(this.spot[1])] : tip; if (hot && at) drawTarget(g, at[0], at[1], hot, u, now / 1000);
    if (o.go) { // הנתונים: המכה שנתפסה בצד אחד, זווית המרפק של היד השנייה בצד השני
      const arm = o.act === 15 || (!o.act && this.limb === 15) ? 14 : 13, side = p[arm][0] > sh[0] ? 1 : -1, k = this.call, age = k ? now - k.at : 1e9;
      if (o.elbow?.[arm] != null && see(arm)) { if (!this.el || now - this.el.at > 300 || this.el.arm !== arm) this.el = { at: now, arm, v: Math.round(o.elbow[arm]) }; this.tag(g, p[arm], side, Math.min(o.bottom - u * 70, p[arm][1] + T * 0.4), `${this.el.v}°`, "מרפק", W, 1, o); }
      if (age < 2600) { const q = p[k.limb] ? p[{ 15: 13, 16: 14, 27: 25, 28: 26 }[k.limb]] : sh; this.tag(g, q, -side, Math.min(o.bottom - u * 70, hp[1] + T * 0.15), k.name, k.out ? `יציאה ${(k.out / 1000).toFixed(2)} שנ׳` : "", R, Math.min(1, (2600 - age) / 300), o); }
    }
  }
}
