// ברכיים: הכלל שמצפצף בסט ההקלטה. node qa/knee_sim.mjs [תיקיית נתונים]
import fs from "fs"; import { KneeWatch, LEG } from "../knee.js"; import { rawFrames } from "../feedback.js";
let bad = 0; const ok = (c, t) => { if (!c) bad++; console.log(c ? "✅" : "❌", t); };
const body = (l, r) => { const w = Array(33).fill(0).map(() => ({ x: 0, y: 0, z: 0 })); w[11].y = w[12].y = -0.5; w[25].y = l * 0.5; w[26].y = r * 0.5; return w; };
function run(f, ms = 6000, fps = 33) { const K = [new KneeWatch(LEG.L), new KneeWatch(LEG.R)], n = [0, 0]; for (let t = 0; t < ms; t += fps) K.forEach((k, i) => k.update(body(...f(t)), t) && n[i]++); return n.join(); }
const lift = (t, top, dur = 600, every = 1200) => { const p = t % every; return 0.7 - (0.7 - top) * (p < dur ? Math.sin((Math.PI * p) / dur) : 0); };
ok(run((t) => [lift(t, 0), 0.7]) === "5,0", "5 ברכיים ברגל שמאל"); ok(run((t) => [0.7, lift(t, -0.2, 350, 1000)]) === "0,6", "6 ברכיים מהירות ברגל ימין"); ok(run((t) => [lift(t, 0, 600, 1200), 0.7], 6000, 66) === "5,0", "גם ב-15 פריימים בשנייה");
ok(run((t) => [lift(t, 0.1), lift(t, 0.1)]) === "0,0", "ירידה למטה בשתי הברכיים: לא נספר"); ok(run((t) => [lift(t, 0.45), 0.7]) === "0,0", "צעד: לא נספר");
if (process.argv[2]) for (const f of ["guided1_combo12_data_12-25_211513", "guided3_combo1234_data_12-25_211827", "guided1_free_data_12-25_221018", "guided2_combo123_data_12-25_181521"]) { const K = [new KneeWatch(LEG.L), new KneeWatch(LEG.R)]; let n = 0; for (const x of rawFrames(JSON.parse(fs.readFileSync(`${process.argv[2]}/${f}.json`)).raw)) for (const k of K) n += !!k.update(x.w, x.t); ok(n <= 1, `${f}: רק אגרופים, ${n} ברכיים`); }
process.exit(bad ? 1 : 0);
