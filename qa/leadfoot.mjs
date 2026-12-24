// הרגל הקדמית: התראות על סטים אמיתיים (צריך 0), ועל אותם סטים עם עמידה הפוכה (צריך לתפוס). node qa/leadfoot.mjs <תיקיית נתונים>
import fs from "fs";
import { LeadFoot } from "../counters.js";
import { loadFrames } from "./lib.mjs";
const dir = process.argv[2], r = { ok: 0, false: [], caught: 0, n: 0 };
for (const f of fs.readdirSync(dir).filter((f) => /_data_.*\.json$/.test(f) && !/\(\d\)/.test(f))) {
  const m = JSON.parse(fs.readFileSync(`${dir}/${f}`, "utf8")); if (!m.raw) continue;
  const o = m.settings.stance === "orth", run = (lead) => { const L = new LeadFoot(lead); let t = 0; for (const x of loadFrames(m)) if ("GCO".includes(x.ph) && L.update(x.lm, x.w, x.t)) t++; return t; };
  r.n++; if (run(o ? "L" : "R")) r.false.push(f); if (run(o ? "R" : "L")) r.caught++;
}
console.log(`${r.n} סטים · התראות שווא: ${r.false.length} ${r.false.join(" ")} · עמידה הפוכה נתפסה ב-${r.caught}`);
