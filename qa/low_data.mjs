// נתונים ללואו קיק (8.1): כל הנפת רגל ש-LegSwings תפס, עם התכונות של האפליקציה עצמה (legFeat), ומה היא באמת לפי _low ב-qa/truth.json. node qa/low_data.mjs <תיקיית נתונים> <out.json>
import fs from "fs"; import { rawFrames } from "../feedback.js"; import { LegSwings, legFeat, swingFeat, LOW } from "../knee.js";
const [dir, OUT] = process.argv.slice(2), T = JSON.parse(fs.readFileSync(new URL("./truth.json", import.meta.url), "utf8"))._low, out = [], c = {};
for (const f of fs.readdirSync(dir).filter((f) => /_data_.*json$/.test(f) && !/^coach|\(\d\)|free_data_12-27_2/.test(f))) { // סטים של המאמן והחופשי האחרון: רק למבחן
  const d = JSON.parse(fs.readFileSync(`${dir}/${f}`, "utf8")); if (!d.raw) continue; const F = rawFrames(d.raw, "OEGLCF"), L = new LegSwings(), lab = T[f] || [], used = new Set(), asp = d.video.w / d.video.h;
  for (const e of F.map((x) => L.update(x.w, x.lm, x.t)).filter((e) => e && e.d >= LOW.d - 0.05)) {
    const i = lab.map((l, i) => [Math.abs(l[0] * 1000 - e.t), i]).sort((a, b) => a[0] - b[0])[0], hit = i && i[0] < 600; if (hit && used.has(i[1])) continue; if (hit) used.add(i[1]);
    const X = [0, -60, -30, 30, 60].map((s) => { const W = F.filter((x) => x.t > e.t + s - 1500 && x.t < e.t + s + 345).map((x) => ({ ...x, t: x.t - e.t - s })); return W.length > 11 && legFeat(W, e.side, asp); }), m = swingFeat(F.filter((x) => Math.abs(x.t - e.t) < 350).map((x) => ({ ...x, t: x.t - e.t })), e.side, e.d, asp); if (!m || X.some((x) => !x)) continue;
    const y = hit ? 1 : 0; c[y] = (c[y] || 0) + 1; if (hit && lab[i[1]][1] !== e.side) console.log("רגל הפוכה", f, e.t); out.push({ f, t: e.t, side: e.side, y, yaw: X[0].yaw, d: e.d, m, x: X.map((x) => x.x) });
  }
  if (used.size < lab.length) console.log("לא נתפס", f, lab.filter((_, i) => !used.has(i)).join(" "));
}
fs.writeFileSync(OUT, JSON.stringify(out)); console.log(c, "הקלטות", new Set(out.map((o) => o.f)).size);
