// ברכיים: הכלל על גוף מדומה. node qa/knee_sim.mjs · על ההקלטות: qa/knee_eval.mjs
import { Knees, LEG } from "../knee.js";
let bad = 0; const ok = (c, t) => { if (!c) bad++; console.log(c ? "✅" : "❌", t); };
const body = (l, r, lean = 0.05) => { const w = Array(33).fill(0).map(() => ({ x: 0, y: 0, z: 0 })); w[23].x = 0.1; w[24].x = -0.1; w[0].z = -0.1; w[11].z = w[12].z = lean * 0.5; w[11].y = w[12].y = -0.5; w[25].y = l * 0.5; w[26].y = r * 0.5; return w; };
function run(f, ms = 6000, fps = 33) { const K = new Knees(), n = { L: 0, R: 0 }; for (let t = 0; t < ms; t += fps) { const e = K.update(body(...f(t)), t); if (e && !e.check) n[e.side]++; } return [n.L, n.R].join(); }
const lift = (t, top, dur = 600, every = 1200) => { const p = t % every; return 0.7 - (0.7 - top) * (p < dur ? Math.sin((Math.PI * p) / dur) : 0); };
ok(run((t) => [lift(t, 0), 0.7]) === "5,0", "5 ברכיים ברגל שמאל"); ok(run((t) => [0.7, lift(t, -0.2, 350, 1000)]) === "0,6", "6 ברכיים מהירות ברגל ימין"); ok(run((t) => [lift(t, 0, 600, 1200), 0.7], 6000, 66) === "5,0", "גם ב-15 פריימים בשנייה");
ok(run((t) => [lift(t, 0.1), lift(t, 0.1)]) === "0,0", "ירידה למטה בשתי הברכיים: לא נספר"); ok(run((t) => [lift(t, 0.45), 0.7]) === "0,0", "צעד: לא נספר");
ok(run((t) => [lift(t, -0.3), 0.7, 0.05]) === "5,0", "ברך גבוהה מאוד, הגו כמעט זקוף: ברך"); { const K = new Knees(); let n = 0; for (let t = 0; t < 6000; t += 33) { const v = lift(t, 0); if (t % 1200 > 330 && t % 1200 < 480 && v > 0.28) K.hide(); if (K.update(body(v, 0.7), t)) n++; } ok(n === 5, "הברך מוסתרת לרגע אחרי השיא: לא נעלמת " + n); }
ok(run((t) => [lift(t, -0.35), 0.7, -0.15]) === "0,0", "הגנה ברגל (גבוה, הגו קדימה): לא ברך"); ok(run((t) => [lift(t, 0), lift(t + 600, 0)]) === "5,5" || run((t) => [lift(t, 0), lift(t + 600, 0)]).split(",").every((x) => x >= 4), "ברכיים לסירוגין: " + run((t) => [lift(t, 0), lift(t + 600, 0)]));
process.exit(bad ? 1 : 0);
