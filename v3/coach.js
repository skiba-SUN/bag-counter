// מאמן קורא מכות (6.2, עדן 28.12.2026): איזו קריאה באה עכשיו, נעילה על קומבינציה, והרישום של "ראיתי משהו אחר". בלי DOM, נבדק ב-qa/coach_sim.mjs
// נעילה: בקומבינציה יודעים מה ביקשנו. אם היד והסדר נכונים ורק סוג של מכה אחת אחר, היא נספרת, ונרשם מה ראינו. 28.12: ב-4 מ-5 הקומבינציות שנפלו רק הג'ב הפותח נקרא "הוק"
import { LS } from "./env.js";
import { isLeg, noSwing } from "./knee.js"; import { TK } from "./tcn.js"; import { kindOf } from "./chin.js";
const J = "jab", C = "cross", LH = "lhook", RH = "rhook", LU = "lupper", RU = "rupper";
const HANDS = [[J], [C], [LH], [RH], [LU], [RU], [J, C], [C, LH], [J, RU], [J, C, LH], [J, C, LU], [C, LH, C], [J, RU, LH], [J, C, LH, C], [J, C, LH, RU], [J, C, LU, C], [J, RU, LH, C], [J, C, LH, C, LH], [J, C, LU, C, LH], [J, C, LH, RU, LH]];
const KNEES = [["rknee"], ["lknee"], [J, C, "rknee"], [J, C, LH, "rknee"], [C, LH, C, "lknee"], [J, C, LH, C, "lknee"]];
const TEEPS = [["rteep"], ["lteep"], [J, C, "rteep"], [J, C, LH, "rteep"]];
const LOWS = [["rlow"], ["llow"], [LH, "rlow"], [J, C, "llow"], [C, LH, "rlow"], [J, C, LH, "rlow"], [J, C, LH, C, "llow"]]; // הבעיטה תמיד מהצד השני של המכה שלפניה: היד של אותו צד נזרקת לאיזון, ולא נספרת (noSwing)
// רק כשמחזקים מכה: כדי שתופיע גם בתחילת קומבינציה, גם באמצע וגם בסוף (עדן 28.12)
const BOOST = [[LU, C], [RU, LH], [LU, C, LH], [RU, LH, C], [J, LU, C], [C, LU], [LH, C], [LH, C, LH], [J, LH], [J, LH, C], [RH, LH], [RH, LH, C], [J, RH], [J, RH, LH], [LH, RH], [J, C, LH, RH], [C, LH, RH], [C, J]];
// יד אחת על שק: בלי אלה אין כמעט קומבינציות. לכל יד, עם לואו מהצד השני (ראו LOWS)
const WIDE = [[J, LH], [J, LU], [LU, LH], [J, "rlow"], [C, RU], [RU, C], [RH, C], [C, "llow"]];
export const callPool = ({ max = 3, knees, teeps, low, focus = [], wide = false, ok = () => true }) => [...HANDS, ...BOOST.filter((k) => k.some((x) => focus.includes(x))), ...(wide ? WIDE.filter((k) => low || !k.some(isLeg)) : []), ...(knees ? KNEES : []), ...(teeps ? TEEPS : []), ...(low ? LOWS : [])].filter((k) => k.length <= max && k.every(ok));
// חצי מהקריאות מכה אחת, וחצי קומבינציה בכל אורך שנבחר. הג'ב מכין את רוב הדברים, אז הוא מקבל משקל: בערך 30% מהאגרופים.
// focus = מכות לחיזוק: 20% עד 40% מהקריאות (עדן 28.12), לפי מה שכבר נקרא בסט (past), ובחלוקה שווה בין מכה בודדת, תחילה, אמצע וסוף
const weigh = (xs, w, rnd) => { let r = rnd() * xs.reduce((n, x) => n + w(x), 0); return xs.find((x) => (r -= w(x)) < 0) || xs.at(-1); }, jabW = (up) => (k) => (k[0] !== J ? 1 : k.length === 1 ? (up ? 6 : 3) : up ? 2.5 : 1.6); // up = יש מכה לחיזוק, והיא לוקחת מקום מהג'ב
export const placeOf = (k, focus) => { const at = k.flatMap((x, i) => (focus.includes(x) ? [i] : [])); return !at.length ? null : k.length === 1 ? "one" : at[0] === 0 ? "start" : at.at(-1) === k.length - 1 ? "end" : "mid"; };
export function pickCall(pool, prev, focus = [], rnd = Math.random, past = []) {
  const L = pool.filter((k) => k !== prev), any = (xs) => xs[Math.floor(rnd() * xs.length)], F = L.filter((k) => placeOf(k, focus)), rest = L.filter((k) => !F.includes(k));
  if (F.length && rest.length) {
    const share = past.length ? past.filter((k) => placeOf(k, focus)).length / past.length : 0.3, p = share < 0.34 ? 0.65 : share < 0.37 ? 0.37 : 0.04; // בחלק הגבוה של הטווח: שליש בממוצע לא הורגש לו
    if (rnd() < p) { const at = any([...new Set(F.map((k) => placeOf(k, focus)))]), G = F.filter((k) => placeOf(k, focus) === at), n = any([...new Set(G.map((k) => k.length))]); return any(G.filter((k) => k.length === n)); }
  }
  const M = F.length && rest.length ? rest : L, W = jabW(M === rest), one = M.filter((k) => k.length === 1), more = M.filter((k) => k.length > 1); if (!one.length || !more.length) return weigh(M, W, rnd);
  if (rnd() < 0.5) return weigh(one, W, rnd); const n = any([...new Set(more.map((k) => k.length))]); return weigh(more.filter((k) => k.length === n), W, rnd);
}
// ההתאמה הטובה ביותר של מה שנראה למה שביקשנו: לפי הסדר, אותה יד או רגל, ועד bad מכות מסוג אחר. null = אין
export function align(ask, hits, limb, bad = 1) {
  const H = [...hits].sort((a, b) => a.t - b.t); let best = null;
  const go = (j, from, seq, sub) => {
    if (j === ask.length) { if (!best || sub.length < best.sub.length) best = { seq, sub }; return; }
    for (let q = from; q < H.length; q++) {
      const h = H[q]; if (seq.length && h.t - seq.at(-1).t > (isLeg(ask[j]) ? 2200 : 1300)) break;
      if (h.k === ask[j]) go(j + 1, q + 1, [...seq, h], sub); else if (h.arm === limb(ask[j]) && sub.length < bad) go(j + 1, q + 1, [...seq, h], [...sub, { i: j, got: h.k }]);
    }
  };
  go(0, 0, [], []); return best;
}
// הקריאה מכריעה כשהזיהוי מתלבט (עדן 28.12, נבנה 31.12), רק על שק ופדים. T = { 15: [[t, ישר, הוק, אפרקט]...], 16: ... }
// מכה שביקשנו והרשת ראתה בה סימן (WEAK.th) אבל לא מספיק כדי לספור לבד. אם באותה יד זוהתה בביטחון מכה אחרת (WEAK.sure), היא קובעת
// נמדד על 410 קריאות ו-896 "קריאות" על הקלטות בלי מכות: בשק 13 ← 16 מ-20. באוויר רק +4 מ-390, והאישורים השגויים עלו מ-0.9% ל-3.1%, ולכן שם זה כבוי
export const WEAK = { th: 0.4, sure: 0.85 };
export function weak(ask, T, hits, limb, from, now) {
  const found = [], out = [], near = (h, x, ms = 350) => h.arm === x.arm && Math.abs(h.t - x.t) < ms;
  for (const k of new Set(ask.filter((x) => !isLeg(x)))) {
    const arm = limb(k), c = TK.indexOf(kindOf(k)), X = (T[arm] || []).filter((x) => x[0] > from - 1500 && x[0] < now - 330), v = (i) => 0.25 * (X[i - 1]?.[c] ?? 0) + 0.5 * X[i][c] + 0.25 * (X[i + 1]?.[c] ?? 0);
    const open = (t) => Math.max(...X.filter((x) => Math.abs(x[0] - t) < 100).map((x) => x[4])), folded = (a, b) => Math.min(...X.filter((x) => x[0] >= a && x[0] <= b).map((x) => x[4])) <= 0.85 * Math.min(open(a), open(b)); // כמו stayed ב-tcn.js
    for (let i = 1; i < X.length - 1; i++) {
      const t = X[i][0]; if (t <= from || v(i) < WEAK.th || v(i - 1) > v(i) || v(i + 1) >= v(i) || !X.some((x) => x[0] > t - 150 && x[0] < t + 150 && x[5] >= 0.3)) continue; // היד חייבת להיראות
      found.push({ k, arm, t, sc: v(i), weak: true, folded });
    }
  }
  for (const f of found.sort((a, b) => b.sc - a.sc)) { // החזקה קודם. מכה שזוהתה ושביקשנו אותה לא זזה, ואותה מכה לא נספרת פעמיים: גם לא כשהיא חוזרת לאט
    if (hits.some((h) => near(h, f) && (ask.includes(h.k) || (h.sc ?? 1) >= WEAK.sure)) || out.some((h) => near(h, f))) continue;
    if ([...hits, ...out].some((h) => h.k === f.k && (near(h, f, 480) || (near(h, f, 1500) && !f.folded(Math.min(h.t, f.t), Math.max(h.t, f.t)))))) continue; out.push(f);
  }
  return out.length ? [...hits.filter((h) => !out.some((f) => near(h, f))), ...out].sort((a, b) => a.t - b.t) : null;
}
// מצב הקריאה עכשיו. מחזיר null (מחכים), או { ok, soft, hits, sub, saw }. said = כמה מ"ש ההקראה. T = רק כשהקריאה מכריעה (weak)
export function judge(cur, all, limb, now, T = null) {
  const J = judgeSure(cur, all, limb, now); if (J.ok || !T) return J; const W = weak(cur.k, T, all, limb, cur.t + 100, now); if (!W) return J; if (now - W.at(-1).t < 700) return { ...J, ok: null }; // אולי המכה הברורה עוד בדרך, ואולי זו החלשה: לא סוגרים
  const Q = judgeSure(cur, W, limb, now); if (!Q.ok) return Q.ok === null ? { ...J, ok: null } : J; const used = Q.hits.filter((h) => h.weak); if (!used.length) return J;
  return { ...Q, soft: true, sub: Q.sub || [], weak: used.map((h) => [h.k, +h.sc.toFixed(2)]), saw: all.filter((h) => h.t > cur.t + 100).map((h) => ({ k: h.k, t: h.t })) }; // saw = מה שהזיהוי ראה לבד, נשמר תמיד
}
function judgeSure(cur, all, limb, now) {
  const H = noSwing(all.filter((h) => h.t > cur.t + 100)), n = cur.k.length, need = [...cur.k], hits = []; // פחות מ-100 מ"ש אחרי הקריאה זו לא תגובה, אלא מכה שכבר הייתה באוויר
  for (const h of H) { const i = need.indexOf(h.k); if (i >= 0) { need.splice(i, 1); hits.push({ ...h }); } }
  if (!need.length) return { ok: true, hits };
  const saw = H.map((h) => ({ k: h.k, t: h.t })), last = H.at(-1), quiet = last ? now - last.t : 0;
  if (n > 1 && quiet > 700) { const a = align(cur.k, H, limb); if (a) return { ok: true, soft: true, sub: a.sub, saw, hits: a.seq.map((h, i) => ({ ...h, k: cur.k[i], ...(h.k !== cur.k[i] && { got: h.k }) })) }; } // 700: הזיהוי מגיע 0.35 שנ' אחרי המכה, ואולי המכה הנכונה עוד בדרך
  const over = now - cur.t > cur.said + (n > 1 ? 4200 + 350 * n : 3500), gone = last && last.t > cur.t + cur.said && quiet > (cur.k.some(isLeg) ? 3000 : 2300); // כבר זרק ונגמר: לא משאירים אותו לחכות
  if (over || gone) { const a = align(cur.k, H, limb, n); return { ok: false, hits, saw, sub: a?.sub || (n === 1 && last && H.find((h) => h.arm === limb(cur.k[0])) ? [{ i: 0, got: H.find((h) => h.arm === limb(cur.k[0])).k }] : []) }; }
  return { ok: null, hits };
}

// ---------- הרישום: מה ביקשתי, מה ראיתי, מאיזו זווית, ומה באמת נזרק ----------
const KEY = "bagv4_doubts";
export const doubts = () => { try { return JSON.parse(LS.getItem(KEY) || "[]"); } catch { return []; } };
const put = (L) => { try { LS.setItem(KEY, JSON.stringify(L.slice(-300))); } catch (e) { console.warn("doubts", e); } };
export const sig = (d) => d.ask.join() + "/" + (d.sub || []).map((s) => s.i + s.got).join();
export const angleOf = (yaw) => { const a = Math.abs(yaw); return a < 25 ? 0 : a < 62 ? 45 * Math.sign(yaw) : 75 * Math.sign(yaw); };
export const angleName = (yaw) => ({ 0: "מלפנים", 45: "באלכסון", 75: "מהצד" })[Math.abs(angleOf(yaw))];
export function doubtOf(c, at = Date.now()) { // קריאה שנגמרה בספק. 6.3: גם מכה בודדת שלא נראתה, או שנראתה בצד השני. הוא עונה אם זרק
  if (c.ok && !c.soft) return null; if (!c.sub?.length && c.k.length > 1 && (c.saw?.length || 0) < c.k.length - 1) return null; // בקומבינציה: רק כשחסרה מכה אחת, אחרת כנראה הוא עצר באמצע
  return { t: at, ask: c.k, sub: c.sub || [], saw: (c.saw || []).map((h) => h.k), yaw: c.yaw ?? 0, ok: !!c.ok };
}
export const addDoubts = (L) => L.length && put([...doubts(), ...L]);
export const markDoubts = (g, x) => put(doubts().map((d) => (sig(d) === g && !d.fixed ? { ...d, ...x } : d)));
export function topDoubts(L, n = 3) { // אותה טעות באותה קריאה = שורה אחת. הזווית: זו שחזרה הכי הרבה
  const by = new Map(); for (const d of L) { if (d.fixed || d.truth === "saw") continue; const g = sig(d), x = by.get(g) || { ...d, g, n: 0, yaws: [] }; x.n++; x.yaws.push(angleOf(d.yaw)); by.set(g, x); }
  return [...by.values()].map((x) => ({ ...x, yaw: x.yaws.reduce((b, y) => (x.yaws.filter((q) => q === y).length > x.yaws.filter((q) => q === b).length ? y : b)) })).sort((a, b) => b.n - a.n || !!b.sub.length - !!a.sub.length || b.t - a.t).slice(0, n);
}
// סשן שיפורים: לכל טעות, באותה זווית: 3 פעמים מה שחשבתי שראיתי, ואז 3 פעמים מה שביקשתי. ככה יש דוגמה נקייה לכל צד של ההבדל
export const FACES = { 0: "g_f_front", 45: "g_f_left", "-45": "g_f_right", 75: "g_f_side", "-75": "g_f_right" };
export function fixParts(L) { // לפי זווית, כדי להסתובב פחות. חלק באותה זווית כמו הקודם לא מבקש אותה שוב
  const yawOfD = (d) => (d.yaw === -75 ? -45 : d.yaw); let P = null; L = L.map((d) => [d, yawOfD(d)]).sort((a, b) => Math.abs(a[1]) - Math.abs(b[1])).map((x) => x[0]);
  return L.map((d, i) => { const same = yawOfD(d) === P; P = d.deep ? (yawOfD(d) ? 0 : 45) : yawOfD(d);
    const wrong = d.sub.length ? d.ask.map((k, j) => d.sub.find((s) => s.i === j)?.got || k) : null, yaw = d.yaw === -75 ? -45 : d.yaw, set = (ks, w, n = 3) => [{ say: `cx:${w}:${ks.join()}` }, { combo: ks, n, id: "cx:" + ks.join() }];
    if (d.deep) { // סשן זיהוי: הסשן הראשון לא הספיק. כל מכה שהתבלבלה לבד, ואז הקומבינציה בזווית שבה טעיתי ובעוד זווית
      const miss = d.ask.filter((k) => !d.saw.includes(k)), ones = [...new Set(d.sub.length ? d.sub.flatMap((s) => [s.got, d.ask[s.i]]) : miss.length ? miss : d.ask.slice(-1))], two = yaw ? 0 : 45;
      return { k: d.ask.find((k) => !isLeg(k)) || "jab", name: "fix", title: "סשן זיהוי", easy: true, intro: i ? "fx_next" : "fx_deep", fix: d, legs: [...d.ask, ...ones].some(isLeg), steps: [...(same ? [] : [{ face: yaw, say: FACES[yaw] }]), ...ones.flatMap((k) => set([k], "fx_one", 4)), ...(d.ask.length > 1 ? set(d.ask, "fx_only") : []), { face: two, say: FACES[two] }, ...set(d.ask, "fx_only")] };
    }
    return { k: d.ask.find((k) => !isLeg(k)) || "jab", name: "fix", title: "סשן שיפורים", easy: true, intro: i ? "fx_next" : "fx_in", fix: d, legs: [...d.ask, ...(wrong || [])].some(isLeg), steps: [...(same ? [] : [{ face: yaw, say: FACES[yaw] }]), ...(wrong ? set(wrong, "fx_wrong") : []), ...set(d.ask, wrong ? "fx_right" : "fx_only")] };
  });
}
export function fixResult(run) { // כמה פעמים זיהיתי נכון את מה שביקשתי הפעם
  const R = run.log.filter((x) => x.combo && x.combo.join() === run.p.fix.ask.join()).flatMap((c) => c.reps), ok = R.filter((r) => r.ok).length;
  return { ask: run.p.fix.ask, ok, of: R.length, more: !run.p.fix.deep && ok * 3 < R.length * 2 }; // more = פחות משני שלישים: מציעים סשן זיהוי, פעם אחת
}
export const FIX_TEXT = { fx_in: "סשן שיפורים. קודם מה שחשבתי שראיתי, ואחר כך מה שביקשתי", fx_next: "עכשיו הקומבינציה הבאה", fx_wrong: "קודם מה שראיתי, שלוש פעמים", fx_right: "ועכשיו מה שביקשתי, שלוש פעמים", fx_only: "שלוש פעמים, בקצב שלך", fx_deep: "סשן זיהוי. קודם כל מכה לבד, ואחר כך הקומבינציה, משתי זוויות", fx_one: "רק המכה הזאת, ארבע פעמים" };
// המכות שנעשו הכי פחות השבוע: עד שתיים, ורק אם הן באמת מאחור. משווים לשאר הכלים בלי הג'ב, שאמור לעבוד הרבה יותר
const level = (sums) => { const L = Object.entries(sums).filter(([k]) => k !== J); return L.reduce((n, x) => n + x[1], 0) / (L.length || 1); };
export function behind(sums) { const avg = level(sums); return avg < 10 ? [] : Object.entries(sums).sort((a, b) => a[1] - b[1]).filter((x) => x[1] < 0.7 * avg).slice(0, 2).map((x) => x[0]); }
export const stillBehind = (focus, sums) => focus.filter((k) => (sums[k] ?? 0) < level(sums)); // החיזוק נגמר לבד כשהמכה הגיעה לשאר
