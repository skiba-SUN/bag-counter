// מדפיס לכל פריים את המרחק מהגארד, כדי לכייל את זיהוי המכות בלימוד. שימוש: node qa/signals.mjs meta.json
import fs from "fs";
import { embed, centroid, bodyCheck, inGuard } from "../counters.js";
const m = JSON.parse(fs.readFileSync(process.argv[2], "utf8"));
const W = m.video.w, H = m.video.h;
const fr = m.raw.filter((r) => r[2]).map(([t, ph, lm, w]) => ({ t, ph, lm: lm.map(([x, y, v]) => ({ x, y, visibility: v })), w: w.map(([x, y, z]) => ({ x, y, z })) }));
const guard = fr.filter((f) => f.ph === "G" && inGuard(f.lm, bodyCheck(f.lm, W, H).torso || 1, W, H)).map((f) => embed(f.w));
const g = centroid(guard);
const topk = (a, b, k) => { const d = Array.from(a, (v, i) => Math.abs(v - b[i]) * (i % 3 === 2 ? 0.4 : 1)).sort((x, y) => y - x); return d.slice(0, k).reduce((s, v) => s + v, 0) / k; };
const mean = (a, b) => topk(a, b, a.length);
console.log("guard samples", guard.length);
const gs = guard.map((e) => [mean(e, g), topk(e, g, 6)]);
const p90 = (arr) => arr.sort((a, b) => a - b)[Math.floor(arr.length * 0.9)];
console.log("guard noise p90 mean", p90(gs.map((x) => x[0])).toFixed(2), "top6", p90(gs.map((x) => x[1])).toFixed(2));
for (const f of fr.filter((f) => f.ph === "L")) { const e = embed(f.w); const t6 = topk(e, g, 6); console.log(String(f.t).padStart(6), mean(e, g).toFixed(1).padStart(5), t6.toFixed(1).padStart(5), "#".repeat(Math.round(t6 / 2))); }
