// כל תנועה בכל סט מסומן -> שורת מדדים + תווית, לאימון המסווג. node qa/strike_rows.mjs <תיקיית נתונים> <rows.json>
import fs from "fs";
import { ARM, vis } from "../counters.js";
import { StanceWatch, features } from "../strike.js";
import { loadFrames, gated } from "./lib.mjs";
import { labelled } from "./labels.mjs";
const dir = process.argv[2], rows = [], n = {}, done = new Set();
for (const { set, m, hits, ignore, end } of labelled(dir)) for (const a of ["L", "R"]) {
  if (done.has(set + a)) continue; done.add(set + a);
  const w = new StanceWatch(ARM[a]), S = [], used = new Map();
  for (const { f } of gated(loadFrames(m).filter((f) => f.ph === "O" || f.ph === "E"), ARM[a], m.video.w, m.video.h)) { const s = w.update(f.w, f.t, vis(f.lm, 27) > 0.5 && vis(f.lm, 28) > 0.5); if (s) S.push(s); }
  for (const h of hits.filter((h) => h.arm === a)) { const c = S.map((s, i) => [i, s]).filter(([i, s]) => !used.has(i) && (h.call ? s.t0 > h.a && s.t0 < h.b : h.t >= s.t0 - 300 && h.t <= s.F.at(-1).t + 300)).sort((x, y) => y[1].max - x[1].max)[0]; if (c) used.set(c[0], h.kind); }
  S.forEach((s, i) => { const t = s.F.reduce((x, y) => (y.d > x.d ? y : x)).t; if (t > end || ignore.some(([x, y]) => t / 1000 >= x && t / 1000 <= y)) return; const lab = used.get(i) || "none"; n[lab] = (n[lab] || 0) + 1; rows.push({ set, arm: a, lab, t, t0: s.t0, t1: s.F.at(-1).t, x: features(s) }); });
}
console.log(rows.length, n); fs.writeFileSync(process.argv[3], JSON.stringify(rows));
