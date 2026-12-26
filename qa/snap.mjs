// כמה מוקדם נשמעת החבטה, וכמה צלילים יוצאים בלי מכה. node qa/snap.mjs <קובץ נתונים או תיקייה> ...
import fs from "fs"; import { rawFrames } from "../feedback.js"; import { MotionNet } from "../tcn.js"; import { TCN } from "../tcn_net.js"; import { Snap } from "../snap.js";
const files = process.argv.slice(2).flatMap((p) => (fs.statSync(p).isDirectory() ? fs.readdirSync(p).filter((f) => /_data_.*json$/.test(f)).map((f) => p + "/" + f) : [p])); let G = 0, N = 0, E = 0; const L = [];
for (const f of files) {
  const F = rawFrames(JSON.parse(fs.readFileSync(f, "utf8")).raw); let g = 0, n = 0, e = 0;
  for (const id of [15, 16]) { const M = new MotionNet(TCN, id), S = new Snap(), T = [], H = []; for (const x of F) { for (const h of M.push(x.w, x.lm, x.t)) H.push({ t: h.t, at: x.t }); if (S.push(M.P, x.t)) T.push(x.t); } const used = new Set(); for (const h of H) { n++; const j = T.findIndex((t, i) => !used.has(i) && t > h.t - 150 && t <= h.at); if (j >= 0) { used.add(j); g++; L.push(T[j] - h.t); } } e += T.length - used.size; }
  G += g; N += n; E += e; console.log(f.split(/[\\/]/).at(-1).padEnd(46), `${g}/${n} מוקדם, ${e} בלי מכה`);
}
L.sort((a, b) => a - b); console.log(`סך הכול ${G}/${N}, ${E} בלי מכה, חציון ${Math.round(L[L.length >> 1])} מ"ש אחרי השיא`); process.exit(G >= 0.95 * N ? 0 : 1);
