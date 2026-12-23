// כמה מכות אמת הזיהוי הנייטרלי של הסט המודרך (MoveWatch) רואה. node qa/movewatch.mjs <תיקיית נתונים>
import fs from "fs";
import { ARM } from "../counters.js";
import { MoveWatch } from "../guide.js";
import { loadFrames, gated } from "./lib.mjs";
const dir = process.argv[2], truth = JSON.parse(fs.readFileSync(new URL("./truth.json", import.meta.url), "utf8"));
for (const [file, t] of Object.entries(truth)) {
  if (file.startsWith("_") || t.file) continue;
  const m = JSON.parse(fs.readFileSync(`${dir}/${file}`, "utf8")), arm = ARM[(m.settings.stance === "orth") === (t.arm === "lead") ? "L" : "R"];
  const w = new MoveWatch(arm), mv = [];
  for (const { f } of gated(loadFrames(m).filter((f) => f.ph === "O" || f.ph === "E"), arm, m.video.w, m.video.h)) { const x = w.update(f.w, f.t); if (x) mv.push(x); }
  const seen = t.hits.filter((h) => mv.some((x) => h * 1000 >= x.start - 350 && h * 1000 <= x.end + 350)).length;
  const durs = mv.map((x) => x.end - x.start).sort((a, b) => a - b);
  console.log(file.padEnd(30), `אמת ${t.hits.length} · נראו ${seen} · תנועות ${mv.length} · משך חציוני ${Math.round(durs[durs.length >> 1])}`);
}
