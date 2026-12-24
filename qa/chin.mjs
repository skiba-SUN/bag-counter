// מד הסנטר על כל הסטים המסומנים. node qa/chin.mjs <תיקיית נתונים> [out.json]
import fs from "fs";
import { ARM } from "../counters.js";
import { analyzeSet, rawFrames } from "../feedback.js";
import { analyzeChin, chinLines, ChinGauge } from "../chin.js";
import { labelled } from "./labels.mjs";
const out = [], T = {}, TOT = {};
for (const { set, m, hits, end } of labelled(process.argv[2])) {
  if (!hits.length) continue;
  const F = rawFrames(m.raw).filter((f) => f.t < end), H = [];
  for (const a of ["L", "R"]) { const h = hits.filter((x) => x.arm === a); if (!h.length) continue; const fb = analyzeSet(F, h.map((x) => x.t), ARM[a], m.video.w, m.video.h); fb.per.forEach((p) => H.push({ t: p.tp ?? p.t, t0: p.t0, t1: p.t1, kind: h.find((x) => x.t === p.t).kind })); }
  const c = analyzeChin(F, H, m.video.w, m.video.h); if (!c) continue;
  console.log(set.replace("_data_12", "").padEnd(34), chinLines(c).join(" | "));
  for (const x of c.per) TOT[x.kind] = (TOT[x.kind] || 0) + 1;
  for (const x of c.per) if (x.up != null) { out.push({ set, ...x }); (T[x.kind] ||= []).push(x); }
  const ch = m.guide?.calls.find((x) => x.chin); if (ch) { const g = new ChinGauge(), u = []; for (const f of rawFrames(m.raw)) { const v = g.update(f.w, f.lm, f.t, m.video.w, m.video.h); if (v != null && f.t > ch.t + 4600 && f.t < ch.until) u.push(v); } u.sort((a, b) => a - b); console.log("   הרמה מכוונת, מד חי: חציון", Math.round(u[u.length >> 1]) + "°", "מקסימום", Math.round(u.at(-1)) + "°"); }
}
for (const [k, X] of Object.entries(T)) { const u = X.map((x) => x.up).sort((a, b) => a - b); console.log(k.padEnd(9), X.length, 'מתוך', TOT[k], "עלייה 25/50/75/90/95%:", [0.25, 0.5, 0.75, 0.9, 0.95].map((p) => u[Math.floor(p * (u.length - 1))]).join("/"), "· תקין/קצת/גבוה", [0, 1, 2].map((l) => X.filter((x) => x.lv === l).length).join("/"), "· התחיל ב:", [0, 1, 2].map((l) => X.filter((x) => x.phase === l).length).join("/")); }
if (process.argv[3]) fs.writeFileSync(process.argv[3], JSON.stringify(out));
