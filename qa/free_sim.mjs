// סימולציה של "קומבינציה חופשית" בלי מצלמה ובלי קול. node qa/free_sim.mjs
import { FreeRun, freePart, FREE_TEXT } from "../free.js"; import fs from "fs";
const clips = JSON.parse(fs.readFileSync(new URL("../audio/clips.json", import.meta.url), "utf8")); let bad = 0; const ok = (c, t) => { if (!c) { bad++; console.log("❌", t); } };
for (const k in FREE_TEXT) ok(clips[k] === FREE_TEXT[k] && fs.existsSync(new URL(`../audio/${k}.mp3`, import.meta.url)), "קליפ חסר: " + k);
const W = Array(33).fill(0).map((_, i) => ({ x: i === 23 ? 0.1 : -0.1, y: 0, z: 0 })), ARM = { jab: 15, cross: 16, lhook: 15, rupper: 16, rhook: 16, lupper: 15 };
// throws(round, size) = המכות שהרשת "זיהתה" אחרי "צא". answers = תשובות לפי הסדר (yes / no / again / new)
function run({ throws, answers, max = 400000, stopAt = null, pauseAt = null }) {
  const said = [], menus = [], seen = []; let m = null, now = 0, q = [], go = 0, part = 0, prev = null, all = [], paused = false;
  const mk = () => new FreeRun(freePart(), { prev, rnd: () => 0.3, name: (k) => k, seen: (x) => seen.push(x), menu: (x) => { m = x; if (x) menus.push([x.kind, x.sub, now]); }, say: (ks) => { said.push(...ks.map((k) => [k, now])); if (ks[0] === "g_go") { throws(go++, r.size, r).forEach((k, i) => q.push({ k, arm: ARM[k], t: now + 500 + i * 400 })); } return ks.length * 500; } });
  let r = mk(); r.begin(0); const A = [...answers];
  for (; now < max && (A.length || m); now += 33) {
    if (pauseAt && !paused && pauseAt(r)) { paused = true; q = []; r.resume(now); }
    const due = q.filter((x) => now > x.t + 330); q = q.filter((x) => now <= x.t + 330); r.update(W, now, true, false, () => true, false, due);
    if (m && now > menus.at(-1)[2] + 1500) { if (!A.length) break; r.answer(A.shift(), now); }
    if (r.done) { all.push(r); prev = r; part++; r = mk(); r.begin(now); }
  }
  all.push(r); return { r, all, said, menus, seen, part, meta: all.flatMap((x) => x.meta(0).calls), keys: said.map((x) => x[0]), now };
}
const mix = ["jab", "cross", "lhook", "rupper", "jab"];
let x = run({ throws: (i, n) => mix.slice(0, n), answers: ["yes", "new", "yes", "new", "yes", "new", "yes", "new"] });
ok([...new Set(x.meta.map((c) => c.free.n))].sort().join() === "2,3,4,5", "ארבעת הגדלים, 2 עד 5, לפני שחוזרים: " + x.meta.map((c) => c.free.n)); ok(x.meta.slice(0, 4).every((c) => c.ok && c.combo.length === c.free.n && c.reps[0].hits.length === c.free.n), "קומבינציה שאושרה נרשמת עם המכות שלה");
{ const g = x.said.find((s) => s[0] === "g_go")[1], n = x.said.find((s) => /fr_n/.test(s[0]))[1] + 500; ok(g - n > 1900 && g - n < 2200, `2 שניות לחשוב אחרי ההוראה (${g - n})`); }
ok(x.keys.slice(2, 2 + 1)[0] === "fr_saw" && x.keys[3] === "jab", "מקריא מה זיהה: " + x.keys.slice(0, 8));
x = run({ throws: (i, n) => mix.slice(0, n), answers: ["yes", "again", "new", "yes", "new"] }); ok(x.keys.includes("fr_same") && x.keys.includes("fr_ok_again") && x.meta[1].free.cid === x.meta[0].free.cid && x.meta[1].ok && x.menus.filter((q) => q[0] === "right").length === 2, "קומבינציה מוכרת שזוהתה שוב: לא שואלים אם נכון");
x = run({ throws: (i, n) => (i ? mix.slice(0, n) : ["jab"]), answers: ["no", "again", "yes", "new"] }); ok(x.meta[0].free.verdict === false && !x.meta[0].combo && x.meta[1].ok && x.meta[0].free.cid === x.meta[1].free.cid && x.meta[0].free.n === x.meta[1].free.n, "לא נכון, ואז אותה קומבינציה: אותו מזהה"); ok(x.r.sum().of === 2 && x.r.sum().ok === 1, "סיכום 1 מתוך 2");
x = run({ throws: () => [], answers: ["again", "new"] }); ok(x.keys.includes("fr_none") && x.menus.every((q) => q[0] === "next"), "לא זוהה כלום: ישר לשאלה אם לנסות שוב");
x = run({ throws: (i, n) => mix.slice(0, n), answers: Array(60).fill(0).map((_, i) => (i % 2 ? "new" : "yes")) }); ok(x.part >= 1 && x.all.slice(0, -1).every((r) => r.log.at(-1).end - r.t0 < 180000) && new Set(x.meta.map((c) => c.free.cid)).size === x.meta.length, "אימון ארוך: נשמר בחלקים של עד 3 דקות, וממשיך");
x = run({ throws: (i, n) => mix.slice(0, n), answers: ["yes", "new", "yes", "new"], pauseAt: (r) => r.st === "go" && r.log.length === 2 }); ok(x.meta[1].cut && x.meta[1].free.verdict == null && x.meta[2].free.n === x.meta[1].free.n && x.r.n === 2, "הפסקה באמצע סיבוב: לא נספר, וקוראים אותו שוב");
{ let n = 0; x = run({ throws: () => (n++, []), answers: ["new"], max: 30000 }); const r = new FreeRun(freePart(), { say: () => 100, menu: () => {}, seen: () => {}, name: (k) => k }); r.begin(0); for (let t = 0; t < 2500; t += 33) r.update(W, t, true, false, null, false, [{ k: "jab", arm: 15, t: t - 330 }]); ok(!r.log[0]?.saw.length, "מכות לפני 'צא' לא נספרות"); }
{ let idle = 0; const r = new FreeRun(freePart(), { say: () => 100, menu: () => {}, seen: () => {}, name: (k) => k, idle: () => idle++ }); r.begin(0); for (let t = 0; t < 80000; t += 33) r.update(W, t, true, false, null, false, []); ok(idle === 1, "דקה בלי תשובה: עוצרים פעם אחת " + idle); r.resume(80000); for (let t = 80000; t < 86000; t += 33) r.update(W, t, true, false, null, false, []); ok(r.st !== "menu" && r.cur, "אחרי העצירה ממשיכים לקומבינציה הבאה"); }
console.log(bad ? `❌ ${bad} כשלים` : "✅ קומבינציה חופשית: הכל עבר"); process.exit(bad ? 1 : 0);
