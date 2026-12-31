// הרצפה (עדן 26.12.2026): משולשים שמראים לאן הגוף פונה, מרחק בין הרגליים, וכמה היד השנייה ירדה מהסנטר.
// החישובים כאן לתצוגה בלבד. הם לא נוגעים בספירה ולא נכנסים לזיהוי.
const B = "74,170,225", R = "224,52,43", W = "236,232,224";
const mid = (a, b) => ({ x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, z: (a.z + b.z) / 2 }), seen = (p, v = 0.5) => (p?.visibility ?? 1) >= v;

// ---------- מה מודדים ----------
export function facing(w) { // לאן החזה והאגן פונים, ברדיאנים. 0 = למצלמה, חיובי = לצד ימין של התמונה (לפני היפוך של סלפי)
  let x = 0, z = 0; for (const [l, r] of [[11, 12], [23, 24]]) { const vx = w[r].x - w[l].x, vz = w[r].z - w[l].z, n = Math.hypot(vx, vz) || 1; x -= vz / n; z += vx / n; }
  return Math.atan2(x, -z);
}
export const stanceWidth = (w) => { // מרחק בין הקרסוליים, ביחס לרוחב הכתפיים
  const d = (a, b) => Math.hypot(w[a].x - w[b].x, w[a].z - w[b].z), s = Math.hypot(d(11, 12), w[11].y - w[12].y); return s > 0.05 ? d(27, 28) / s : null; };
const HAND = { 15: [15, 17, 19, 21], 16: [16, 18, 20, 22] };
export function handDrop(lm, arm, H) { // כמה היד גבוהה או נמוכה מהסנטר, בס"מ בערך (גו = חצי מטר). חיובי = מתחת לסנטר
  if (!seen(lm[arm]) || !seen(lm[0])) return null; const m = mid(lm[9], lm[10]), chin = m.y + (m.y - lm[0].y) * 0.9;
  const torso = Math.hypot((lm[11].x + lm[12].x - lm[23].x - lm[24].x) / 2, (lm[11].y + lm[12].y - lm[23].y - lm[24].y) / 2); if (torso < 0.05) return null;
  const top = Math.min(...HAND[arm].map((i) => lm[i].y)); return { cm: ((top - chin) / torso) * 50, chin, top, x: lm[arm].x, cx: m.x };
}
export const LOW_CM = 20; // מעל זה היד מסומנת באדום

// ---------- איך מציירים ----------
// נקודה על הרצפה (X ימינה, Z הרחק מהמצלמה, ביחידות של הרדיוס) → מסך
const P = (o, X, Z) => { const k = 1 / (1 + Z * 0.16); return [o.x + o.r * X * k, o.y - o.r * o.k * Z * k]; };
const ring = (g, o, r, a0 = 0, a1 = 6.2832, n = 72) => { g.beginPath(); for (let i = 0; i <= n; i++) { const a = a0 + ((a1 - a0) * i) / n, p = P(o, Math.sin(a) * r, -Math.cos(a) * r); i ? g.lineTo(...p) : g.moveTo(...p); } };
const glow = (g, c, a, w) => { g.strokeStyle = `rgba(${c},${a * 0.16})`; g.lineWidth = w * 5; g.stroke(); g.strokeStyle = `rgba(${c},${a * 0.3})`; g.lineWidth = w * 2.4; g.stroke(); g.strokeStyle = `rgba(${c},${a})`; g.lineWidth = w; g.stroke(); }; // הילה בלי shadowBlur: הוא כבד בטלפון
function tri(g, o, yaw, r0, r1, half) { // משולש על הרצפה, הקודקוד החוצה בכיוון yaw, והבסיס קעור
  const s = Math.sin(yaw), c = Math.cos(yaw), q = (r, t) => P(o, s * r + c * t, -(c * r) + s * t); g.beginPath(); g.moveTo(...q(r1, 0)); g.lineTo(...q(r0, half)); g.lineTo(...q(r0 + (r1 - r0) * 0.22, 0)); g.lineTo(...q(r0, -half)); g.closePath();
}
// o = { x, y, r, k: כמה הרצפה שטוחה, yaw, t: שניות, u: יחידת עובי, main: "b" | "r", hot: 0 עד 1, lite }
export function drawFloor(g, o) {
  const t = o.t, u = o.u, M = o.main === "r" || o.hot > 0.05 ? R : B; /* אדום רק ברגע של מכה */ g.save(); g.lineJoin = "miter"; g.lineCap = "butt";
  if (o.shade) { g.save(); g.translate(o.x, o.y); g.scale(1, o.k); const f = g.createRadialGradient(0, 0, 0, 0, 0, o.r * 1.6); f.addColorStop(0, "rgba(0,0,0,.72)"); f.addColorStop(0.72, "rgba(0,0,0,.6)"); f.addColorStop(1, "rgba(0,0,0,0)"); g.fillStyle = f; g.fillRect(-o.r * 1.6, -o.r * 1.6, o.r * 3.2, o.r * 3.2); g.restore(); } // רצפה בהירה בולעת אור: צל רך מתחת, והקווים נשארים חדים
  g.globalCompositeOperation = "lighter";
  ring(g, o, 1); glow(g, B, 0.55, u * 1.1);
  if (!o.lite) { ring(g, o, 1.09); g.strokeStyle = `rgba(${B},.22)`; g.lineWidth = u * 0.7; g.stroke();
    g.beginPath(); for (let i = 0; i < 72; i++) { const a = (i / 72) * 6.2832, l = i % 6 ? 1.045 : 1.085; g.moveTo(...P(o, Math.sin(a), -Math.cos(a))); g.lineTo(...P(o, Math.sin(a) * l, -Math.cos(a) * l)); } g.strokeStyle = `rgba(${W},.4)`; g.lineWidth = u * 0.8; g.stroke(); }
  for (let i = 0; i < (o.lite ? 1 : 3); i++) { const q = (t / 2.6 + i / 3) % 1, e = 1 - (1 - q) ** 2; ring(g, o, 0.12 + e * 1.2); glow(g, o.hot > 0.05 ? R : B, Math.sin(q * 3.1416) * (1 - q) * 0.75, u); } // הפעימות: מהאמצע החוצה
  // המשולש הראשי = הכיוון. מאחוריו שניים שהאור עובר בהם, ובצדדים שלושה קטנים
  for (const a of [Math.PI / 2, -Math.PI / 2, Math.PI]) { tri(g, o, o.yaw + a, 1.13, 1.24, 0.05); g.fillStyle = `rgba(${W},.5)`; g.fill(); }
  for (let i = 0; i < 2; i++) { const a = 0.25 + 0.75 * Math.max(0, Math.sin((t * 1.3 - i * 0.16) * 6.2832 * 0.5)) ** 3; tri(g, o, o.yaw, 0.5 + i * 0.27, 0.72 + i * 0.27, 0.17 + i * 0.04); glow(g, M, a * 0.75, u); }
  tri(g, o, o.yaw, 1.1, 1.44, 0.27); const a0 = P(o, Math.sin(o.yaw) * 1.1, -Math.cos(o.yaw) * 1.1), a1 = P(o, Math.sin(o.yaw) * 1.44, -Math.cos(o.yaw) * 1.44), f = g.createLinearGradient(...a0, ...a1); f.addColorStop(0, `rgba(${M},.12)`); f.addColorStop(1, `rgba(${M},.95)`); g.fillStyle = f; g.fill(); glow(g, o.hot > 0.05 ? W : M, 0.95, u * 1.2);
  g.restore();
}
const label = (g, t, x, y, px, c, a = "center", f = "Wide, Assistant") => { g.direction = "ltr"; g.font = `700 ${px}px ${f}`; g.textAlign = a; g.textBaseline = "middle"; g.lineJoin = "round"; g.lineWidth = px * 0.3; g.strokeStyle = "rgba(0,0,0,.85)"; g.strokeText(t, x, y); g.fillStyle = `rgb(${c})`; g.fillText(t, x, y); };

// השכבה של האימון. שומרת ערכים מוחלקים בין פריימים
export class FloorLayer {
  constructor() { this.reset(); }
  reset() { this.yaw = null; this.wide = null; this.pos = null; this.low = null; this.hitAt = -1e9; this.arm = 0; this.shown = null; this.log = []; }
  see(world, lm, now, H) { // פעם בכל תמונה חדשה
    if (!world || !lm) return;
    const y = facing(world); if (this.yaw == null) this.yaw = y; else { let d = y - this.yaw; d = Math.atan2(Math.sin(d), Math.cos(d)); this.yaw += d * 0.22; }
    const feet = seen(lm[27], 0.4) && seen(lm[28], 0.4); if (feet) { const s = stanceWidth(world); if (s != null) this.wide = this.wide == null ? s : this.wide + (s - this.wide) * 0.15; } this.feet = feet;
    for (const a of [15, 16]) { const w = (this["w" + a] ||= []); w.push([now, lm[a].x, lm[a].y]); while (now - w[0][0] > 900) w.shift(); const q = (this["h" + a] ||= []), d = handDrop(lm, a, H); if (d) q.push([now, d.cm]); while (q.length && now - q[0][0] > 900) q.shift(); }
  }
  punch(arm, t, now) { // היד השנייה, לאורך כל המכה: הנקודה הנמוכה ביותר שנשמרה לפחות שתי תמונות
    this.hitAt = now; this.arm = arm; this.spot = (this["w" + arm] || []).reduce((a, b) => (!a || Math.abs(b[0] - t) < Math.abs(a[0] - t) ? b : a), null); const q = (this["h" + (arm === 15 ? 16 : 15)] || []).filter((x) => x[0] >= t - 350).map((x) => x[1]).sort((a, b) => b - a); this.low = q.length > 1 ? Math.round(q[1]) : null; if (this.low != null) this.log.push(this.low);
  }
  // X, Y: מהתמונה לקנבס. lite: טלפון שמתקשה
  draw(g, lm, X, Y, now, { u, go, lite, mir, shade, quiet, bottom = 1e9, left = 0, right = g.canvas.width }) {
    if (!lm || this.yaw == null) return; const hot = Math.max(0, 1 - (now - this.hitAt) / 420);
    const an = [27, 28, 29, 30, 31, 32].filter((i) => seen(lm[i], 0.4)); if (this.feet && an.length > 3) {
      const xs = an.map((i) => X(lm[i].x)), ys = an.map((i) => Y(lm[i].y)), torso = Math.abs(Y((lm[23].y + lm[24].y) / 2) - Y((lm[11].y + lm[12].y) / 2));
      const c = { x: (Math.min(...xs) + Math.max(...xs)) / 2, y: (Math.min(...ys) + Math.max(...ys)) / 2, r: Math.max(torso * 0.85, (Math.max(...xs) - Math.min(...xs)) * 0.62) }, p = this.pos; this.pos = p ? { x: p.x + (c.x - p.x) * 0.3, y: p.y + (c.y - p.y) * 0.3, r: p.r + (c.r - p.r) * 0.12 } : c;
      drawFloor(g, { ...this.pos, k: 0.27, yaw: mir ? -this.yaw : this.yaw, t: now / 1000, u, main: "b", hot, lite, shade });
      if (go && !quiet && this.wide != null) { const a = [X(lm[27].x), Y(lm[29].y)], b = [X(lm[28].x), Y(lm[30].y)]; g.beginPath(); g.moveTo(...a); g.lineTo(...b); glow(g, W, 0.8, u); if (!this.shown || now - this.shown.t > 350) this.shown = { t: now, v: this.wide.toFixed(1) }; const w = u * 44, h = u * 17, c = u * 8, side = Math.sin(mir ? -this.yaw : this.yaw) > 0 ? -1 : 1, x = Math.max(left + w + u * 6, Math.min(right - w - u * 6, this.pos.x + side * this.pos.r * 0.72)), y = Math.min(this.pos.y + this.pos.r * 0.27, bottom - h - u * 5); /* בצד שהמשולש לא מצביע אליו, ותמיד מעל הפס התחתון */ g.save(); g.globalCompositeOperation = "source-over"; g.beginPath(); g.moveTo(x - w + c, y - h); g.lineTo(x + w, y - h); g.lineTo(x + w, y + h - c); g.lineTo(x + w - c, y + h); g.lineTo(x - w, y + h); g.lineTo(x - w, y - h + c); g.closePath(); g.fillStyle = "rgba(0,0,0,.82)"; g.fill(); g.lineWidth = u * 1.2; g.strokeStyle = `rgb(${B})`; g.stroke(); g.restore(); label(g, "×" + this.shown.v, x, y + u, u * 25, W); }
    } else this.pos = null;
    if (hot && this.spot) { const x = X(this.spot[1]), y = Y(this.spot[2]), /* איפה שהיד הייתה בשיא, לא איפה שהיא עכשיו */ r = u * (16 + 30 * (1 - hot)); g.save(); g.globalCompositeOperation = "lighter"; const f = g.createRadialGradient(x, y, 0, x, y, r * 1.3); f.addColorStop(0, `rgba(${R},${0.75 * hot})`); f.addColorStop(1, `rgba(${R},0)`); g.fillStyle = f; g.fillRect(x - r * 2, y - r * 2, r * 4, r * 4); g.beginPath(); g.arc(x, y, r, 0, 7); glow(g, R, hot, u * 1.4); g.restore(); }
  }
  hand(g, lm, X, Y, now, u) { // קו הסנטר, וכמה היד השנייה מתחתיו. מ-27.12 רק כשהיא נמוכה מדי: פחות דברים על הגוף
    const age = now - this.hitAt; if (lm && this.low > LOW_CM && age < 1100) {
      const o = this.arm === 15 ? 16 : 15, d = handDrop(lm, o, 1); if (d) { const bad = this.low > LOW_CM, c = bad ? R : B, x = X(d.x), y0 = Y(d.chin), y1 = Y(d.top), side = x < X(d.cx) ? -1 : 1, bx = x + side * u * 26; g.save(); g.globalAlpha = Math.min(1, (1100 - age) / 250);
        g.beginPath(); g.moveTo(X(d.cx), y0); g.lineTo(bx, y0); g.setLineDash([u * 5, u * 4]); glow(g, c, 0.8, u * 0.9); g.setLineDash([]); if (bad) { g.beginPath(); g.moveTo(bx, y0); g.lineTo(bx, Math.max(y1, y0 + u * 6)); glow(g, c, 1, u * 1.8); g.font = `700 ${u * 30}px Wide, Assistant`; const half = Math.max(g.measureText(`${this.low}`).width, u * 30) / 2 + u * 4, W0 = g.canvas.width, m = W0 * 0.05, tx = Math.max(m + half, Math.min(W0 - m - half, bx + side * (u * 8 + half))); /* 5.6: תמיד בתוך התמונה, גם כשהיד בקצה */ label(g, `${this.low}`, tx, (y0 + y1) / 2 - u * 6, u * 30, c); label(g, 'ס"מ', tx, (y0 + y1) / 2 + u * 18, u * 18, c, "center", "Assistant"); } g.restore(); }
    }
  }
}
