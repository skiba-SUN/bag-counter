// הקוד של האפליקציה (Legs) מול האמת מהפריימים. node qa/leg_eval.mjs <תיקיית נתונים> [folds.json] [קצב תמונות]
// עם folds.json כל הקלטה נבדקת ברשת שלא ראתה אותה (המספר ההוגן). בלי: הרשת שבאפליקציה. קצב: 15 = כמו הטלפון הישן
import fs from "fs"; import { Legs } from "../knee.js"; import { LEGNET } from "../leg_net.js"; import { LOWNET } from "../low_net.js"; import { rawFrames } from "../feedback.js";
const [dir, folds, fps] = process.argv.slice(2), N = folds && folds !== "-" ? JSON.parse(fs.readFileSync(folds, "utf8")) : {}, T = JSON.parse(fs.readFileSync(new URL("./truth.json", import.meta.url), "utf8")), S = {}, tot = {}; let quiet = 0, noisy = [];
for (const f in T._knee) S[f] = T._knee[f].knees.map(([t, s]) => [t, s, "knee"]); for (const f in T._teep) if (f[0] !== "_") S[f] = [...(S[f] || []), ...(T._teep[f].teeps || []).map(([t, s]) => [t, s, "teep"])];
for (const f of fs.readdirSync(dir).filter((f) => /_data_.*json$/.test(f) && !/\(\d\)/.test(f))) {
  const d = JSON.parse(fs.readFileSync(`${dir}/${f}`, "utf8")); if (!d.raw) continue; let F = rawFrames(d.raw, S[f] ? "OEGLCF" : "OE"), last = -1e9; if (fps) F = F.filter((x) => x.t - last >= 1000 / fps - 4 && ((last = x.t), true));
  const L = new Legs(N[f] || LEGNET, d.video.w / d.video.h, LOWNET), H = []; for (const x of F) { const e = L.update(x.w, x.lm, x.t); if (e?.kind) H.push(e); }
  if (!S[f]) { quiet++; if (H.length) noisy.push(`${f.slice(0, 34)}:${H.map((h) => h.kind[0]).join("")}`); continue; }
  if (/teep_like/.test(f)) { const B = d.guide.calls.filter((c) => c.burst); S[f] = T._teep[f].like.filter(([t]) => B.some((c) => t * 1000 > c.t - 700 && t * 1000 < (c.end ?? c.t + 12000) + 300)).map(([t, s]) => [t, s, "knee"]); }
  const u = new Set(), bad = []; for (const [t, s, k] of S[f]) { const h = H.filter((h) => !u.has(h) && Math.abs(h.t / 1000 - t) < 0.6).sort((a, b) => Math.abs(a.t / 1000 - t) - Math.abs(b.t / 1000 - t))[0], o = (tot[k] ||= { n: 0, ok: 0, miss: 0, kind: 0, side: 0 }); o.n++; if (!h) { o.miss++; bad.push(`${t} חסר`); continue; } u.add(h); if (h.kind !== k) { o.kind++; bad.push(`${t} ${k}→${h.kind}`); } else o.ok++; if (h.side !== s) { o.side++; bad.push(`${t} רגל הפוכה`); } }
  const x = H.filter((h) => !u.has(h)); for (const h of x) (tot["מיותר " + h.kind] ||= { n: 0 }).n++; console.log(f.replace("_data", "").slice(0, 36).padEnd(37), S[f].length, bad.join(" · "), x.length ? "מיותר " + x.map((h) => (h.t / 1000).toFixed(1) + h.kind[0]).join(" ") : "");
}
console.log(JSON.stringify(tot)); console.log(`בסטים בלי רגליים (${quiet}):`, noisy.join(" "));
