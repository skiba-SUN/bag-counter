// סימולציה של הסט המודרך בלי מצלמה: מתאמן מדומה שמגיב לקריאות. node qa/guide_sim.mjs
import { ARM } from "../counters.js";
import { GuideRun, program, TEXT, teachView } from "../guide.js";
import fs from "fs";
const clips = JSON.parse(fs.readFileSync(new URL("../audio/clips.json", import.meta.url), "utf8")); let bad = 0;
const ok = (c, t) => { if (!c) { bad++; console.log("❌", t); } };
for (const k in TEXT) ok(clips[k] === TEXT[k] && (fs.statSync(new URL(`../audio/${k}.mp3`, import.meta.url), { throwIfNoEntry: false })?.size || 0) > 2000, "קליפ חסר או ריק: " + k);
const base = Array(33).fill(0).map(() => ({ x: 0, y: 0, z: 0 }));
Object.assign(base, { 11: { x: .18, y: -.5, z: 0 }, 12: { x: -.18, y: -.5, z: 0 }, 13: { x: .2, y: -.25, z: -.05 }, 14: { x: -.2, y: -.25, z: -.05 }, 15: { x: .1, y: -.5, z: -.15 }, 16: { x: -.1, y: -.5, z: -.15 }, 23: { x: .1, y: 0, z: 0 }, 24: { x: -.1, y: 0, z: 0 } });
const armOf = (k) => ARM[["jab", "lhook", "lupper"].includes(k) ? "L" : "R"];
function run(part, { react = () => 1300, guard = () => true, net = true, as = (k) => k, blind = false, mute = false, cutAt = null, cut2 = null, drop = 0 } = {}) {
  let face = 0, now = 0, hit = null, n = 0, act = null, cq = [], cNext = 0; const said = [], names = [], beeps = [], g = new GuideRun(part, armOf, { say: (k) => { said.push(k); return 1500; }, cue: (k) => { names.push([k, now]); return 700; }, seen: (o) => beeps.push(o) });
  g.begin(0);
  for (; !g.done && now < 400000; now += 33) {
    const w = base.map((p) => ({ ...p })); for (const p of [w[15], w[16]]) { p.x += (Math.random() - .5) * .02; p.y += (Math.random() - .5) * .02; }
    if (cutAt && !g.wasCut && cutAt(g)) { g.wasCut = true; hit = act = null; g.resume(now); } else if (g.wasCut && cut2 && !g.wasCut2 && cut2(g)) { g.wasCut2 = true; hit = act = null; g.resume(now); } // הפסקה והמשך: השעון עמד, אז הזמן לא קפץ
    const c = g.cur; if (c?.k && c !== act) { act = c; const d = react(n++); hit = d == null ? null : { t: now + d, w: armOf(c.k)[2], k: c.k }; } else if (c?.burst && hit && now > hit.t + 900) { const d = react(n++); hit = d == null ? hit : { t: now + 100, w: hit.w, k: hit.k }; } // ברצף: ממשיך בקצב שלו, בלי שקוראים לו
    if (hit && now >= hit.t && now < hit.t + 400) { const f = Math.sin(Math.PI * (now - hit.t) / 400); w[hit.w].y += .3 * f; w[hit.w].z -= .25 * f; }
    const F = g.cur?.face ?? face; face = F; const q = ((F || 0) * Math.PI) / 180, turned = w.map((p) => ({ x: p.x * Math.cos(q) - p.z * Math.sin(q), y: p.y, z: p.z * Math.cos(q) + p.x * -Math.sin(q) })); // המתאמן מסתובב לזווית שביקשו
    if (c?.combo && !cq.length && now > cNext) { c.combo.slice(0, drop || 9).forEach((k, i) => cq.push({ arm: armOf(k)[2], t: now + 200 + i * 350, k: as(k) })); cNext = now + 200 + c.combo.length * 350 + 1500; } // קומבינציה כל שנייה וחצי
    const due = cq.filter((x) => now > x.t + 300); cq = cq.filter((x) => now <= x.t + 300);
    const nh = due.length ? due : net && hit && !hit.sent && now > hit.t + 500 ? [{ arm: hit.w, t: hit.t + 200, k: as(hit.k) }] : []; if (nh.length && hit) hit.sent = true; // כמו הרשת בטלפון: המכה מדווחת 0.3 שנ׳ אחרי השיא
    g.update(turned, now, guard(now), false, () => true, false, net ? (mute ? [] : blind ? nh.filter((h) => !/elbow/.test(h.k)) : nh) : null);
  }
  // חוקי הקול של עדן: שם מכה נאמר רק כשהיא שונה מהקודמת, ובאותה מכה ברצף רק צפצופים
  { const S = part.steps.filter((x) => x.rep); if (S.some((x, i) => i && x.rep === S[i - 1].rep) && part.name === "teep_mix") { bad++; console.log("❌", "תחלופה: אותה קריאה פעמיים ברצף, השנייה לא תיאמר"); } }
  const seq = g.log.filter((c) => c.k || (c.do && !c.do.startsWith("fast:")) || String(c.say).startsWith("name:")).map((c) => c.k || (c.do ? "" : c.say.slice(5))), want = seq.filter((k, i) => k && k !== seq[i - 1]).length, // תנועת ביניים ("רגל להגנה") מפסיקה את הרצף, ומותר לומר שוב את השם
    again = said.filter((x) => x === "g_again").length, bursts = new Set(part.steps.filter((x, i) => x.burst && part.steps[i - 1]?.name !== x.burst).map((x) => x.burst)).size; // רצף שהשם שלו נאמר בפתיחת החלק ולא לפניו
  if (!cutAt) ok(names.length <= want + again - bursts || names.length === 0, `${part.name}: שם של מכה נאמר ${names.length} פעמים, מותר ${want + again - bursts}`);
  return { g, said, names, beeps, sec: now / 1000, m: g.meta(0) };
}
for (const test of ["angles", "fast", "none", "chin", "go", "combo", "knee", "kneemix", "teep", "jteep", "legs", "low", "flow", "down", "elbow", "body", "uppers"]) program(["rear", "lead"], test).forEach((p) => { const r = run(p, { face: true }), fc = r.m.calls.filter((c) => c.face != null); ok(fc.length === p.steps.filter((s) => s.face != null).length && fc.every((c) => c.ok && Math.abs(c.yaw - c.face) < 22), `${p.name}: לא חיכה לזווית ${JSON.stringify(fc)}`); ok(r.g.done && r.g.ok === r.g.total, `${p.name}: ${r.g.ok}/${r.g.total}`); console.log(p.name.padEnd(12), `${r.g.ok}/${r.g.total}`, r.sec.toFixed(0) + " שנ׳", r.said.join(" ")); });
for (const sides of [["rear", "lead"], ["rear"], ["lead"]]) {
  const P = program(sides); ok(P.length === sides.length * 3, "מספר חלקים"); ok(P.flatMap((p) => p.steps).filter((s) => s.chin).length === 1, "סנטר פעם אחת");
  P.forEach((p) => { const r = run(p); ok(r.g.done && r.g.ok === 12 && r.beeps.filter((x) => x === true).length === 12, `${p.name}: ${r.g.ok}/12`); if (!p.mix) ok(!r.names.length && r.sec < 35, `${p.name}: אותה מכה, אסור לחזור על השם (${r.names.length}) ואסור לעכב (${r.sec})`); console.log(p.name.padEnd(10), `${r.g.ok}/12`, r.sec.toFixed(0) + " שנ׳", r.said.join(" ")); });
}
{ const [p] = program([], "guest"), a = run(p), say = a.said.filter((x) => /^gs_(ok|on)/.test(x)); // 31.12 מסלול אורח
  ok(a.g.done && say.length === 7 && say.every((x) => /ok/.test(x)), "אורח שעושה הכול נכון מקבל אישור על כל דבר: " + say); ok(a.sec > 60 && a.sec < 200, "לא ארוך ולא קצר מדי: " + a.sec);
  const b = run(p, { react: () => null, as: () => "rupper" }); ok(b.g.done && b.said.filter((x) => x === "gs_on").length === 7 && !b.said.some((x) => /^gs_ok/.test(x)), "אורח שלא מצליח: לא משקרים לו, ולא נתקעים"); ok(b.beeps.includes(false), "מכה אחרת: צפצוף נמוך"); const seen = new Set(); run(p, { guard: () => true, cutAt: (g) => { const v = teachView(g); seen.add(v.good ? "יפה" : v.ks.join() + v.n + "/" + v.of); return false; } }); ok(["jab0/3", "jab2/3", "יפה", "jab,cross,rknee1/3", "rknee7/8"].every((x) => seen.has(x)) && ![...seen].some((x) => /undefined|NaN/.test(x)), "המסך של האורח: המכה והספירה: " + [...seen].join(" ")); console.log("מסלול אורח", a.sec, "שניות, בלי הצלחה", b.sec); }
{ const { side, project } = await import("../turn.js"); // הדמות: כמו במראה. כתף שמאל למצלמה = הפנים לימין המסך
  ok(side(45, 0, true) === 1 && side(-45, 0, true) === -1 && side(45, 0, false) === -1 && side(45, 40, true) === 0, "חץ לצד הנכון"); const p = project({ sh: [0.2, 1, 0], nose: [0, 1, 1] }, 45, true); ok(p.sh[0] < 0 && p.sh[2] > 0 && p.nose[0] > 0, "כתף שמאל קרובה, בצד שמאל של המסך"); }
{ const P = program([], "combo"), a = run(P[0], { face: true }), i = a.said.indexOf("g_f_ok"), firstHit = a.g.log.find((c) => c.combo).t; // 31.12: "אמרת קדימה ואז נתת הערות". "צא" רק ממש לפני שזורקים, והסבר הקומבינציה פעם אחת
  ok(a.said.filter((x) => x === "g_cmb_12").length === 1 && a.said.filter((x) => x === "g_f_ok").length === 1 && a.said.includes("g_go") && i > a.said.indexOf("g_cmb_12"), "הסבר פעם אחת, ו'צא' רק לפני זריקה: " + a.said); ok(firstHit < 8000, "מתחילים לזרוק מהר: " + firstHit); }
{ // 31.12 (עדן): הסבר מינימלי אחרי שכבר הוסבר, זורק בזמן ההסבר = נספר, ועומד = מסבירים שוב
  const told = new Map(), said = [], go = (p, lead, hitsAt, ms = 90000) => { const s = [], g = new GuideRun(p, armOf, { say: (k) => { s.push([k, Math.round(now)]); return 3000; }, cue: () => 500, seen() {}, hush: () => s.push(["hush", Math.round(now)]), told }); let now = 0; g.lead(lead); g.begin(0, 150); const H = hitsAt(g); for (; now < ms && !g.done; now += 33) { const q = ((g.cur?.face ?? go.face ?? 0) * Math.PI) / 180; if (g.cur?.face != null) go.face = g.cur.face; g.update(base.map((p) => ({ x: p.x * Math.cos(q) - p.z * Math.sin(q), y: p.y, z: p.z * Math.cos(q) - p.x * Math.sin(q) })), now, true, false, () => true, false, H(now)); } return { s, g, keys: s.map((x) => x[0]) }; };
  const throws = (from, gap = 2600) => (g) => { let q = [], nx = from; return (now) => { if (now > nx) { const c = g.cur?.combo || g.p.steps.slice(Math.max(0, g.i)).find((x) => x.combo)?.combo || []; q = c.map((k, i) => ({ arm: armOf(k)[2], t: now + i * 300, k })); nx = now + gap; } const out = q.filter((h) => now > h.t + 300); q = q.filter((h) => now <= h.t + 300); return out; }; };
  const P = program([], "combo"), a = go(P[0], ["g_intro", "g_in_cmb"], throws(25000)), b = go(P[1], ["g_next_cmb"], throws(1e9), 60000), again = go(P[1], ["g_next_cmb"], throws(100));
  ok(a.keys.includes("g_f_left") && a.keys.includes("g_f_ok") && a.keys.includes("g_go"), "פעם ראשונה: הסבר מלא: " + a.keys); ok(b.keys.includes("g_fs_front") && !b.keys.includes("g_intro") && !b.keys.includes("g_f_ok"), "חלק שני: זווית במילה: " + b.keys.slice(0, 6));
  ok(b.keys.filter((x) => x === "g_cmb_123").length >= 2, "עומד ולא זורק: מסביר שוב את הקומבינציה"); ok(!again.keys.includes("g_next_cmb") && again.keys[0] !== "g_cmb_123" && again.keys.includes("hush") && again.g.ok === 15, `כבר זורק: שותקים, והכול נספר (${again.g.ok}/15): ` + again.keys.slice(0, 8)); }
const p0 = program(["rear"])[2]; // מתחלפות
let r = run(p0, { react: (n) => (n === 2 ? null : 1300) }); ok(r.g.ok === 12 && r.m.calls.filter((c) => c.try === 2).length === 1, "פספוס אחד: חוזרים על הקריאה"); console.log("פספוס אחד", r.g.ok, r.sec);
r = run(p0, { react: () => null }); ok(r.g.done && r.g.ok === 0 && r.g.n === 12, "לא זורק בכלל: מגיע לסוף"); console.log("לא זורק", r.g.n, r.sec);
r = run(p0, { guard: () => false }); ok(r.g.done && r.g.ok === 12 && r.sec < 60, "גארד לא מזוהה: לא מעכבים"); console.log("בלי גארד", r.g.ok, r.sec);
r = run(program(["rear"])[0], { react: () => null }); ok(r.g.done && r.sec < 60, "רצף בלי מכות: לא נתקעים"); console.log("רצף בלי מכות", r.g.n, r.sec);
r = run(p0, { net: false }); ok(r.g.ok === 12, "בלי רשת: לפי תנועה"); 
r = run(p0, { as: () => "cross" }); ok(r.g.done && r.g.ok === 4 && r.beeps.filter((x) => x === false).length === 8, `מכה לא נכונה: צפצוף נמוך (${r.g.ok})`);
r = run(program(["lead"], "go")[0], { react: () => -350 }); ok(r.g.done && r.g.ok === 0, `יציאה לפני "צא" לא נחשבת (${r.g.ok})`);
r = run(program(["rear"], "go")[0], { react: () => 400 }); ok(r.g.ok === 18 && r.g.rt.every((x) => x > 500 && x < 700), "זמן תגובה: " + r.g.rt.slice(0, 3));
r = run(program([], "combo")[1], { as: (k) => (k === "cross" ? "rhook" : k) }); ok(r.g.done && r.g.n === 15 && r.g.ok === 0 && r.beeps.filter((x) => x === false).length === 15 && !r.beeps.includes(true), "קומבינציה שלא זוהתה במלואה: נספרת בצפצוף אמצעי, לא נתקעים");
ok(run(program([], "combo")[0], {}).said.filter((x) => x === "g_cmb_12").length === 1, "שם הקומבינציה נאמר פעם אחת");
r = run(program([], "combo")[2], { cutAt: (g) => g.cur?.combo && g.cur.reps.length === 2 && g.i > 3 }); ok(r.g.done && r.g.n === 15 && r.g.ok === 15 && r.m.calls.filter((c) => c.face != null).length === 4, `הפסקה בקומבינציה: ${r.g.ok}/15, ומבקשים שוב את הזווית`);
ok(r.said.filter((x) => x === "g_cmb_1234").length === 2, "אחרי הפסקה מזכירים את הקומבינציה");
r = run(program([], "combo")[1], { drop: 1 }); ok(r.g.done && r.sec < 120, `רואים רק מכה אחת מכל שלוש: לא נתקעים (${r.sec})`);
r = run(program(["rear"], "angles")[1], { cutAt: (g) => g.cur?.k && g.n === 2, cut2: (g) => g.cur?.again }); ok(r.g.done && r.g.ok === 6 && r.g.n === 6, `שתי הפסקות ברצף: ${r.g.ok}/6 ${r.g.n}`);
{ // P487 ראש או בטן: הרשת לא מכירה ג'ב לבטן. מכה שנקראה אחרת, או שלא נראתה, נספרת פעם אחת, וכל רצף שומר לאן ביקשנו
  const [B] = program([], "body");
  for (const [o, t] of [[{}, "רגיל"], [{ as: () => "upper" }, "נקרא אחרת"], [{ net: true, drop: 0, as: () => null, mute: true }, "לא נראה"]]) { const r = run(B, o), c = r.m.calls.filter((x) => x.burst); ok(r.g.done && r.g.ok === 48 && r.g.n === 48, `ראש או בטן, ${t}: ${r.g.ok}/48 ${r.g.n}`); ok(c.filter((x) => x.tag === "body").length === 6 && c.filter((x) => x.tag === "head").length === 6, "ראש או בטן: התווית נשמרת"); }
}
for (const p of program([], "uppers")) for (const o of [{}, { as: (k) => k.replace("upper", "hook") }, { mute: true, as: () => null }]) { const r = run(p, o); ok(r.g.done && r.g.ok === 16 && r.g.n === 16, `${p.name}: ${r.g.ok}/16 ${r.g.n}`); console.log(p.name, r.g.ok + "/16", r.sec.toFixed(0) + " שנ׳"); } // P486: גם אפרקט שנקרא הוק או לא נראה
{ // 8.3 מרפקים: הרשת קוראת להם הוק או אפרקט, או לא רואה אותם. בשני המקרים כל מרפק נספר פעם אחת
  const E = program([], "elbow"), hk = (k) => k.replace("upelbow", "upper").replace("elbow", "hook");
  E.filter((p) => p.name !== "elbow_none").forEach((p) => { const r = run(p, { as: hk }); ok(r.g.done && r.g.ok === r.g.total && r.g.n === r.g.total, `${p.name}, מרפק שנקרא הוק: ${r.g.ok}/${r.g.total}, ${r.g.n}`); });
  E.slice(0, 3).forEach((p) => { const r = run(p, { blind: true }); ok(r.g.done && r.g.ok === r.g.total && r.g.n === r.g.total, `${p.name}, מרפק שהרשת לא רואה: ${r.g.ok}/${r.g.total}, ${r.g.n}`); });
  const r = run(E[2], { as: (k) => (k === "rhook" ? "cross" : k) }); ok(r.g.done && r.g.ok === 21, `הוק שנקרא קרוס בתחנת המרפקים עדיין נרשם כטעות: ${r.g.ok}`);
}
{ // 6.7: מה נספר ומה לא. c.t = 2000, הקומבינציה ג'ב-קרוס-הוק
  const A = { jab: 15, cross: 16, lhook: 15, rhook: 16, lupper: 15 }, go = (early, late) => { const b = [], g = new GuideRun(program([], "combo")[1], armOf, { say: () => 100, cue: () => 0, seen: (o) => b.push(o) }), H = (l) => l.map(([k, t]) => ({ arm: A[k], k, t })); g.i = g.p.steps.findIndex((s) => s.combo) - 1; g.at = 2000; g.update(base, 1990, true, false, () => true, false, H(early)); g.update(base, 2000, true, false, () => true, false, []); for (let t = 2033; t < 6000; t += 33) g.update(base, t, true, false, () => true, false, H(late.filter(([, x]) => x + 330 <= t && x + 330 > t - 33))); return [g.n, g.ok, b.length].join(); };
  ok(go([["jab", 700], ["cross", 1100], ["lhook", 1500]], []) === "1,1,1", "קומבינציה שלמה בזמן שהקול מסיים לדבר: נספרת");
  ok(go([["jab", 1600]], [["cross", 2100], ["lhook", 2500]]) === "1,1,1", "התחילה לפני הזמן ונגמרה אחריו: נספרת כאחת");
  ok(go([], [["jab", 1900], ["cross", 2300]]) === "1,0,1", "התחילה רגע לפני הזמן ונתפסה חלקית: נספרת בצפצוף אמצעי");
  ok(go([["jab", 700], ["cross", 1100]], []) === "0,0,0", "תנועה חלקית לפני הזמן: לא נספרת");
  ok(go([], [["rhook", 2500], ["lupper", 2900]]) === "0,0,0", "תנועות שלא שייכות לקומבינציה: לא נספרות");
  ok(go([], [["rhook", 2500], ["lupper", 2900], ["rhook", 3300]]) === "1,0,1", "קומבינציה שלמה שכל הסוגים בה שגויים: נספרת בצפצוף אמצעי");
}
r = run(program([], "combo")[0], { net: false }); ok(r.g.done, "קומבינציה שאף מכה בה לא זוהתה: לא נתקעים");
// הפסקה באמצע (עדן 25.12): ממשיכים מאותה נקודה, בלי לאבד ובלי לספור פעמיים, ואומרים שוב את שם המכה
for (const [name, part, cut] of [["רצף", program(["rear"])[0], (g) => g.cur?.burst && g.cur.hits.length === 3], ["צא", program(["rear"], "go")[0], (g) => g.cur?.go && g.n === 7], ["בין קריאות", program(["rear"], "go")[0], (g) => !g.cur && g.n === 7], ["מתחלפות", p0, (g) => g.cur?.rep !== undefined || (g.cur?.k && g.n === 5)], ["זווית", program(["rear"], "angles")[1], (g) => g.cur?.k && g.n === 2], ["בלי מכות", program(["rear"], "none")[0], (g) => g.i === 2 && g.cur?.do]]) {
  r = run(part, { cutAt: cut }); const done = r.m.calls.filter((c) => c.k && !c.cut).length + r.m.calls.filter((c) => c.burst).reduce((n, c) => n + c.hits.length, 0);
  ok(r.g.wasCut && r.g.done && r.g.ok === r.g.total && r.g.n === r.g.total && done === r.g.total, `הפסקה ב${name}: ${r.g.ok}/${r.g.total} · נרשמו ${done}`); if (r.g.total) ok(name === "זווית" || r.names.length > 0, `הפסקה ב${name}: שם המכה נאמר שוב`); if (name === "זווית") ok(r.m.calls.filter((c) => c.face != null).length === 2, "הפסקה בזווית: מבקשים שוב את הזווית"); console.log("הפסקה ב" + name, `${r.g.ok}/${r.g.total}`, r.sec.toFixed(0) + " שנ׳");
}
console.log(bad ? `❌ ${bad} כשלים` : "✅ הכל עבר"); process.exit(bad ? 1 : 0);
