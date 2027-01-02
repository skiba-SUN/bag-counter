// P487: גובה היד ברגע השיא של ג'ב וקרוס. 0 = מותניים, 1 = כתפיים, האף בערך 1.4. node qa/height.mjs <תיקיית נתונים> [--per]
import fs from "fs";
import { ARM } from "../counters.js";
import { gated, loadFrames } from "./lib.mjs";
import { heightAt } from "../height.js";
const dir = process.argv[2], per = process.argv.includes("--per"), truth = JSON.parse(fs.readFileSync(new URL("./truth.json", import.meta.url), "utf8")), all = [];
const q = (xs, p) => [...xs].sort((a, b) => a - b)[Math.min(xs.length - 1, Math.floor(p * xs.length))];
for (const file of fs.readdirSync(dir).filter((f) => /_data_.*\.json$/.test(f)).sort()) {
  const m = JSON.parse(fs.readFileSync(`${dir}/${file}`, "utf8")), orth = m.settings.stance === "orth", t = truth[file], armOf = { jab: orth ? "L" : "R", cross: orth ? "R" : "L" };
  // אמת: ספירה ידנית אם יש, אחרת קריאה של המאמן שזוהתה נכון (מה שביקש, נזרק וזוהה)
  const g = (m.guide?.parts || (m.guide ? [m.guide] : [])).flatMap((p) => (p.calls || []).filter((c) => c.burst && c.tag && armOf[c.burst]).flatMap((c) => c.hits.map((x) => [c.burst, x, c.tag])));
  const hits = g.length ? g : t ? t.hits.map((x) => ["straight" === (t.kind || "straight") ? (t.arm === "lead" ? "jab" : "cross") : null, x * 1000]).filter((h) => h[0]) : (m.coach?.calls || []).filter((c) => c.ok && !c.soft).flatMap((c) => c.hits || []).filter(([k]) => armOf[k]);
  if (!m.raw) continue; const fr = loadFrames(m);
  for (const k of ["jab", "cross"]) {
    const L = hits.filter((h) => h[0] === k); if (!L.length) continue; const arm = ARM[armOf[k]], F = [...gated(fr, arm, m.video.w, m.video.h)].map((x) => x.f);
    const H = L.map((h) => ({ t: h[1], tag: h[2], ...heightAt(F, arm, h[1], { tilt: m.tilt?.[0] }) })), ok = H.filter((h) => h.h != null); all.push(...ok.map((h) => ({ ...h, k })));
    console.log(file.padEnd(34), k.padEnd(6), `נמדדו ${ok.length}/${L.length}`, ok.length ? `גובה: מינ' ${q(ok.map((h) => h.h), 0).toFixed(2)} · 10% ${q(ok.map((h) => h.h), 0.1).toFixed(2)} · חציון ${q(ok.map((h) => h.h), 0.5).toFixed(2)} · מקס' ${q(ok.map((h) => h.h), 1).toFixed(2)}` : "");
    if (per) for (const h of H) console.log("   ", (h.t / 1000).toFixed(2), h.h?.toFixed(2), "יד", h.reach?.toFixed(2), "ירידה", h.dip?.toFixed(2));
  }
}
for (const k of ["jab", "cross"]) { const x = all.filter((h) => h.k === k).map((h) => h.h); if (x.length) console.log(`סה"כ ${k}: ${x.length} · מינ' ${q(x, 0).toFixed(2)} · 5% ${q(x, 0.05).toFixed(2)} · חציון ${q(x, 0.5).toFixed(2)}`); }
// תחנת "ראש או בטן": כמה נפרדים, והסף שטועה הכי מעט
for (const k of ["jab", "cross"]) {
  const L = all.filter((h) => h.k === k && (h.tag === "head" || h.tag === "body")); if (!L.some((h) => h.tag === "body")) continue;
  for (const [nm, v] of [["גובה", (h) => h.h], ["גובה פחות ירידה", (h) => h.h - (h.dip ?? 0)]]) { const T = L.map(v).sort((a, b) => a - b), miss = (th) => L.filter((h) => (v(h) < th) !== (h.tag === "body")).length, th = T.reduce((b, x) => (miss(x) < miss(b) ? x : b), T[0]); console.log(`${k} לפי ${nm}: סף ${th.toFixed(2)}, ${L.length - miss(th)}/${L.length} נכון`); }
}
