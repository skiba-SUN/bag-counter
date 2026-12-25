// הרשת בדפדפן מול האימון, ואותו מבחן פריים-פריים כמו בטלפון. node qa/tcn_check.mjs <תיקיית נתונים> <probs.json> [out dets.json]
import fs from "fs";
import { MotionNet } from "../tcn.js";
import { TCN } from "../tcn_net.js";
import { loadFrames, gated } from "./lib.mjs";
import { ARM } from "../counters.js";
const [dir, pf, out] = process.argv.slice(2), P = JSON.parse(fs.readFileSync(pf, "utf8")), D = {}; let d = 0, n = 0, ms = 0, fr = 0;
for (const set of Object.keys(P)) {
  const m = JSON.parse(fs.readFileSync(`${dir}/${set}`, "utf8")), F = loadFrames(m).filter((f) => f.ph === "O" || f.ph === "E"); D[set] = [];
  for (const a of ["L", "R"]) {
    const net = new MotionNet(TCN, ARM[a][2]), q = P[set][a], got = new Map(), t0 = performance.now(), fw = net.forward.bind(net);
    net.forward = () => { const p = fw(); got.set(Math.round(net.x[Math.max(0, net.x.length - 8)].t), p); return p; };
    for (const f of F) for (const h of net.push(f.w, f.lm, f.t)) D[set].push([a, h.kind, Math.round(h.t)]);
    ms += performance.now() - t0; fr += F.length;
    q.g.forEach((g, i) => { const p = got.get(Math.round(g)); if (p && i > 60) { d += Math.abs(p[0] - q.P[i][0]); n++; } });
  }
}
console.log(`הפרש ממוצע מהאימון: ${(d / n).toFixed(4)} על ${n} נקודות · ${(ms / fr * 2).toFixed(2)} מ"ש לפריים לשתי הידיים`);
if (out) fs.writeFileSync(out, JSON.stringify(D));
