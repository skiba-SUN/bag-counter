// הוק ואפרקט פריים-פריים, כמו בטלפון. כל סט נבדק במודל שלא ראה אותו. node qa/strike_eval.mjs <תיקיית נתונים> <folds.json> [--sets]
import fs from "fs";
import { ARM, CycleCounter, guardArm, vis } from "../counters.js";
import { BentCounter } from "../strike.js";
import { loadFrames, gated } from "./lib.mjs";
import { labelled } from "./labels.mjs";
const folds = JSON.parse(fs.readFileSync(process.argv[3], "utf8")), tot = {}, V = JSON.parse(process.env.BENT || "{}");
for (const { set, m, arm: main, hits: allHits, ignore, end } of labelled(process.argv[2])) for (const arm of new Set([main, ...allHits.map((h) => h.arm)])) for (const kind of ["hook", "upper"]) {
  if (!folds[set]) throw new Error("אין מודל שלא ראה את " + set + ": להריץ שוב strike_rows ו-strike_train");
  const hits = allHits.filter((h) => h.arm === arm), fr = [...gated(loadFrames(m).filter((f) => f.ph === "O" || f.ph === "E"), ARM[arm], m.video.w, m.video.h)].filter(((last) => ({ f }) => !process.env.HALF || (f.t - last >= 28 && ((last = f.t), true)))(-1e9)), line = []; // HALF=1: חצי מהפריימים, כמו טלפון ב-30 לשנייה
  for (const [nm, c] of [["4.9", new CycleCounter(ARM[arm], kind)], ["5.0", Object.assign(new BentCounter(ARM[arm], kind, {}, folds[set]), V)]]) {
    c.start(fr[0].f.t); const D = [];
    for (const { f, b } of fr) if (c.update(f.w, f.t, vis(f.lm, 27) > 0.5 && vis(f.lm, 28) > 0.5, guardArm(f.lm, ARM[arm][2], b.torso, m.video.w, m.video.h))) D.push(c.hitT);
    const T = hits.filter((h) => h.kind === kind), used = new Set(); let tp = 0, fp = 0;
    for (const t of D) { if (t > end || ignore.some(([x, y]) => t / 1000 >= x && t / 1000 <= y)) continue; const i = T.findIndex((h, i) => !used.has(i) && t >= h.a - 150 && t <= h.b + 150); if (i >= 0) { used.add(i); tp++; } else fp++; }
    const g = /^guided/.test(set) ? "מודרך" : "ישן", k = `${kind} ${g} ${nm}`; const own = T.length > hits.length / 2 ? `${kind} באותו סט (בחירת המכה באפליקציה) ${nm}` : `${kind} על סטים של מכות אחרות ${nm}`; for (const key of [own]) { const z = (tot[key] ||= [0, 0, 0]); z[0] += tp; z[1] += T.length; z[2] += fp; } const q = (tot[k] ||= [0, 0, 0]); q[0] += tp; q[1] += T.length; q[2] += fp; line.push(`${nm}: ${tp}/${T.length} +${fp}`);
  }
  if (process.argv.includes("--sets")) console.log(kind.padEnd(6), set.padEnd(44), line.join("   "));
}
for (const k of Object.keys(tot).sort()) console.log(k.padEnd(20), `נתפסו ${tot[k][0]}/${tot[k][1]} · מיותרות ${tot[k][2]}`);
