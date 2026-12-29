// רקורד הטעויות של המאמן (6.2, עדן 28.12): מה ביקשנו, מה נראה, מאיזו זווית, וכמה מזה כבר הוקלט בסשן שיפורים. node qa/doubts.mjs <תיקיית נתונים>
import fs from "fs"; import path from "path"; import { angleName } from "../coach.js";
const dir = process.argv[2], T = {}, fix = [], lab = { ask: 0, saw: 0 }; let calls = 0, soft = 0, miss = 0;
for (const f of fs.readdirSync(dir, { recursive: true })) {
  const n = path.basename(f); if (!/^(coach_data|guided\d+_fix_data|labels)_.*\.json$/.test(n) || /\.gz\./.test(n)) continue; let m; try { m = JSON.parse(fs.readFileSync(path.join(dir, f), "utf8")); } catch { continue; }
  if (m.kind === "labels") { for (const l of m.labels) lab[l.truth]++; continue; }
  if (m.fix) { const c = m.guide.calls.filter((x) => x.combo); fix.push(`${n}: ${m.fix.ask.join("+")} · ` + c.map((x) => `${x.combo.join("+")} זוהה ${x.reps.filter((r) => r.ok).length}/${x.reps.length}`).join(" · ")); continue; }
  for (const c of m.coach?.calls || []) { if (c.ok == null) continue; calls++; soft += !!c.soft; miss += !c.ok; for (const s of c.sub || []) { const x = (T[`${c.k[s.i]} נראה ${s.got}`] ||= { n: 0 }); x.n++; const a = angleName(c.yaw ?? 0) + (s.i ? ", באמצע" : ", פותחת"); x[a] = (x[a] || 0) + 1; } }
}
console.log(`${calls} קריאות · ${soft} ננעלו · ${miss} לא נתפסו · תשובות: זרק מה שביקשנו ${lab.ask}, הזיהוי צדק ${lab.saw}`); console.table(Object.fromEntries(Object.entries(T).sort((a, b) => b[1].n - a[1].n))); console.log(fix.length ? "סשני שיפורים:\n" + fix.join("\n") : "עוד אין סשני שיפורים");
