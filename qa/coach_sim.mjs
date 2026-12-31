// המאמן (coach.js): בחירת קריאות, נעילה ורישום. node qa/coach_sim.mjs [קבצי coach_data...] = גם השוואה לסטים שמורים
import fs from "fs";
import { callPool, pickCall, placeOf, stillBehind, judge, doubtOf, topDoubts, fixParts, fixResult, behind } from "../coach.js"; import { GuideRun } from "../guide.js"; import { ARM } from "../counters.js"; import { LEG, isLeg } from "../knee.js";
const mem = {}; globalThis.localStorage = { getItem: (k) => mem[k] ?? null, setItem: (k, v) => (mem[k] = v) };
let bad = 0; const ok = (c, t) => { if (!c) { bad++; console.log("✗", t); } }, near = (a, b, e) => Math.abs(a - b) < e;
const limbOf = (st) => (k) => { const lead = /^(jab|l)/.test(k), L = lead === (st !== "south"); return /knee|teep|low/.test(k) ? (L ? 27 : 28) : L ? 15 : 16; }, limb = limbOf("orth");
const H = (...a) => a.map(([k, t]) => ({ k, t, arm: limb(k) }));
// בחירה
const all = callPool({ max: 5, knees: true, teeps: true, low: true }); ok(all.every((k) => k.length <= 5) && callPool({ max: 2 }).every((k) => k.length < 3), "אורך"); ok(!callPool({ max: 5 }).flat().some((k) => /knee|teep|low/.test(k)), "רגליים כבויות");
ok(callPool({ max: 5, low: true, ok: (k) => limb(k) === 15 }).every((k) => k.length === 1), "יד אחת");
for (const k of all) { const i = k.findIndex((x) => /low/.test(x)); ok(i < 1 || limb(k[i]) % 2 !== limb(k[i - 1]) % 2, "לואו אחרי מכה מאותו צד " + k); }
const draw = (pool, focus, n = 30) => { let p = null; const o = []; for (let i = 0; i < n; i++) { p = pickCall(pool, p, focus, Math.random, o); o.push(p); } return o; }, rate = (L, f) => L.filter(f).length / L.length;
const base = draw(all, [], 6000); ok(base.every((k, i) => !i || k !== base[i - 1]), "אותה קריאה פעמיים ברצף"); for (const n of [2, 3, 4, 5]) ok(rate(base, (k) => k.length === n) > 0.07, "אורך " + n);
// עדן 28.12: מכה לחיזוק = 20%-40% מהקריאות בכל סט, בכל מקום בקומבינציה. ג'ב בערך 30% מהאגרופים
for (const max of [2, 3, 5]) for (const legs of [false, true]) for (const F of [[], ["lupper", "rupper"], ["rhook"], ["rhook", "rupper"], ["lhook"]]) {
  const pool = callPool({ max, knees: legs, teeps: legs, low: legs, focus: F }), sets = Array.from({ length: 1500 }, () => draw(pool, F)), hit = (k) => placeOf(k, F), r = sets.map((s) => rate(s, hit)), S = sets.flat(2).filter((k) => !isLeg(k)), jab = S.filter((k) => k === "jab").length / S.length, fs = S.filter((k) => F.includes(k)).length / S.length, at = {}; for (const k of sets.flat()) if (hit(k)) at[hit(k)] = (at[hit(k)] || 0) + 1; const T = Object.values(at).reduce((a, b) => a + b, 0);
  const inR = rate(r, (x) => x >= 0.2 && x <= 0.401); console.log(max, legs ? "עם רגליים" : "ידיים", F.join("+") || "בלי חיזוק", "| ג'ב", (jab * 100).toFixed(0) + "%", F.length ? `| קריאות ${(100 * r.reduce((a, b) => a + b) / r.length).toFixed(0)}%, סטים בטווח ${(inR * 100).toFixed(0)}% | מכות ${(fs * 100).toFixed(0)}% | ${Object.entries(at).map(([k, v]) => k + " " + (100 * v / T).toFixed(0)).join(" ")}` : "");
  ok(jab > 0.24 && jab < 0.37, `ג'ב ${jab.toFixed(2)} ${max} ${F}`); if (F.length) { ok(inR > 0.97, "חיזוק מחוץ לטווח " + F); ok(Object.keys(at).length >= (max > 2 ? 4 : 3), "חסר מקום בקומבינציה " + F); } }
ok(stillBehind(["lupper", "rupper"], { jab: 200, cross: 60, lhook: 50, rhook: 50, lupper: 20, rupper: 50 }).join() === "lupper", "החיזוק נגמר כשהמכה הגיעה לשאר");
// נעילה
const cur = (k, said = 900) => ({ k, t: 0, said });
ok(judge(cur(["jab", "cross"]), H(["jab", 1500], ["cross", 1900]), limb, 2250).ok === true, "מדויק מיד");
let j = judge(cur(["jab", "cross"]), H(["lhook", 1500], ["cross", 1900]), limb, 2250); ok(j.ok === null, "לא מחכה למכה הנכונה"); j = judge(cur(["jab", "cross"]), H(["lhook", 1500], ["cross", 1900]), limb, 2700); ok(j.ok && j.soft && j.sub[0].i === 0 && j.sub[0].got === "lhook" && j.hits[0].k === "jab", "נעילה על סוג אחד");
ok(judge(cur(["jab", "cross"]), H(["lhook", 1000], ["jab", 1700], ["cross", 2100]), limb, 2450).soft === undefined, "תנועה מקדימה ואז נכון: לא ספק");
ok(!judge(cur(["jab", "cross"]), H(["lhook", 1500], ["rupper", 1900]), limb, 9000).ok, "שתי טעויות נספרו"); ok(!judge(cur(["jab", "cross"]), H(["cross", 1500], ["jab", 1900]), limb, 1900).soft, "סדר הפוך");
ok(!judge(cur(["jab", "cross"]), H(["lhook", 1500]), limb, 9000).ok, "מכה אחת נספרה כשתיים"); ok(!judge(cur(["jab"]), H(["lhook", 1500]), limb, 9000).ok, "מכה בודדת לא ננעלת"); ok(!judge(cur(["jab", "cross"]), H(["lhook", 1000], ["cross", 3000]), limb, 9000).ok, "רווח גדול מדי");
ok(judge(cur(["jab", "cross", "rlow"]), H(["jab", 1500], ["cross", 1800], ["cross", 2300], ["rlow", 2600]), limb, 3000).ok === true, "יד לאיזון לפני לואו");
ok(judge(cur(["jab", "cross", "lhook", "cross", "lhook"], 2600), H(["jab", 2700]), limb, 6000).ok === false && judge(cur(["jab", "cross", "lhook", "cross", "lhook"], 2600), H(["jab", 2900], ["cross", 3300], ["lhook", 3700], ["cross", 4200]), limb, 4700).ok === null, "סבלנות בקומבינציה ארוכה");
// 9.2, שק (31.12): הקריאה מכריעה כשהזיהוי מתלבט, אבל לא כשהוא בטוח במכה אחרת, ולא כשאין סימן
{ const tr = (...p) => { const T = { 15: [], 16: [] }; for (const a of [15, 16]) for (let t = 0; t < 6000; t += 33) T[a].push([t, 0, 0, 0]); for (const [k, at, v] of p) for (const x of T[limb(k)]) { const c = /hook/.test(k) ? 2 : /upper/.test(k) ? 3 : 1, d = Math.abs(x[0] - at); if (d < 150) x[c] = Math.max(x[c], v * (1 - d / 300)); } return T; }, S = (h, sc) => ({ ...h, sc });
  let w = judge(cur(["cross"]), [], limb, 2400, tr(["cross", 1500, 0.55])); ok(w.ok && w.soft && w.weak[0][0] === "cross" && w.saw.length === 0, "שק: קרוס חלש לא נתפס"); ok(judge(cur(["cross"]), [], limb, 2400).ok === null, "באוויר הכלל כבוי");
  ok(!judge(cur(["cross"]), [], limb, 9000, tr(["cross", 1500, 0.3])).ok, "שק: סימן קלוש אושר"); ok(!judge(cur(["cross"]), [], limb, 9000, tr(["jab", 1500, 0.55])).ok, "שק: היד השנייה אושרה");
  ok(!judge(cur(["jab"]), [S(H(["lhook", 1500])[0], 0.99)], limb, 9000, tr(["jab", 1500, 0.55])).ok, "שק: הוק בטוח אושר כג'ב"); ok(judge(cur(["jab"]), [S(H(["lhook", 1500])[0], 0.65)], limb, 2400, tr(["jab", 1500, 0.55])).ok, "שק: התלבטות בין הוק לג'ב");
  w = judge(cur(["cross", "lhook", "cross"]), H(["cross", 1500]), limb, 3400, tr(["lhook", 2100, 0.59], ["cross", 2600, 0.5])); ok(w.ok && w.hits.length === 3 && w.weak.length === 2, "שק: קומבינציה עם שתי חלשות"); ok(!judge(cur(["cross", "lhook", "cross"]), H(["cross", 1500]), limb, 9000, tr(["cross", 2600, 0.5])).ok, "שק: מכה שחסרה לגמרי אושרה");
  ok(callPool({ max: 3, low: true, wide: true, ok: (k) => isLeg(k) || limb(k) === 15 }).filter((k) => k.length > 1).length >= 2, "שק ביד אחת: אין קומבינציות"); }
{ const { toPlace } = await import("../place.js"), S = { place: "air", mode: "plan", coachHand: "both", target: 40 }; toPlace(S, "bag"); ok(S.coachHand === "שמאל" && S.mode === "coach" && S.target === 40, "שק: ברירת מחדל"); S.target = 10; toPlace(S, "air"); ok(S.target === 40 && S.coachHand === "both" && S.mode === "plan", "צללים לא חזר"); toPlace(S, "bag"); ok(S.target === 10, "שק לא זכר"); }
// רישום וסשן
const D = [{ k: ["jab", "cross"], ok: true, soft: true, sub: [{ i: 0, got: "lhook" }], saw: [{ k: "lhook" }, { k: "cross" }], yaw: 50 }, { k: ["jab", "cross"], ok: true, soft: true, sub: [{ i: 0, got: "lhook" }], saw: [], yaw: 40 }, { k: ["jab"], ok: false, sub: [], saw: [] }, { k: ["jab", "cross", "rknee"], ok: false, sub: [], saw: [{ k: "jab" }, { k: "cross" }], yaw: 0 }].map((c) => doubtOf(c)).filter(Boolean);
ok(D.length === 4, "מה נרשם " + D.length); const T = topDoubts(D); ok(T[0].n === 2 && T[0].yaw === 45 && T.length === 3, "איחוד"); const P = fixParts(T); ok(P[0].steps.filter((s) => s.combo).map((s) => s.combo.join()).join("|") === "lhook,cross|jab,cross" && P.some((p) => p.legs && p.steps.filter((s) => s.combo).length === 1), "חלקי הסשן"); ok(topDoubts(D.map((d) => ({ ...d, truth: "saw" }))).length === 0, "תיקון שלו לא נכנס לסשן");
ok(behind({ jab: 90, cross: 80, lhook: 40, rhook: 40, lupper: 12, rupper: 9 }).join() === "rupper,lupper" && !behind({ jab: 2, cross: 1, lhook: 0, rhook: 0, lupper: 0, rupper: 0 }).length && !behind({ jab: 30, cross: 28, lhook: 27, rhook: 26, lupper: 25, rupper: 25 }).length, "הכי פחות השבוע");
// סשן שיפורים שלם לכל קומבינציה, בשלושה קצבים ובשתי השהיות של הזיהוי: כל 3 החזרות חייבות להיספר
const W = Array.from({ length: 33 }, () => ({ x: 0, y: 0, z: 0 })); Object.assign(W, { 11: { x: 0.2, y: -0.5, z: 0 }, 12: { x: -0.2, y: -0.5, z: 0 }, 13: { x: 0.2, y: -0.25, z: -0.05 }, 14: { x: -0.2, y: -0.25, z: -0.05 }, 15: { x: 0.1, y: -0.5, z: -0.15 }, 16: { x: -0.1, y: -0.5, z: -0.15 }, 23: { x: 0.1, y: 0, z: 0 }, 24: { x: -0.1, y: 0, z: 0 } });
const armOf = (k) => (isLeg(k) ? LEG : ARM)[/^(jab|l)/.test(k) ? "L" : "R"];
for (const gap of [250, 350, 600]) for (const lag of [330, 500]) for (const ask of all) {
  const run = new GuideRun(fixParts([{ ask, sub: ask.length > 1 && ask[0] === "jab" ? [{ i: 0, got: "lhook" }] : [], yaw: 0, g: "x", saw: [] }])[0], armOf, { say: () => 800, cue: () => 500, seen() {} }); run.begin(0); let q = [], next = 0;
  for (let t = 0; t < 120000 && !run.done; t += 33) { const c = run.cur; if (c?.combo && t > next && !q.length && !c.g.length) { c.combo.forEach((k, i) => q.push({ k, t: t + 300 + i * gap, arm: armOf(k)[2] })); next = t + 2000 + c.combo.length * gap; } const now = q.filter((h) => h.t + lag <= t); q = q.filter((h) => h.t + lag > t); run.update(W, t, true, false, () => true, false, now); }
  ok(run.done && fixResult(run).ok === 3, `סשן ${gap}/${lag} ${ask.join("+")}`);
}
// 6.3: אגרוף שנספר פעמיים לא סוגר את הקומבינציה לפני הבעיטה (28.12, מההקלטה: 3 טיפים אמיתיים יצאו 0 מ-3)
{ const G = { ask: ["jab", "cross", "rteep"], sub: [], saw: ["jab", "cross"], yaw: 0, g: "x" }, run = new GuideRun(fixParts([G])[0], armOf, { say: () => 500, cue: () => 500, seen() {} }); run.begin(0); let t0 = 0, q = [];
  for (let t = 0; t < 60000 && !run.done; t += 33) { if (run.cur?.combo && !t0) { t0 = t; for (const r of [0, 5767, 9634]) for (const [k, d] of r ? (r < 6000 ? [["jab", 0], ["jab", 500], ["cross", 1033], ["rteep", 1829]] : [["jab", 0], ["jab", 533], ["cross", 900], ["rteep", 1941]]) : [["jab", 0], ["cross", 834], ["cross", 1534], ["rteep", 2792]]) q.push({ k, t: t + 600 + r + d, arm: armOf(k)[2] }); }
    const now = q.filter((h) => h.t + 360 <= t); q = q.filter((h) => h.t + 360 > t); run.update(W, t, true, false, () => true, false, now); }
  const r = fixResult(run); ok(r.ok === 3 && r.of === 3 && !r.more, `אגרוף כפול לפני טיפ: ${r.ok}/${r.of}`); }
// 6.3: סשן זיהוי נבנה ונגמר, ולא מוצע פעם שלישית
for (const d of [{ ask: ["jab", "cross", "rteep"], sub: [{ i: 0, got: "lhook" }], saw: ["lhook", "cross", "rteep"], yaw: 45 }, { ask: ["llow"], sub: [], saw: [], yaw: 0 }, { ask: ["jab", "cross", "llow"], sub: [], saw: ["jab", "cross"], yaw: 0 }]) {
  const P2 = fixParts([{ ...d, deep: true }])[0], run = new GuideRun(P2, armOf, { say: () => 500, cue: () => 500, seen() {} }); run.begin(0); let next = 0, q = [];
  for (let t = 0; t < 200000 && !run.done; t += 33) { const c = run.cur; if (c?.combo && t > next && !q.length && !c.g.length) { c.combo.forEach((k, i) => q.push({ k, t: t + 300 + i * 400, arm: armOf(k)[2] })); next = t + 2000 + c.combo.length * 400; } const now = q.filter((h) => h.t + 350 <= t); q = q.filter((h) => h.t + 350 > t); run.update(W, t, true, false, () => true, false, now); }
  const r = fixResult(run); ok(run.done && r.ok === r.of && r.of >= 6 && !r.more, `סשן זיהוי ${d.ask}: ${r.ok}/${r.of}`); ok(P2.steps.filter((s) => s.face != null).length === 2, "שתי זוויות"); }
// סטים שמורים: מה היה נספר היום. אירוע מגיע 0.35 שנ' אחרי המכה
let was = 0, is = 0, lost = 0, n = 0;
for (const p of process.argv.slice(2)) {
  const m = JSON.parse(fs.readFileSync(p, "utf8")); if (!m.coach?.calls || !m.net) continue; const st = m.settings.stance, lb = limbOf(st), L = (id) => (id === 15) === (st !== "south") ? "l" : "r";
  const ev = [...m.net.map(([t, id, kind]) => ({ t, arm: id, k: kind === "straight" ? (L(id) === "l" ? "jab" : "cross") : L(id) + kind })), ...(m.knees || []).filter((x) => /knee|teep|low/.test(x[2])).map(([t, s, kind]) => { const k = ((s === "L") === (st !== "south") ? "l" : "r") + kind; return { t, k, arm: lb(k) }; })];
  if (!(m.knees || []).some((x) => /knee|teep/.test(x[2]))) for (const c of m.coach.calls) for (const h of c.hits || []) { const [k, t] = Array.isArray(h) ? h : [h.k, h.t]; if (/knee|teep/.test(k)) ev.push({ t, k, arm: lb(k) }); } // עד 4.9 הרגליים נשמרו בלי הסוג
  m.coach.calls.forEach((c, i) => { if (c.ok === null) return; n++; was += !!c.ok; const end = m.coach.calls[i + 1]?.t ?? 1e12, q = { k: c.k, t: c.t, said: c.k.length > 1 ? 1600 : 700 }; let r = null; for (let t = c.t; t < c.t + 9000 && !r; t += 33) { const x = judge(q, ev.filter((e) => e.t + 350 <= t && e.t < end), lb, t); if (x.ok !== null) r = { ...x, at: t - c.t }; } is += !!r?.ok; if (c.ok && !r?.ok) { lost++; console.log("  אבדה", m.app, c.k.join("+"), r); } if (!c.ok || r?.soft) console.log("  ", m.app, c.k.join("+"), r?.ok ? "נספרת עכשיו" + (r.soft ? " (נעילה: " + r.sub.map((s) => c.k[s.i] + "→" + s.got) + ")" : "") : "עדיין לא", ((r?.at ?? 0) / 1000).toFixed(1) + " שנ'", "ראיתי:", (r?.saw || []).map((h) => h.k).join(" ")); });
}
if (n) console.log(`סטים שמורים: ${n} קריאות. נתפסו ${was}, עכשיו ${is}, אבדו ${lost}`); if (lost) bad++;
console.log(bad ? `✗ ${bad} נכשלו` : "✓ המאמן תקין"); process.exit(bad ? 1 : 0);
