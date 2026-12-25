// משוב סוף סט (עדן 23.12.2026): היד השנייה בגארד, ומהירות וחדות של כל מכה.
// טהור, בלי DOM: אותו קוד רץ באפליקציה (מ-R.raw בסוף הסט) ובכלי הבדיקה qa/feedback.mjs.
// לא נוגע במונים: הכל מחושב מחדש מהנקודות, סביב רגעי השיא שהמונה ספר.
import { ARM, bodyCheck, toBody, armMetrics, vis } from "./counters.js";

export const FB = {
  near: 0.75,    // היד השנייה "בגארד": שורש כף היד עד 0.75 גו מהאף (בתמונה). נבדק בעין 23.12: ליד הסנטר/הכתף ~0.55-0.7, בגובה החזה 0.8 ומעלה
  dropMs: 60,    // ירידה = מעל הסף לפחות 60 מ"ש ברצף (פריים בודד רועד לא נחשב)
  minVis: 0.55,  // מתחת לזה היד מוסתרת (למשל מאחורי הגוף בג׳ב כשהמצלמה בצד), והמיקום שלה ניחוש: לא שופטים
  lo: 0.1, hi: 0.9, // יציאה: מ-10% עד 90% מהדרך לשיא. חזרה: מ-90% חזרה עד 10%
  minAmp: 0.25,  // מכה שהיד זזה בה פחות מרבע אורך יד: לא מודדים לה זמנים
  look: 700,     // כמה רחוק (מ"ש) מחפשים את תחילת המכה לפני השיא, ואת החזרה אחריו
  minMs: 50, maxMs: 500, // זמן יציאה/חזרה סביר. מחוץ לזה: לא מודדים את המכה הזו
  maxGap: 120,   // חור בזיהוי (מ"ש) בתוך המכה: לא מודדים
  far: 0.8,     // הגוף בצד למצלמה (הכתף של היד השנייה רחוקה ב-80% מרוחב הכתפיים ויותר): היד השנייה מאחורי הגוף, והזיהוי שלה ניחוש.
                // נבדק 23.12 בסימון על הסרטון: בג׳ב מהצד שורש כף היד האחורית סומן על המותן או ליד היד שמכה, כשהכפפה בפועל הייתה בחזה
  slow: 0.15,    // האטה של 15% ומעלה בשליש האחרון = "האטת" (בין מכה למכה יש פיזור של ~30%, אז פחות מזה זה רעש"
};
const median = (a) => { const s = [...a].sort((x, y) => x - y); return s.length ? s[s.length >> 1] : null; };
const mean = (a) => (a.length ? a.reduce((s, x) => s + x, 0) / a.length : null);

// R.raw של האפליקציה (וגם m.raw בקובץ הנתונים): [ms, שלב, lm[[x,y,vis]], world[[x,y,z]]]
export const rawFrames = (raw, phases = "OE") => raw.filter((r) => r[2] && phases.includes(r[1]))
  .map(([t, ph, lm, w]) => ({ t, ph, lm: lm.map(([x, y, v]) => ({ x, y, visibility: v })), w: w.map(([x, y, z]) => ({ x, y, z })) }));

// frames = [{t, lm, w}] של הסט (מ"ש), hits = רגעי השיא שנספרו (אותו בסיס זמן), arm = ARM.L / ARM.R (היד שמכה)
export function analyzeSet(frames, hits, arm, W, H, opts = {}) {
  const o = { ...FB, ...opts }, other = arm[0] === 11 ? ARM.R : ARM.L, [s, , wi] = arm, ow = other[2];
  // לכל פריים: d = כמה רחוק שורש כף היד מהמקום שלו בגארד (ביחס לגוף, ביחידות אורך יד, כמו CycleCounter)
  // og = מרחק היד השנייה מהאף ביחס לגו (בתמונה), או null כשלא רואים אותה
  const F = [];
  for (const f of frames) {
    const b = bodyCheck(f.lm, W, H); if (!b.core) continue;
    const B = toBody(f.w), L = armMetrics(f.w, arm).len || 1;
    const v = [(B[wi].x - B[s].x) / L, (B[wi].y - B[s].y) / L, (B[wi].z - B[s].z) / L];
    const nz = f.lm[0], hx = (f.lm[wi].x - nz.x) * W, hy = (f.lm[wi].y - nz.y) * H;
    const og = vis(f.lm, ow) >= o.minVis && vis(f.lm, 0) > 0.5 ? Math.hypot((f.lm[ow].x - nz.x) * W, (f.lm[ow].y - nz.y) * H) / b.torso : null;
    const sw = Math.hypot(f.w[11].x - f.w[12].x, f.w[11].z - f.w[12].z) || 1;
    F.push({ t: f.t, v, own: Math.hypot(hx, hy) / b.torso, og, far: (f.w[other[0]].z - f.w[s].z) / sw }); // far: כמה הכתף של היד השנייה רחוקה מהמצלמה יותר מהכתף שמכה
  }
  const res = { n: hits.length, per: [] };
  if (F.length < 10 || !hits.length) return summarize(res, o);
  // הגארד של היד שמכה: חציון המיקום בפריימים שבהם היא ליד הפנים
  const gs = F.filter((x) => x.own < 0.9); const G = (gs.length >= 10 ? gs : F);
  const g = [0, 1, 2].map((i) => median(G.map((x) => x.v[i])));
  for (const x of F) x.d = Math.hypot(x.v[0] - g[0], x.v[1] - g[1], x.v[2] - g[2]);
  const hs = [...hits].sort((a, b) => a - b);
  hs.forEach((h, k) => {
    const prev = k ? hs[k - 1] : -Infinity, next = k < hs.length - 1 ? hs[k + 1] : Infinity;
    const a0 = Math.max(h - o.look, (prev + h) / 2), a1 = Math.min(h + o.look, (h + next) / 2);
    // השיא: הנקודה הכי רחוקה מהגארד ליד הרגע שנספר
    let ip = -1; for (let i = 0; i < F.length; i++) if (F[i].t >= Math.max(a0, h - 200) && F[i].t <= Math.min(a1, h + 200) && (ip < 0 || F[i].d > F[ip].d)) ip = i;
    const st = { t: h, out: null, ret: null, hold: null, amp: null, guard: null, drop: null };
    res.per.push(st);
    if (ip < 0) return;
    const win = (t0, t1) => F.filter((x) => x.t >= t0 && x.t <= t1);
    const pre = win(Math.max(a0, F[ip].t - o.look), F[ip].t), post = win(F[ip].t, Math.min(a1, F[ip].t + o.look));
    st.tp = F[ip].t; // השיא שנמדד, לא רגע הספירה
    const pk = F[ip].d, b0 = Math.min(...pre.map((x) => x.d)), b1 = Math.min(...post.map((x) => x.d));
    st.amp = +(pk - b0).toFixed(2);
    // נקודת חצייה עם אינטרפולציה בין פריימים
    const cross = (list, th, up) => { for (let i = 1; i < list.length; i++) { const p = list[i - 1], c = list[i];
      if (up ? p.d < th && c.d >= th : p.d > th && c.d <= th) return p.t + ((th - p.d) / (c.d - p.d || 1)) * (c.t - p.t); } return null; };
    // יציאה: מהחצייה האחרונה של 10% לפני השיא, עד הפעם הראשונה ב-90%
    const lo0 = b0 + o.lo * (pk - b0), hi0 = b0 + o.hi * (pk - b0), lo1 = b1 + o.lo * (pk - b1), hi1 = b1 + o.hi * (pk - b1);
    let iS = pre.length - 1; while (iS > 0 && pre[iS].d > lo0) iS--;
    const tS = cross(pre.slice(iS), lo0, true), tIn = cross(pre.slice(iS), hi0, true) ?? F[ip].t;
    let iO = 0; while (iO < post.length - 1 && post[iO + 1].d >= hi1) iO++; // סוף השיא (בהוק מחזיקים)
    const tOut = iO ? post[iO].t : F[ip].t, tE = cross(post.slice(iO), lo1, false);
    const seg = win(tS ?? F[ip].t - 150, tE ?? F[ip].t + 200);
    let gap = 0; for (let i = 1; i < seg.length; i++) gap = Math.max(gap, seg[i].t - seg[i - 1].t);
    const ok = (x) => x >= o.minMs && x <= o.maxMs; // מתחת ל-50 מ"ש = קפיצה של הזיהוי, מעל 0.5 שנ' = התחלה/חזרה שלא זוהתה נכון
    if (tS != null && tE != null && pk - b0 >= o.minAmp && pk - b1 >= o.minAmp && gap <= o.maxGap && ok(tIn - tS) && ok(tE - tOut)) {
      st.out = Math.round(tIn - tS); st.ret = Math.round(tE - tOut); st.hold = Math.round(tOut - tIn); st.t0 = Math.round(tS); st.t1 = Math.round(tE);
    }
    // היד השנייה: לאורך כל המכה (מהיציאה עד החזרה). ירידה = מעל הסף ברצף dropMs
    const seen = seg.filter((x) => x.og != null);
    st.far = +median(seg.map((x) => x.far)).toFixed(2);
    if (st.far <= o.far && seen.length >= Math.max(3, 0.5 * seg.length)) {
      let run = 0, worst = 0, at = null, mx = 0;
      for (let i = 0; i < seen.length; i++) {
        const x = seen[i]; if (x.og > mx) { mx = x.og; st.ogT = x.t; }
        if (x.og > o.near) { run += i ? x.t - seen[i - 1].t : 0; if (run > worst) { worst = run; at = x.t; } } else run = 0;
      }
      st.guard = worst < o.dropMs; st.ogMax = +mx.toFixed(2);
      if (!st.guard) st.drop = Math.round(at);
    }
  });
  return summarize(res, o);
}

// מהירות לכל סוג מכה כשיש כמה סוגים בסט (מאמן, סט מודרך). hits = [{ t: שיא, k, arm: 15|16 }]. מחזיר את אותן מכות עם out/ret (מ"ש) ו-t0 = הרגע שהיד יצאה
export function timeHits(frames, hits, W, H) {
  const by = Object.fromEntries([ARM.L, ARM.R].map((a) => { const T = hits.filter((h) => h.arm === a[2]).map((h) => h.t); return [a[2], T.length ? analyzeSet(frames, T, a, W, H).per : []]; }));
  return hits.map((h) => { const x = by[h.arm].find((q) => q.t === h.t); return { ...h, out: x?.out ?? null, ret: x?.ret ?? null, t0: x?.t0 ?? null, lead: x?.t0 != null ? x.tp - x.t0 : null }; });
}
const mid = (a) => { const s = [...a].sort((x, y) => x - y), n = s.length; return n ? Math.round((s[(n - 1) >> 1] + s[n >> 1]) / 2) : null; };
export function speedRows(timed) { // חציון לכל סוג מכה: מכה אחת שנמדדה מוזר לא קובעת
  return [...new Set(timed.map((x) => x.k))].map((k) => { const M = timed.filter((x) => x.k === k), T = M.filter((x) => x.out != null); return { k, n: T.length, of: M.length, out: mid(T.map((x) => x.out)), ret: mid(T.map((x) => x.ret)), lead: mid(T.map((x) => x.lead)) }; }).filter((r) => r.n);
}

function summarize(res, o) {
  const per = res.per, tm = per.filter((x) => x.out != null), gd = per.filter((x) => x.guard != null);
  res.guard = { kept: gd.filter((x) => x.guard).length, of: gd.length, drops: gd.filter((x) => !x.guard).map((x) => x.drop ?? x.t) };
  const sp = { n: tm.length, out: Math.round(mean(tm.map((x) => x.out))) || null, ret: Math.round(mean(tm.map((x) => x.ret))) || null };
  if (tm.length) { const f = tm.reduce((a, x) => (x.out + x.ret < a.out + a.ret ? x : a)); sp.fastest = { t: f.t, out: f.out, ret: f.ret }; }
  if (tm.length >= 12) { // עייפות: השליש הראשון מול השליש האחרון (יציאה + חזרה). לפחות 4 מכות בכל שליש, אחרת זה רעש
    const k = Math.floor(tm.length / 3), tot = (xs) => median(xs.map((x) => x.out + x.ret)); // חציון: מכה אחת מוזרה לא קובעת
    const a = tot(tm.slice(0, k)), b = tot(tm.slice(-k));
    sp.first = Math.round(a); sp.last = Math.round(b); sp.slow = +((b - a) / a).toFixed(2);
  }
  res.speed = sp;
  return res;
}

// 2-3 שורות קצרות למסך הסיום
const sec = (ms) => (ms / 1000).toFixed(2);
export function feedbackLines(fb, opts = {}) { // opts.straight: ג'ב/קרוס (שם הטיפ על החזרה הכי רלוונטי)
  const o = { ...FB, ...opts }, L = [];
  if (!fb) return L;
  const g = fb.guard;
  if (g?.of >= 3) L.push(`🛡️ יד שנייה בגארד: ${g.kept} מתוך ${g.of}${g.kept === g.of ? " 👌" : ""}`);
  else if (fb.n >= 5) L.push("🛡️ יד שנייה: לא רואים אותה מהזווית הזו. כדי לבדוק אותה, הטלפון צריך לראות אותך יותר מלפנים");
  const s = fb.speed;
  if (s?.n >= 3) {
    let t = `⚡ יציאה ${sec(s.out)} שנ׳ · חזרה ${sec(s.ret)} שנ׳`;
    if (s.slow != null) t += s.slow >= o.slow ? ` · האטת ${Math.round(s.slow * 100)}% בסוף` : s.slow <= -o.slow ? ` · הואצת ${Math.round(-s.slow * 100)}% בסוף` : " · קצב יציב עד הסוף";
    L.push(t);
    if (o.straight && s.ret > 1.3 * s.out && s.ret - s.out > 60) L.push("💡 היד חוזרת לאט מהיציאה: להחזיר לגארד מהר כמו שהיא יוצאת");
  }
  return L;
}

// גרסה קומפקטית לשמירה (קובץ הנתונים, היסטוריה)
export const fbMeta = (fb) => fb && { guardKept: fb.guard.kept, guardOf: fb.guard.of, guardDrops: fb.guard.drops, outMs: fb.speed.out, retMs: fb.speed.ret, timed: fb.speed.n, fastest: fb.speed.fastest || null, slow: fb.speed.slow ?? null,
  per: fb.per.map((x) => [x.t, x.out, x.ret, x.guard == null ? null : x.guard ? 1 : 0]) };
