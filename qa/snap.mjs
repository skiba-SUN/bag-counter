// מתי החבטה נשמעת מול שיא המכה, וכמה צלילים יוצאים בלי מכה. node qa/snap.mjs <קובץ נתונים או תיקייה> ...
import fs from "fs"; import { rawFrames } from "../feedback.js"; import { MotionNet } from "../tcn.js"; import { TCN } from "../tcn_net.js"; import { Snap } from "../snap.js";
const files = process.argv.slice(2).flatMap((p) => (fs.statSync(p).isDirectory() ? fs.readdirSync(p).filter((f) => /_data_.*json$/.test(f)).map((f) => p + "/" + f) : [p])); let G = 0, N = 0, E = 0; const L = [];
for (const f of files) {
  const F = rawFrames(JSON.parse(fs.readFileSync(f, "utf8")).raw); let g = 0, n = 0, e = 0;
  for (const id of [15, 16]) { const M = new MotionNet(TCN, id), S = new Snap(id), T = [], H = []; for (const x of F) { for (const h of M.push(x.w, x.lm, x.t)) H.push(h.t); if (S.push(x.w, x.lm, x.t, M.P)) T.push(x.t); } const used = new Set(); for (const h of H) { n++; let j = -1, bd = 1e9; T.forEach((t, i) => { if (!used.has(i) && Math.abs(t - h) < 260 && Math.abs(t - h) < bd) { bd = Math.abs(t - h); j = i; } }); if (j >= 0) { used.add(j); g++; L.push(T[j] - h); } } e += T.length - used.size; }
  G += g; N += n; E += e; console.log(f.split(/[\\/]/).at(-1).padEnd(46), `${g}/${n} עם צליל, ${e} בלי מכה`);
}
L.sort((a, b) => a - b); const q = (p) => Math.round(L[Math.floor(L.length * p)]); console.log(`סך הכול ${G}/${N}, ${E} בלי מכה. מול השיא: חציון ${q(0.5)} מ"ש, 80% בין ${q(0.1)} ל-${q(0.9)}`); process.exit(G >= 0.9 * N ? 0 : 1);
