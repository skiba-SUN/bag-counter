// הגוף באימון (עדן 27.12.2026): "קצת פחות כחולה... אבל הילה זוהרת עם גוון כחול", והאור על הגוף "לסירוגין".
// שתי שכבות: back = החדר החשוך, החלל וההילה, ברזולוציה נמוכה (זול, והרכות היא האפקט). draw = המכה, השיא והסריקה, ומצויר רק כשיש מה.
// לתצוגה בלבד: מקבלת את נקודות הגוף שהזיהוי כבר חישב, ולא מחזירה לו כלום. לא נכנסת לסרטון שנשמר.
import { drawSpace } from "./space.js";
import { impact, verdict, VERDICT_MS } from "./strikefx.js";
const B = "74,170,225", R = "224,52,43", W = "236,232,224", TAU = 6.2832;
const LIMBS = [[11, 13, 0.085, 0.06], [13, 15, 0.06, 0.045], [12, 14, 0.085, 0.06], [14, 16, 0.06, 0.045], [23, 25, 0.125, 0.09], [25, 27, 0.085, 0.05], [24, 26, 0.125, 0.09], [26, 28, 0.085, 0.05]]; // עובי ביחס לגו
const CHAIN = { 15: [11, 13, 15], 16: [12, 14, 16], 27: [23, 25, 27], 28: [24, 26, 28] };
const mix = (a, b, t) => a + (b - a) * t, mid = (a, b, t = 0.5) => [mix(a[0], b[0], t), mix(a[1], b[1], t)], H = (n) => { const s = Math.sin(n * 127.1 + 11.7) * 43758.5453; return s - Math.floor(s); };
const HIT_MS = 620, WAVE_MS = 1250, SWEEP_MS = 1500;

export class BodyLayer {
  constructor() { this.reset(); }
  reset() { this.p = null; this.t = 0; this.h = null; this.v = null; this.c = null; this.sweepAt = 0; this.n = 0; this.tr = []; }
  // spot = איפה היד הייתה בשיא, בתמונה (0 עד 1)
  // ברגל אין spot: הזיהוי מגיע 0.35 שנ' אחרי השיא, כשהרגל כבר על הרצפה. אז לוקחים את המקום מהזיכרון: point = ברך או קרסול, t = השיא
  hit(limb, now, spot, t, point) { if (!spot && t) spot = this.tr.reduce((a, b) => (!a || Math.abs(b.t - t) < Math.abs(a.t - t) ? b : a), null)?.p[point]; this.h = { at: now, limb, spot, seed: now % 97 }; this.sweepAt = now + 6000; }
  verdict(v, now) { this.v = { ...v, at: now, h: this.h, seed: now % 89 }; } // שיא או הכי איטי: כשנייה אחרי המכה, כשהמדידה מוכנה
  pose(lm, now) { // נקודות מוחלקות, בתמונה: רעד קטן נעלם, תנועה אמיתית מיידית
    if (!lm) { this.p = null; return; }
    const same = this.p && now - this.t < 400, near = Math.hypot(lm[11].x - lm[23].x, lm[11].y - lm[23].y) * 0.05 + 0.002; this.t = now;
    this.p = lm.map((q, i) => { const a = this.p?.[i]; if (!a || !same) return [q.x, q.y]; const k = Math.min(1, 0.45 + Math.hypot(a[0] - q.x, a[1] - q.y) / near); return [mix(a[0], q.x, k), mix(a[1], q.y, k)]; }); this.tr.push({ t: now, p: this.p }); while (now - this.tr[0].t > 900) this.tr.shift();
  }
  scale(p) { return Math.hypot((p[11][0] + p[12][0] - p[23][0] - p[24][0]) / 2, (p[11][1] + p[12][1] - p[23][1] - p[24][1]) / 2); }
  // g: קנבס קטן שהדפדפן מותח. X, Y כבר בגודל שלו
  back(g, X, Y, now, o) {
    const w = g.canvas.width, h = g.canvas.height, u = o.u, p = this.p?.map((v) => [X(v[0]), Y(v[1])]), hot = this.h ? Math.max(0, 1 - (now - this.h.at) / HIT_MS) : 0;
    g.globalCompositeOperation = "source-over"; g.clearRect(0, 0, w, h); g.fillStyle = `rgba(0,7,14,${o.scan ? 0.45 : 0.7})`; g.fillRect(0, 0, w, h);
    const T = p ? this.scale(p) : h * 0.18, c = p ? [(p[23][0] + p[24][0] + p[11][0] + p[12][0]) / 4, p[11][1] + T * 0.35, T, Math.max(p[27][1], p[28][1])] : [w / 2, h * 0.45, T, h * 0.86]; this.c = this.c && p ? this.c.map((a, i) => mix(a, c[i], i < 2 ? 0.2 : 0.1)) : c;
    const sp = (this.sp ||= document.createElement("canvas")); if (sp.width !== w || sp.height !== h || this.n++ % 4 === 0) { if (sp.width !== w || sp.height !== h) { sp.width = w; sp.height = h; } const z = sp.getContext("2d"); z.clearRect(0, 0, w, h); drawSpace(z, { w, h, cx: this.c[0], cy: this.c[1], r: Math.min(this.c[2] * 1.7, w * 0.62), hz: Math.min(h * 0.8, this.c[3] - this.c[2] * 0.75), t: now / 1000, u: u * 1.5, hot, lite: true }); }
    g.globalAlpha = 0.5; g.drawImage(sp, 0, 0); g.globalAlpha = 1; if (!p) return;
    const S = new Path2D(), D = new Path2D(), Q = new Path2D(), K = new Path2D(), e = mid(p[7], p[8]);
    for (const [a, b] of [[11, 13], [13, 15], [12, 14], [14, 16], [15, 19], [16, 20]]) { S.moveTo(...p[a]); S.lineTo(...p[b]); } for (const [a, b] of [[23, 25], [24, 26], [25, 27], [26, 28], [27, 31], [28, 32]]) { D.moveTo(...p[a]); D.lineTo(...p[b]); }
    Q.moveTo(...p[11]); for (const i of [12, 24, 23]) Q.lineTo(...p[i]); Q.closePath(); K.arc(e[0], e[1] - T * 0.05, T * 0.15, 0, TAU);
    const body = (q, c) => { g.fillStyle = g.strokeStyle = c; g.lineWidth = T * 0.2 * q; g.stroke(S); g.lineWidth = T * 0.28 * q; g.stroke(D); g.lineWidth = T * 0.24 * q; g.stroke(Q); g.fill(Q); g.lineWidth = T * 0.16 * q; g.stroke(K); g.fill(K); };
    g.lineCap = g.lineJoin = "round"; g.globalCompositeOperation = "lighter"; const br = 0.85 + 0.15 * Math.sin(now / 420); for (const [q, a] of [[3.3, 0.05], [2.5, 0.09], [1.9, 0.16], [1.5, 0.3]]) body(q, `rgba(${B},${a * br})`); // ההילה
    g.globalCompositeOperation = "destination-out"; for (const [q, a] of [[1.22, 0.45], [1, 0.95]]) body(q, `rgba(0,0,0,${a})`); // הגוף עצמו נשאר נקי ובצבע שלו
    g.globalCompositeOperation = "source-over";
  }
  // האם יש מה לצייר בשכבה החדה. ברוב הזמן אין, וזה מה שחוסך
  busy(now, o) { if (!o.scan && o.go && !o.lite && now > this.sweepAt + SWEEP_MS) this.sweepAt = this.sweepAt ? now + 7000 : now + 4000; return !!this.p && (o.scan || (this.h && now - this.h.at < WAVE_MS) || (this.v && now - this.v.at < VERDICT_MS) || (o.go && now >= this.sweepAt && now < this.sweepAt + SWEEP_MS)); }
  draw(g, X, Y, now, o) { // o = { u, scan: מחפשים את הגוף, bad, lite, go }
    const p = this.p.map((v) => [X(v[0]), Y(v[1])]), T = this.scale(p), u = o.u; if (T < 10) return; const h = this.h, age = h ? now - h.at : 1e9, C = o.bad ? R : B;
    const spot = (q) => (q?.spot ? [X(q.spot[0]), Y(q.spot[1])] : q ? p[q.limb] : p[15]), head = mid(p[7], p[8]);
    if (age < WAVE_MS || o.scan || (now >= this.sweepAt && now < this.sweepAt + SWEEP_MS)) {
      const L = ribs(p, T, o.lite), f = age < WAVE_MS && !o.scan, [cx, cy] = f ? spot(h) : [], front = (age / 1000) * T * 4.4, sq = o.scan ? (now / 1400) % 1 : (now - this.sweepAt) / SWEEP_MS, y0 = p[0][1] - T * 0.4, y = mix(y0, Math.max(p[27][1], p[28][1]), sq * sq * (3 - 2 * sq)), fade = o.scan ? 1 : 0.8 * Math.min(1, (1 - sq) * 3);
      g.save(); g.lineCap = "round"; const P = [new Path2D(), new Path2D(), new Path2D(), new Path2D()], dust = new Path2D(); // 4 עוצמות, ולא קו לכל צלע: פחות קריאות ציור
      L.forEach((r, i) => { const q = f ? (front - Math.hypot(r[2] - cx, r[3] - cy)) / (T * 1.5) : (y - r[3]) / (T * 0.5); if (q <= 0 || q >= 1) return; if (f && q > 0.5) { const e = (q - 0.5) * 2; for (let j = 0; j < 5; j++) { const t = j / 4, z = 1 - t; dust.rect(z * z * r[0] + 2 * t * z * r[2] + t * t * r[4] + (H(i * 9 + j) - 0.3) * T * 0.35 * e, z * z * r[1] + 2 * t * z * r[3] + t * t * r[5] - T * 0.25 * e * H(i + j * 5), u * 1.7, u * 1.7); } return; } const d = P[q < 0.13 ? 0 : q < 0.4 ? 1 : q < 0.7 ? 2 : 3]; d.moveTo(r[0], r[1]); d.quadraticCurveTo(r[2], r[3], r[4], r[5]); });
      [[W, 1, 2], [C, 0.9, 1.3], [C, 0.55, 1.1], [C, 0.28, 1]].forEach(([c, a, w], i) => { g.strokeStyle = `rgba(${c},${a * (f ? 1 : fade)})`; g.lineWidth = u * w; g.stroke(P[i]); }); g.fillStyle = `rgba(${B},${Math.max(0, 1 - age / WAVE_MS)})`; if (f) g.fill(dust);
      if (!f) { g.strokeStyle = `rgba(${o.bad ? R : W},${0.8 * fade})`; g.lineWidth = u * 1.4; g.beginPath(); g.ellipse((p[23][0] + p[24][0]) / 2, y, T * 0.62, T * 0.1, 0, 0, TAU); g.stroke(); } g.restore();
    }
    if (age < HIT_MS) { g.save(); impact(g, age / HIT_MS, { tip: spot(h), limb: CHAIN[h.limb].map((i) => p[i]), head, T, u, seed: h.seed }); g.restore(); }
    const v = this.v, k = v ? (now - v.at) / VERDICT_MS : 1; if (k < 1) verdict(g, k, v, { tip: spot(v.h), limb: CHAIN[v.h?.limb || 15].map((i) => p[i]), head, mid: mid(mid(p[11], p[12]), mid(p[23], p[24])), T, u, seed: v.seed });
  }
}
function ribs(p, T, lite) { // קווי גובה מעוגלים: נותנים נפח. כל אחד = התחלה, אמצע, סוף
  const L = []; for (const [a, b, wa, wb] of LIMBS) { const A = p[a], Z = p[b], dx = Z[0] - A[0], dy = Z[1] - A[1], l = Math.hypot(dx, dy); if (l < T * 0.08) continue; const ax = dx / l, ay = dy / l, n = Math.round((l / T) * (lite ? 9 : 16)); for (let i = 1; i < n; i++) { const k = i / n, w = mix(wa, wb, k) * T * (0.78 + 0.4 * Math.sin(Math.PI * Math.min(1, k * 1.15 + 0.1))), x = A[0] + dx * k, y = A[1] + dy * k; L.push([x + ay * w, y - ax * w, x + ax * w * 0.55, y + ay * w * 0.55, x - ay * w, y + ax * w]); } }
  const n = lite ? 8 : 14; for (let i = 1; i < n; i++) { const k = i / n, l = mid(p[11], p[23], k), r = mid(p[12], p[24], k), m = mid(l, r), w = Math.max(Math.abs(r[0] - l[0]) / 2, T * 0.17) * 1.1 * (k < 0.3 ? 1.02 : k < 0.7 ? 0.88 : 0.92), s = r[0] > l[0] ? 1 : -1, sy = (r[1] - l[1]) / 2; L.push([m[0] - s * w, m[1] - sy, m[0], m[1] + T * 0.06, m[0] + s * w, m[1] + sy]); } return L;
}
