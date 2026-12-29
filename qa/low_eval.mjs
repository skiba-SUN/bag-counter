// הקוד של האפליקציה (Legs עם לואו) מול האמת. node qa/low_eval.mjs <תיקיית נתונים> [low_folds.json | -] [leg_folds.json | -] [קצב תמונות]. עם folds: כל הקלטה ברשתות שלא ראו אותה
import fs from "fs"; import { Legs } from "../knee.js"; import { LEGNET } from "../leg_net.js"; import { LOWNET } from "../low_net.js"; import { rawFrames } from "../feedback.js";
const [dir, a, b, fps] = process.argv.slice(2), rd = (x) => (x && x !== "-" ? JSON.parse(fs.readFileSync(x, "utf8")) : {}), A = rd(a), B = rd(b), T = JSON.parse(fs.readFileSync(new URL("./truth.json", import.meta.url), "utf8")), S = { n: 0, ok: 0, other: 0, side: 0, extra: 0 }, ex = [];
for (const f of fs.readdirSync(dir).filter((f) => /_data_.*json$/.test(f) && !/\(\d\)/.test(f))) {
  const d = JSON.parse(fs.readFileSync(`${dir}/${f}`, "utf8")); if (!d.raw) continue; let last = -1e9, F = rawFrames(d.raw, "OEGLCF"); if (fps) F = F.filter((x) => x.t - last >= 1000 / fps - 4 && ((last = x.t), true));
  const L = new Legs(B[f] || LEGNET, d.video.w / d.video.h, A[f] || LOWNET), H = F.map((x) => L.update(x.w, x.lm, x.t)).filter((e) => e?.kind), u = new Set(), bad = [];
  for (const [t, s] of T._low[f] || []) { S.n++; const h = H.filter((h) => !u.has(h) && Math.abs(h.t / 1000 - t) < 0.6)[0]; if (!h) { bad.push(`${t}${s} חסר`); continue; } u.add(h); if (h.kind !== "low") { S.other++; bad.push(`${t}${s}→${h.kind}`); } else S.ok++; if (h.side !== s) { S.side++; bad.push(`${t} רגל הפוכה`); } }
  const x = H.filter((h) => h.kind === "low" && !u.has(h)); S.extra += x.length; if (x.length) ex.push(`${f.replace("_data", "").slice(0, 38)}: ${x.map((h) => (h.t / 1000).toFixed(1) + h.side + " " + h.p[1].toFixed(2)).join(", ")}`); if (T._low[f]) console.log(f.replace("_data", "").slice(0, 38).padEnd(39), T._low[f].length, bad.join(" · "));
}
console.log(JSON.stringify(S)); console.log("מיותר:\n  " + ex.join("\n  "));
