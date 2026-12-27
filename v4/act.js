// מסך האקשן (עדן 27.12.2026): המילה בתלת-ממד, המונה והראש. שני מסכים: 1 = אני בגדול, 2 = המילה בגדול.
// "שיהיה לו איזה מין פייד... זוהר כזה וטכנולוגי... כמו הסריקה שיש על הבן אדם... גליצ'ים". המילה מתפרקת רק כשהמכה נספרה, והחלקיקים זורמים אל המונה.
// המהירות: כל מילה נבנית פעם אחת לתמונה, ואחר כך רק מודבקת. המונה מצויר רק כשהוא משתנה. הראש הוא 13 תמונות מוכנות (Blender, מ-Human Base Meshes) ואין לו ציור בכלל.
const B = "74,170,225", R = "224,52,43", W = "236,232,224", TAU = 6.2832;
const cl = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x)), ez = (x) => 1 - (1 - cl(x)) ** 3, ss = (x) => { x = cl(x); return x * x * (3 - 2 * x); }, mix = (a, b, t) => a + (b - a) * t;
const H = (n) => { const s = Math.sin(n * 127.1 + 11.7) * 43758.5453; return s - Math.floor(s); };
const IN = 340, OUT = 720; // כניסה ופיצוץ, במ"ש
const cv = (w, h) => Object.assign(document.createElement("canvas"), { width: Math.max(1, Math.ceil(w)), height: Math.max(1, Math.ceil(h)) });
const ruler = cv(1, 1).getContext("2d"), measure = (t) => { ruler.font = "800 100px Assistant"; return ruler.measureText(t).width / 100; };
const fitW = (t, size, max) => Math.floor(Math.min(size, max / measure(t)));

let cache = new Map(); // המילים המוכנות
function word(t, size, q, dim = 0) { // size ביחידות, q = כמה פיקסלים ביחידה
  const key = [t, size, q, dim].join(); if (cache.has(key)) return cache.get(key); if (cache.size > 40) cache.clear();
  const f = `800 ${size}px Assistant`, tw = measure(t) * size, pad = size * 0.3, w = tw + pad * 2, h = size * 1.45, x = w / 2, y = size * 1.02, mk = (fn) => { const c = cv(w * q, h * q), g = c.getContext("2d"); g.scale(q, q); g.font = f; g.textAlign = "center"; g.direction = "rtl"; g.lineJoin = "round"; fn(g); return c; };
  const tex = mk((g) => { // העומק: עותקים שמתרחקים, ופני האות מעליהם
    const N = 16; for (let i = 0; i < N; i++) { const k = i / (N - 1), s = 0.93 + 0.07 * k; g.save(); g.translate(x, y - size * 0.35); g.scale(s, s); g.translate(0, (1 - s) * size * 3); g.fillStyle = k > 0.94 ? `rgb(${B})` : i % 4 === 0 ? `rgba(${B},${0.25 + 0.5 * k})` : `rgb(${(4 + 16 * k) | 0},${(16 + 52 * k) | 0},${(26 + 76 * k) | 0})`; g.fillText(t, 0, size * 0.35); g.restore(); }
    g.strokeStyle = `rgb(${B})`; g.lineWidth = size * 0.03; g.strokeText(t, x, y); const G = g.createLinearGradient(0, y - size * 0.75, 0, y); G.addColorStop(0, "#fff"); G.addColorStop(1, `rgb(${W})`); g.fillStyle = dim ? `rgba(${B},.72)` : G; g.fillText(t, x, y); });
  const o = { tex, t, size, w, h, tw, q }; cache.set(key, o); if (dim) return o;
  o.scan = mk((g) => { g.fillStyle = "#000"; g.fillText(t, x, y); g.globalCompositeOperation = "source-atop"; g.fillStyle = `rgb(${B})`; for (let i = 0; i < 34; i++) g.fillRect(0, (i / 34) * h, w, h / 34 / 2.6); }); // אותן אותיות, מקווי סריקה כמו על הגוף
  o.ghost = mk((g) => { g.fillStyle = `rgb(${B})`; g.fillText(t, x, y); });
  o.glow = mk((g) => { g.shadowColor = `rgb(${B})`; g.shadowBlur = size * 0.22 * q; g.fillStyle = `rgba(${B},.8)`; g.fillText(t, x, y); });
  const m = cv(w, h), g = m.getContext("2d", { willReadFrequently: true }); g.font = f; g.textAlign = "center"; g.fillText(t, x, y); const D = g.getImageData(0, 0, m.width, m.height).data, st = Math.max(2, Math.round(size / 40)), P = []; for (let j = 0; j < m.height; j += st) for (let i = 0; i < m.width; i += st) if (D[(j * m.width + i) * 4 + 3] > 120) P.push(i - w / 2, j - h / 2); o.P = P; o.st = st;
  return o;
}
const band = (g, o, c, x, y, a, b, dx = 0) => { a = cl(a); b = cl(b); if (b - a < 0.004) return; const sy = Math.floor(a * c.height), sh = Math.max(1, Math.floor((b - a) * c.height)); g.drawImage(c, 0, sy, c.width, sh, x - o.w / 2 + dx, y - o.h / 2 + (sy / c.height) * o.h, o.w, (sh / c.height) * o.h); };
// המילה על המסך. k = כמה היא כבר נכנסה, now במ"ש
function live(g, o, x, y, k, now, lite) {
  const e = ss(k), sy = k < 1 ? 0.1 + 0.95 * k : ((now / 1700) % 1.5) - 0.1, n = Math.floor(now / 55), cyc = (now % 1500) / 1500, gl = k < 1 ? k > 0.35 : cyc > 0.88; // גליץ' קצר כל שנייה וחצי, ובסוף הכניסה
  if (!lite) { g.globalAlpha = e * (0.55 + 0.35 * Math.sin(now / 260)); g.drawImage(o.glow, x - o.w / 2, y - o.h / 2, o.w, o.h); }
  g.globalAlpha = 0.35 + 0.65 * e; if (k < 1) { band(g, o, o.tex, x, y, 0, sy); g.globalAlpha = 0.5 * e; band(g, o, o.scan, x, y, sy, 1); } // הסורק חושף את האות מלמעלה למטה
  else if (gl) { let a = 0; for (let i = 0; i < 5; i++) { const b = i === 4 ? 1 : a + 0.1 + 0.2 * H(n + i * 7), d = H(n * 3 + i) > 0.45 ? (H(n + i * 13) - 0.5) * o.size * 0.26 : 0; if (d) { g.globalAlpha = 0.75; band(g, o, o.ghost, x, y, a, b, -d * 1.5); g.globalAlpha = 1; } band(g, o, o.tex, x, y, a, b, d); a = b; } }
  else band(g, o, o.tex, x, y, 0, 1);
  g.globalAlpha = 0.95; band(g, o, o.scan, x, y, sy - 0.17, sy); g.globalAlpha = 0.45; band(g, o, o.scan, x, y, sy - 0.29, sy - 0.17); // פס הסריקה שעובר באות
  if (sy > 0 && sy < 1) { const Y = y - o.h / 2 + sy * o.h, G = g.createLinearGradient(x - o.w / 2, 0, x + o.w / 2, 0); G.addColorStop(0, `rgba(${W},0)`); G.addColorStop(0.5, `rgba(${W},1)`); G.addColorStop(1, `rgba(${W},0)`); g.globalAlpha = 0.9; g.fillStyle = G; g.fillRect(x - o.w / 2, Y - 0.8, o.w, 1.8); }
  g.globalAlpha = 1;
}
function shatter(g, o, x, y, k, to, seed, lite) { // גחלים דקות עם זנב: מתפזרות, ואז נשאבות אל המונה
  const n = o.P.length / 2, max = lite ? 260 : 620, stp = Math.max(1, Math.ceil(n / max)), L = [new Path2D(), new Path2D(), new Path2D()], at = (i, k) => { const px = o.P[i * 2], py = o.P[i * 2 + 1], a = H(i + seed) * TAU, sp = H(i * 3 + seed) ** 1.6, dl = cl(px / o.tw + 0.5) * 0.16 + H(i * 7 + seed) * 0.12, q = cl((k - dl) / (1 - dl)), e = ez(q * 2.2), s = ss((q - 0.3) / 0.7); return [mix(x + px * (1 + 0.22 * e) + Math.cos(a) * sp * 95 * e, to[0], s), mix(y + py + Math.sin(a) * sp * 70 * e, to[1], s * s), q]; };
  for (let i = 0; i < n; i += stp) { const A = at(i, k); if (A[2] >= 0.97) continue; const Z = at(i, Math.max(0, k - 0.035)), c = A[2] < 0.05 || H(i * 11) < 0.12 ? 1 : H(i * 11) < 0.32 ? 2 : 0; L[c].moveTo(Z[0], Z[1]); L[c].lineTo(A[0] + 0.6, A[1] + 0.6); }
  g.lineCap = "round"; const lw = o.st * Math.sqrt(stp) * 0.75 * (1 - 0.45 * k); if (!lite) { g.strokeStyle = `rgba(${R},.28)`; g.lineWidth = lw * 3.2; g.stroke(L[0]); } [R, W, B].forEach((c, i) => { g.strokeStyle = `rgb(${c})`; g.lineWidth = lw; g.stroke(L[i]); });
}

let run, ac, g, cn, hd, st = null, lastT = 0, odd = 0;
export function mountAct(root, hud) { // hud: האלמנט של hud.js
  run = root; ac = cv(1, 1); ac.id = "ac"; g = ac.getContext("2d"); cn = cv(1, 1); cn.id = "acn"; hd = document.createElement("i"); hd.id = "ahd"; hud.append(ac, cn); hud.querySelector(".chin").prepend(hd); resetAct();
}
export function resetAct() { if (st?.dirty && ac) ac.width = ac.width; st = { cells: [], key: "", bursts: [], n: null, chin: 0, dirty: false }; lastT = 0; }
export const actOn = (v) => { const x = v ? "1" : ""; if ((run.dataset.act || "") !== x) { x ? (run.dataset.act = "1") : delete run.dataset.act; return true; } return false; };
const on = () => run?.dataset.act === "1";
function layout() { // הכל ביחידות u (390 לרוחב)
  const u = parseFloat(getComputedStyle(run).getPropertyValue("--u")) || 1, w = run.clientWidth / u, two = run.dataset.screen === "2", top = ac.offsetTop / u, band = two ? (run.clientHeight * 0.4) / u - top : 0, cw = (parseFloat(getComputedStyle(run).getPropertyValue("--cw")) || 0) / u;
  return two ? { u, w, two, cx: w / 2, y: band * 0.38, max: w - 40, size: Math.min(228, band * 0.6), sm: Math.min(58, band * 0.17), y2: band * 0.72, to: [(w - cw) / 2, band + 62] } : { u, w, two, right: w - 14, y: 76, max: w - 176, size: 128, sm: 44, y2: 150, to: [74, 70] };
}
export function sizeAct() { if (!run || !on()) return; st.L = null; cache = new Map(); st.n = null; }
// נקרא מ-paintHud בכל עדכון. s = אותו מצב שהמסך הישן מקבל
export function setAct(s, now) {
  if (!on()) return; const key = s.words.map((w) => w.t).join("|") + "#" + (s.callId ?? "");
  if (key !== st.key) { st.key = key; st.cells = s.words.map((w) => ({ t: w.t, on: !!w.on, at: now, gone: !!w.on })); }
  else s.words.forEach((w, i) => { const c = st.cells[i]; if (w.on && !c.on) { c.on = true; if (!c.gone) blow(c, now); } else if (!w.on && c.on) { c.on = c.gone = false; c.at = now; } });
  st.hide = !!s.msg || s.cd !== "" && s.cd != null; st.chin = s.live && s.chin.seen && s.chin.lv > 0 ? s.chin.lv : 0; st.is = s.live;
  const nk = [s.n, s.of, s.frac == null ? "" : Math.round(s.frac * 60)].join(); if (nk !== st.n) { const up = st.n != null && s.live && s.n !== st.num; st.n = nk; st.num = s.n; counter(s); if (up && !s.timed) { cn.classList.remove("pop"); void cn.offsetWidth; cn.classList.add("pop"); } }
  const i = s.chin.seen ? cl(Math.round(cl(s.chin.up, 0, 36) / 3), 0, 12) : 0; if (st.hi !== i) { st.hi = i; hd.style.backgroundPosition = `${(i / 12) * 100}% 0`; }
}
function blow(c, now) { c.gone = true; c.at = now; if (st.bursts.length > 1) st.bursts.shift(); const p = st.pos?.t === c.t ? st.pos : null; if (p) st.bursts.push({ o: p.o, x: p.x, y: p.y, at: now, seed: now % 71 }); }
export function hitAct(now) { // מכה נספרה. במילה אחת שחוזרת (ג'ב, ג'ב, ג'ב) היא מתפרקת ונבנית מחדש
  if (!on() || st.cells.length !== 1) return; const c = st.cells[0]; if (c.gone || now - (st.bursts.at(-1)?.at ?? -1e9) < 200) return; blow(c, now); c.back = now + 420;
}
function counter(s) {
  const L = (st.L ||= layout()), dpr = Math.min(2, devicePixelRatio || 1), w = 136, h = 140, q = L.u * dpr, W2 = Math.ceil(w * q), H2 = Math.ceil(h * q); if (cn.width !== W2 || cn.height !== H2) { cn.width = W2; cn.height = H2; } const c = cn.getContext("2d"); c.setTransform(1, 0, 0, 1, 0, 0); c.clearRect(0, 0, W2, H2); c.setTransform(q, 0, 0, q, 0, 0);
  const x = w / 2, y = 96, r = 56, goal = +(/^\/(\d+)$/.exec(s.of)?.[1] ?? 0), N = goal && goal <= 30 ? goal : 24, lit = s.frac == null ? 0 : Math.round(s.frac * N);
  for (const d of [7, 0]) for (let i = 0; i < N; i++) { const a = -1.57 + (i / N) * TAU + 0.03, b = -1.57 + ((i + 1) / N) * TAU - 0.05, o = i < lit; c.beginPath(); c.ellipse(x, y + d, r, r * 0.34, 0, a, b); c.strokeStyle = d ? (o ? `rgba(${B},.32)` : `rgba(${B},.1)`) : o ? `rgb(${B})` : `rgba(${B},.25)`; c.lineWidth = d ? 6 : o ? 5 : 2.5; c.stroke(); }
  const G = c.createLinearGradient(0, 24, 0, y); G.addColorStop(0, `rgba(${B},0)`); G.addColorStop(1, `rgba(${B},.24)`); c.fillStyle = G; c.beginPath(); c.moveTo(x - r * 0.6, 24); c.lineTo(x + r * 0.6, 24); c.lineTo(x + r * 0.88, y); c.lineTo(x - r * 0.88, y); c.fill();
  const t = String(s.n ?? ""); if (t) { const o = word(t, fitW(t, 104, 128), q, 0); c.drawImage(o.tex, x - o.w / 2, 90 - o.size * 1.02, o.w, o.h); } c.font = "800 19px Assistant"; c.textAlign = "center"; c.direction = "rtl"; c.fillStyle = `rgb(${W})`; c.fillText(goal ? `מתוך ${goal}` : s.of || "", x, 134);
}
// הציור עצמו. נקרא מהלולאה של המסך. fresh = הגיעה תמונה מהמצלמה
export function drawAct(now, fresh, lite) {
  if (!on()) { if (st?.dirty) { ac.width = ac.width; st.dirty = false; } return; } const blast = st.bursts.some((b) => now - b.at < OUT), move = blast || st.cells.some((c) => !c.gone && now - c.at < IN);
  if (move ? lite && !fresh : !fresh || ++odd % (lite ? 4 : 2)) return; // בפיצוץ חלק, ובהמתנה בחצי קצב: הזיהוי קודם
  const L = (st.L ||= layout()), q = L.u * (lite ? 1 : Math.min(1.75, devicePixelRatio || 1)), w = Math.ceil(ac.clientWidth * (q / L.u)), h = Math.ceil(ac.clientHeight * (q / L.u)); if (ac.width !== w || ac.height !== h) { ac.width = w; ac.height = h; } else { g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, w, h); } g.setTransform(q, 0, 0, q, 0, 0); st.dirty = true; if (st.hide) { st.bursts = []; return; }
  st.bursts = st.bursts.filter((b) => now - b.at < OUT); const C = st.cells; for (const c of C) if (c.gone && !c.on && c.back && now > c.back) { c.gone = false; c.back = 0; c.at = now; }
  const next = C.findIndex((c) => !c.gone), crowd = next >= 0 && st.bursts.length; st.pos = null;
  for (const b of st.bursts) { const k = (now - b.at) / OUT; g.save(); if (crowd) g.globalAlpha = 1 - ss((now - Math.max(C[next].at, b.at)) / 260); shatter(g, b.o, b.x, b.y, k, L.to, b.seed, lite); g.restore(); } // כשהמכה הבאה כבר כאן, השאריות של הקודמת נעלמות מהר
  if (next >= 0) { const c = C[next], sz = fitW(c.t, L.size, L.max), o = word(c.t, sz, q), x = L.two ? L.cx : L.right - o.tw / 2, first = Math.max(c.at, next ? C[next - 1].at + 90 : 0), k = cl((now - first) / IN); st.pos = { t: c.t, o, x, y: L.y }; if (now >= first) live(g, o, x, L.y, k, now, lite);
    const rest = C.slice(next + 1).filter((c) => !c.gone); if (rest.length) { const gap = 18, sum = rest.reduce((n, c) => n + measure(c.t) + gap / L.sm, -gap / L.sm), s2 = Math.floor(Math.min(L.sm, L.max / sum)), O = rest.map((c) => word(c.t, s2, q, 1)), tot = O.reduce((n, o) => n + o.tw + gap, -gap); let X = L.two ? L.cx + tot / 2 : L.right; g.globalAlpha = ss((now - C[next].at) / IN); for (const o of O) { g.drawImage(o.tex, X - o.tw / 2 - o.w / 2, L.y2 - o.h / 2, o.w, o.h); X -= o.tw + gap; } g.globalAlpha = 1; } }
  else if (st.chin && !blast) { g.fillStyle = `rgb(${R})`; g.textAlign = "center"; g.direction = "rtl"; const s = fitW("סנטר", L.two ? L.size * 0.6 : 72, L.max), x = L.two ? L.cx : L.right - (measure("למטה") * s) / 2; g.font = `800 ${s}px Assistant`; g.fillText("סנטר", x, L.y - s * 0.12); g.fillText("למטה", x, L.y + s * 0.82); } // אין מכה על המסך: זה הדבר היחיד לתקן
}
