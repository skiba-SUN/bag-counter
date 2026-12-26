// אימון משלי (plan.js) בלי מצלמה: רצפים ארוכים, מנוחה, נשימה באמצע, פספוסים והפסקה. node qa/plan_sim.mjs
import { ARM } from "../counters.js"; import { LEG } from "../knee.js"; import { READY, planParts, planHits, planTotal, sayStep, PlanRun, PLAN_TEXT } from "../plan.js"; import fs from "fs";
const clips = JSON.parse(fs.readFileSync(new URL("../audio/clips.json", import.meta.url), "utf8")); let bad = 0;
const ok = (c, t) => { if (!c) bad++; console.log(c ? "✅" : "❌", t); }, has = (k) => clips[k] && fs.existsSync(new URL(`../audio/${k}.mp3`, import.meta.url));
ok(Object.entries(PLAN_TEXT).every(([k, t]) => has(k) && clips[k] === t), "כל המשפטים מוקלטים, מילה במילה"); ok([...Array(20)].every((_, i) => has("n" + (i + 1) * 5)), "כל המספרים 5 עד 100 מוקלטים");
const base = Array(33).fill(0).map(() => ({ x: 0, y: 0, z: 0 }));
Object.assign(base, { 11: { x: .18, y: -.5, z: 0 }, 12: { x: -.18, y: -.5, z: 0 }, 13: { x: .2, y: -.25, z: -.05 }, 14: { x: -.2, y: -.25, z: -.05 }, 15: { x: .1, y: -.5, z: -.15 }, 16: { x: -.1, y: -.5, z: -.15 }, 23: { x: .1, y: 0, z: 0 }, 24: { x: -.1, y: 0, z: 0 } });
const armOf = (k) => (/knee|teep/.test(k) ? LEG : ARM)[["jab", "lhook", "lupper", "lknee", "lteep"].includes(k) ? "L" : "R"];
function run(part, { gapAt = -1, gap = 0, blind = () => false, pauseAt = -1, hide = false, as = (k) => k } = {}) {
  const said = [], L = { bell: 0, idle: 0, missed: 0, other: 0, ok: 0, mid: 0 }; let now = 0, q = [], next = 0, thrown = 0, paused = false;
  const g = new PlanRun(part, armOf, { say: (k) => { said.push(k); return 900; }, cue: (k) => { said.push("cue:" + k); return 700; }, seen: (o) => L[o ? "ok" : "mid"]++, bell: () => L.bell++, idle: () => { L.idle++; }, other: () => L.other++, missed: () => L.missed++ });
  g.begin(0);
  for (; !g.done && now < 600000 && !L.idle; now += 33) {
    const w = base.map((p) => ({ ...p })), c = g.cur; g.view;
    if (c && !q.length && now > next && (c.burst || c.combo)) { const ks = c.open ? [["jab"], ["cross", "lhook"]][thrown % 2] : c.combo || [c.k]; ks.forEach((k, i) => q.push({ k, arm: armOf(k)[2], t: now + 100 + i * 350, see: !blind(thrown) })); thrown++; next = now + 100 + ks.length * 350 + (c.combo ? 1300 : 700) + (thrown === gapAt ? gap : 0); }
    for (const x of q) if (now >= x.t && now < x.t + 400) { const f = Math.sin(Math.PI * (now - x.t) / 400); w[x.arm].y += .3 * f; w[x.arm].z -= .25 * f; }
    const due = q.filter((x) => !x.sent && now > x.t + 530); due.forEach((x) => (x.sent = true)); q = q.filter((x) => now < x.t + 600);
    if (!paused && pauseAt > 0 && thrown === pauseAt) { paused = true; q = []; next = now + 2500; g.resume(now); }
    g.update(w, now, true, false, (i) => !(hide && i === 16), false, due.filter((x) => x.see).map((x) => ({ arm: x.arm, t: x.t + 200, k: as(x.k) })));
  }
  return { g, said, L, sec: now / 1000, h: planHits(g) };
}
const P = (steps) => planParts({ steps }, (k) => k), S = (ks, n, rest = 0) => ({ ks, n, rest });
for (const p of READY.filter((p) => p.id !== "r4")) { const parts = planParts(p, (k) => k); let n = 0, all = true; for (const x of parts) { const r = run(x); all &&= r.g.done; n += r.h.done; } ok(all && n === planTotal(p), `${p.name}: ${n}/${planTotal(p)}`); }
let r = run(P([S(["jab"], 40)])[0]); ok(r.g.done && r.h.hits === 40 && r.L.ok === 40, `40 ג'בים ברצף: ${r.h.hits}`);
r = run(P([S(["jab", "cross"], 30)])[0]); ok(r.g.done && r.h.combos === 30 && r.h.hits === 60, `30 קומבינציות: ${r.h.combos}, ${r.h.hits} מכות`);
let q = P([S(["jab"], 10), S(["cross"], 10), S(["jab", "cross", "lhook", "rupper"], 5, 30), S(["jab"], 5)]); ok(q.length === 2 && q[0].list.length === 3, "בלי מנוחה: אותו חלק. עם מנוחה: חלק חדש");
r = run(q[0]); ok(r.g.done && r.h.hits === 40 && r.said.filter((x) => x.startsWith("pl:")).join() === "pl:1,pl:2", `שלושה שלבים ברצף: ${r.h.hits} מכות, כל שלב נאמר פעם אחת`);
r = run(P([S(["jab"], 20)])[0], { gapAt: 8, gap: 25000 }); ok(r.g.done && r.h.hits === 20 && r.said.filter((x) => x === "p_nag").length === 1, `עצר לנשום 25 שניות: לא מוותרים (${r.h.hits}/20), תזכורת אחת`);
r = run(P([S(["jab", "cross"], 10)])[0], { gapAt: 4, gap: 30000 }); ok(r.g.done && r.h.combos === 10, `נשימה באמצע קומבינציות: ${r.h.combos}/10`);
r = run(P([S(["jab"], 20)])[0], { gapAt: 8, gap: 90000 }); ok(r.L.idle === 1 && !r.g.done, "דקה בלי מכות: עוברים להפסקה");
r = run(P([S(["cross"], 10)])[0], { hide: true, blind: () => true }); ok(r.g.cur && r.L.idle === 1, "יד מוסתרת: השלב לא נזרק, עוברים להפסקה אחרי דקה");
r = run(P([S(["jab"], 20)])[0], { blind: (i) => i >= 5 && i < 9 }); ok(r.L.missed >= 1 && r.h.hits === 20, `4 פספוסים ברצף: מציעים זווית (${r.L.missed})`);
r = run(P([S(["jab"], 20)])[0]); ok(r.L.missed === 0, "בלי פספוסים: לא מציעים כלום");
r = run(P([S(["jab"], 20)])[0], { pauseAt: 7 }); ok(r.g.done && r.h.hits === 20 && r.said.includes("cue:jab"), `הפסקה ברצף: ${r.h.hits}/20, ואומרים שוב את המכה`);
r = run(P([S(["jab", "cross"], 10)])[0], { pauseAt: 4 }); ok(r.g.done && r.h.combos === 10 && r.said.includes("g_cmb_pl:0"), `הפסקה בקומבינציה: ${r.h.combos}/10, ואומרים אותה שוב`);
r = run(P([S(["jab"], 5)])[0], { as: () => "lhook" }); ok(r.L.other >= 5 && !r.g.done, "מכה אחרת: מראים מה זוהה ולא סופרים"); ok(sayStep(S(["jab"], 40)).join() === "n40,jab", "מה נאמר לפני שלב");
{ // הביקורת של 25.12: מכות עודפות אחרי רצף לא נספרות כקומבינציה, וההמשך אחרי הפסקה לא מתחיל מאפס
  const part = P([S(["jab"], 5), S(["jab", "cross"], 5)])[0], g = new PlanRun(part, armOf, { say: () => 1500, cue: () => 0, seen() {}, bell() {}, idle() {}, other() {}, missed() {} }); g.begin(0); let now = 0; const J = [...Array(8)].map((_, i) => 500 + i * 400);
  for (; now < 12000; now += 33) g.update(base, now, true, false, () => true, false, J.filter((t) => t + 330 <= now && t + 330 > now - 33).map((t) => ({ arm: 15, t, k: "jab" })));
  ok(planHits(g).singles === 5 && planHits(g).combos === 0, `3 ג'בים עודפים לפני קומבינציה: לא נספרים (${planHits(g).combos})`);
  g.cur.reps.push({ ok: true, hits: [] }, { ok: true, hits: [] }); g.resume(now); for (let i = 0; i < 90; i++) g.update(base, (now += 33), true, false, () => true, false, []); ok(g.cur?.combo && g.cur.n === 3 && g.view.done === 2, `אחרי הפסקה המסך ממשיך מ-${g.view.done}/5`);
}
{ // סיבובים לפי זמן
  const T = (ks, sec, rest = 0) => ({ ks, sec, rest }); let r = run(P([T([], 60)])[0]); ok(r.g.done && r.sec > 60 && r.sec < 62.5 && r.h.hits > 40 && r.h.combos === 0 && r.L.bell === 1 && r.said.includes("p_ten"), `סיבוב חופשי של דקה: ${r.sec.toFixed(1)} שנ׳, ${r.h.hits} מכות, פעמון, ו"עשר שניות"`);
  r = run(P([T(["jab"], 30)])[0]); ok(r.g.done && r.sec < 32.5 && r.h.hits > 15 && r.h.done === 0 && !r.said.includes("p_ten"), `חצי דקה ג'ב: ${r.h.hits}`);
  r = run(P([T(["jab", "cross"], 60), S(["jab"], 5)])[0]); ok(r.g.done && r.h.combos > 20 && r.h.singles === 5 && r.h.done === 5, `דקה קומבינציות ואז 5 ג'בים: ${r.h.combos} ו-${r.h.singles}`);
  r = run(P([T([], 60)])[0], { pauseAt: 8 }); ok(r.g.done && r.sec > 60 && r.sec < 64.5 && r.g.view.done === r.h.hits, `הפסקה באמצע סיבוב: השעון ממשיך (${r.sec.toFixed(1)}), והמכות נשמרות (${r.h.hits})`);
  ok(planTotal(READY.at(-1)) === 0 && planParts(READY.at(-1), (k) => k).length === 3 && sayStep(READY.at(-1).steps[0]).join() === "p_open,t180", "שלושה סיבובים: שלושה חלקים");
}
console.log(bad ? `❌ ${bad} נכשלו` : "✅ אימון משלי: הכל עבר"); process.exit(bad ? 1 : 0);
