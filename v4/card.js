// כרטיס התוצאות לשיתוף (עדן 25.12.2026): המתאמן גזור מהרקע, המספר הגדול מאחוריו, והלוגו שלנו. הכל נוצר בטלפון, שום תמונה לא נשלחת.
const C = { k: "#000", w: "#ECE8E0", b: "#4AAAE1", r: "#E0342B" }, W = 1080, H = 1920, F = "Assistant, system-ui, sans-serif";
const img = (u) => new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = no; i.src = u; });
const cv = (w, h) => Object.assign(document.createElement("canvas"), { width: Math.round(w), height: Math.round(h) });
let assets; export const loadAssets = () => (assets ||= Promise.all([img("img/logo.png"), img("img/word.png"), img("img/mark.png"), document.fonts?.load("800 100px Assistant", "אבג 123").catch(() => {})]));

// ---------- ציון ----------
// מתוך 100: כמה מהסט הושלם (40), סנטר תקין (30), יד שנייה בגארד (30). מה שלא נמדד לא נספר ולא מוריד
export function score(d) {
  const P = [[40, d.of ? Math.min(1, d.done / d.of) : null], [30, d.chinOf >= 3 ? d.chinOk / d.chinOf : null], [30, d.guardOf >= 3 ? d.guardOk / d.guardOf : null]].filter(([, v]) => v != null);
  const w = P.reduce((n, [x]) => n + x, 0); return w ? Math.round((100 * P.reduce((n, [x, v]) => n + x * v, 0)) / w) : null;
}
export const scoreText = (d) => { const L = [d.of && "כמה מהסט הושלם", d.chinOf >= 3 && "סנטר", d.guardOf >= 3 && "יד שנייה בגארד"].filter(Boolean); return L.length ? "הציון: " + L.join(", ") + "." : ""; };
// המכה המהירה: חציון של שלוש המהירות ביותר, ורק מ-5 מכות שנמדדו. מכה בודדת היא לפעמים רעש של המדידה (כ-0.03 שנ')
export function fastest(outs) { const s = outs.filter((x) => x > 0).sort((a, b) => a - b); return s.length >= 5 ? s[1] : null; }

// ---------- גזירה מהרקע ----------
export async function makeCutter(MP, model) { // אותו מודל שכבר ירד לזיהוי התנועה, במצב תמונה ועם מסכה
  const { PoseLandmarker, FilesetResolver } = await import(MP + "/vision_bundle.mjs"), fs = await FilesetResolver.forVisionTasks(MP + "/wasm");
  const o = (delegate) => ({ baseOptions: { modelAssetPath: model, delegate }, runningMode: "IMAGE", numPoses: 1, outputSegmentationMasks: true });
  let L; try { L = await PoseLandmarker.createFromOptions(fs, o("GPU")); } catch { L = await PoseLandmarker.createFromOptions(fs, o("CPU")); }
  return { cut(src) { const r = L.detect(src), m = r.segmentationMasks?.[0]; if (!m) return null; const a = m.getAsFloat32Array(), out = cutout(src, a, m.width, m.height); m.close?.(); return out; }, close() { L.close(); } };
}
function cutout(src, a, w, h) {
  let x0 = w, y0 = h, x1 = 0, y1 = 0, n = 0; const t = cv(w, h), tg = t.getContext("2d"), d = new ImageData(w, h);
  for (let y = 0, i = 0; y < h; y++) for (let x = 0; x < w; x++, i++) { const v = Math.max(0, Math.min(1, (a[i] - 0.35) / 0.35)); d.data[i * 4 + 3] = v * 255; if (v > 0.6) { n++; if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; } }
  if (n < w * h * 0.015) return null; // כמעט כלום לא זוהה כאדם
  tg.putImageData(d, 0, 0); const k = src.width / w, p = 6, X = Math.max(0, x0 - p) * k, Y = Math.max(0, y0 - p) * k, ww = Math.min(w, x1 + p) * k - X, hh = Math.min(h, y1 + p) * k - Y;
  const o = cv(ww, hh), g = o.getContext("2d"); g.drawImage(t, -X, -Y, src.width, src.height); g.globalCompositeOperation = "source-in"; g.drawImage(src, -X, -Y); return o;
}
export function toBW(c) { // בלי ctx.filter: לא קיים בספארי ישן
  const o = cv(c.width, c.height), g = o.getContext("2d"); g.drawImage(c, 0, 0); const d = g.getImageData(0, 0, o.width, o.height), p = d.data, hist = new Uint32Array(256); let n = 0;
  for (let i = 0; i < p.length; i += 4) if (p[i + 3] > 120) { hist[(p[i] * 0.3 + p[i + 1] * 0.59 + p[i + 2] * 0.11) | 0]++; n++; }
  let lo = 0, hi = 255, s = 0; for (; lo < 255 && (s += hist[lo]) < n * 0.02; lo++); s = 0; for (; hi > lo + 20 && (s += hist[hi]) < n * 0.02; hi--);
  for (let i = 0; i < p.length; i += 4) { const v = Math.max(0, Math.min(1, (p[i] * 0.3 + p[i + 1] * 0.59 + p[i + 2] * 0.11 - lo) / (hi - lo))), e = 255 * (v * v * (3 - 2 * v) * 0.6 + v * 0.4); p[i] = e; p[i + 1] = e * 0.985; p[i + 2] = e * 0.96; }
  g.putImageData(d, 0, 0); return o;
}
const tint = (c, col) => { const o = cv(c.width, c.height), g = o.getContext("2d"); g.drawImage(c, 0, 0); g.globalCompositeOperation = "source-in"; g.fillStyle = col; g.fillRect(0, 0, o.width, o.height); return o; };

// ---------- ציור ----------
// d = { title, name, date, big, bigLabel, score, stats: [[ערך, תיאור]], days?: [{ d, n }], person?: canvas גזור, photo?: canvas מלא, color }
export async function drawCard(d) {
  const [logo, word, mark] = await loadAssets(), c = cv(W, H), g = c.getContext("2d"); g.direction = "rtl"; g.textBaseline = "alphabetic";
  const T = (t, x, y, px, o = {}) => { g.font = `${o.w || 800} ${px}px ${F}`; g.textAlign = o.a || "right"; g.fillStyle = o.c || C.w; if (o.max) while (g.measureText(t).width > o.max && px > 20) g.font = `${o.w || 800} ${--px}px ${F}`; g.fillText(t, x, y); return g.measureText(t).width; };
  g.fillStyle = C.k; g.fillRect(0, 0, W, H);
  // סטורי באינסטגרם מכסה כ-250 נקודות למעלה ולמטה, לכן כל מה שחשוב יושב בין 260 ל-1660
  const two = !d.days && d.stats.length > 4, floor = d.days ? 1200 : two ? 1230 : 1390, big = String(d.big), numW = big.length > 2 ? 600 : 540; // two = שתי שורות נתונים (עדן 26.12.2026)
  if (d.person && d.bg === "blur" && d.photo) { // המקום שבו התאמנת, מטושטש: הקטנה והגדלה בשלבים, כי ctx.filter לא קיים בספארי ישן
    let s = d.color ? d.photo : toBW(d.photo); for (const w of [270, 90, 45, 90, 270]) { const q = cv(w, (w * d.photo.height) / d.photo.width), z = q.getContext("2d"); z.imageSmoothingQuality = "high"; z.drawImage(s, 0, 0, q.width, q.height); s = q; }
    const k = Math.max(W / s.width, (floor + 40) / s.height); g.imageSmoothingQuality = "high"; g.drawImage(s, (W - s.width * k) / 2, 0, s.width * k, s.height * k); g.fillStyle = "#0009"; g.fillRect(0, 0, W, H);
  }
  if (d.person && d.bg === "space") { // רשת שנעלמת באופק, והאור על הרצפה
    const y0 = floor - 330, f = g.createRadialGradient(W / 2, y0, 0, W / 2, y0, 900); f.addColorStop(0, "#4AAAE155"); f.addColorStop(0.5, "#4AAAE11c"); f.addColorStop(1, "#4AAAE100"); g.fillStyle = f; g.fillRect(0, 0, W, floor + 40);
    g.strokeStyle = "#4AAAE1"; for (let i = -14; i <= 14; i++) { g.globalAlpha = 0.5 * (1 - Math.abs(i) / 17); g.lineWidth = 2; g.beginPath(); g.moveTo(W / 2 + i * 44, y0); g.lineTo(W / 2 + i * 260, floor + 40); g.stroke(); } for (let i = 0; i < 9; i++) { const q = (i / 8) ** 2.2; g.globalAlpha = 0.12 + 0.5 * q; g.lineWidth = 1.5 + 2 * q; g.beginPath(); g.moveTo(0, y0 + q * 370); g.lineTo(W, y0 + q * 370); g.stroke(); } g.globalAlpha = 1;
  }
  if (d.photo && !d.person) { const k = Math.max(W / d.photo.width, floor / d.photo.height), p = d.color ? d.photo : toBW(d.photo); g.drawImage(p, (W - p.width * k) / 2, 0, p.width * k, p.height * k); const f = g.createLinearGradient(0, 0, 0, floor); f.addColorStop(0, "#000"); f.addColorStop(0.3, "#0008"); f.addColorStop(0.7, "#0008"); f.addColorStop(1, "#000"); g.fillStyle = f; g.fillRect(0, 0, W, H); }
  // המספר מימין, שלם וקריא, והמילה צמודה אליו
  let bp = two ? 500 : 700; g.font = `800 ${bp}px ${F}`; while (g.measureText(big).width > numW) g.font = `800 ${(bp -= 10)}px ${F}`;
  const by = 480 + bp * 0.68; g.textAlign = "right"; g.fillStyle = C.b; g.fillText(big, W - 50, by);
  // המתאמן משמאל, מהכותרת עד הרצפה. מותר לו לגעת במספר, לא להסתיר אותו
  if (d.person) {
    const p = d.color ? d.person : toBW(d.person), k = Math.min((floor + 40 - 440) / p.height, (W - 60 - numW + 130) / p.width), w = p.width * k, h = p.height * k, x = Math.max(24, (W - 50 - numW + 70 - w) / 2), y = floor + 40 - h, s = tint(d.person, C.k);
    if (!d.bg) for (let i = 0; i < 20; i++) { const a = (i / 20) * Math.PI * 2; g.drawImage(s, x + Math.cos(a) * 9, y + Math.sin(a) * 9, w, h); } else { g.globalAlpha = 0.09; for (let i = 0; i < 40; i++) { const a = i * 2.4, q = 3 + i * 0.7; g.drawImage(s, x + Math.cos(a) * q, y + Math.sin(a) * q, w, h); } g.globalAlpha = 1; } // על רקע: צל רך במקום קו של מדבקה
    g.drawImage(p, x, y, w, h);
  } else if (!d.photo) g.drawImage(mark, 60, floor - 520, 380, (380 * mark.height) / mark.width);
  const fg = g.createLinearGradient(0, floor - 90, 0, floor + 40); fg.addColorStop(0, "#0000"); fg.addColorStop(1, "#000"); g.fillStyle = fg; g.fillRect(0, floor - 90, W, 131); g.fillStyle = C.k; g.fillRect(0, floor + 40, W, H);
  T(d.bigLabel, W - 60, by + 104, 96, { max: numW });
  if (d.score != null) { const rr = 104, x = W - 60 - rr - 8, y = Math.min(floor - 120, by + 290); g.beginPath(); g.arc(x, y, rr, 0, 7); g.fillStyle = C.k; g.fill(); g.lineWidth = 16; g.strokeStyle = "#ECE8E033"; g.stroke(); g.beginPath(); g.arc(x, y, rr, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * (d.score / 100)); g.strokeStyle = C.r; g.stroke(); T(String(d.score), x, y + 24, 92, { a: "center" }); T("ציון", x, y + 62, 32, { a: "center", w: 700 }); }
  // כותרת מימין, לוגו משמאל
  for (const [c, y, h] of [[C.w, 0, 22], [C.b, 22, 22], [C.b, H - 44, 22], [C.w, H - 22, 22]]) { g.fillStyle = c; g.fillRect(0, y, W, h); } // הד לדגל ישראל: לבן ותכלת, למעלה ולמטה (עדן 26.12.2026)
  const lw = 230; g.drawImage(logo, 60, 256, lw, (lw * logo.height) / logo.width);
  T(d.title, W - 60, 330, 76, { max: W - lw - 170 }); T([d.name, d.date].filter(Boolean).join(", "), W - 60, 392, 42, { w: 600, max: W - lw - 170 });
  let y = floor + 40;
  if (d.days) { // שבוע: עמודה לכל יום
    const mx = Math.max(1, ...d.days.map((q) => q.n)), bw = (W - 120) / 7, hh = 130; d.days.forEach((q, i) => { const x = W - 60 - bw * (i + 1), h = q.n ? Math.max(10, (q.n / mx) * hh) : 6; g.fillStyle = q.n ? C.b : "#ECE8E040"; g.fillRect(x + 12, y + hh - h, bw - 24, h); T(q.d, x + bw / 2, y + hh + 42, 34, { a: "center", w: 700 }); }); y += hh + 66;
  }
  const all = d.stats.slice(0, two ? 8 : 4), per = two ? Math.ceil(all.length / 2) : all.length;
  for (let i0 = 0; i0 < all.length; i0 += per, y += 164) { const st = all.slice(i0, i0 + per), sw = (W - 120) / st.length; // קו דק בין הנתונים
  st.forEach(([v, l], i) => { const x = W - 60 - sw * i; if (i) { g.fillStyle = "#ECE8E040"; g.fillRect(x + 1, y + 8, 2, 122); } T(v, x - sw / 2, y + 80, 82, { a: "center", max: sw - 24 }); T(l, x - sw / 2, y + 126, 36, { a: "center", w: 600, max: sw - 20 }); }); }
  const ww = 270; g.drawImage(word, 60, 1624, ww, (ww * word.height) / word.width); T("סופר מכות", W - 60, 1652, 40, { w: 700 });
  return c;
}
export const blobOf = (c, type = "image/jpeg") => new Promise((ok) => c.toBlob(ok, type, 0.92));
