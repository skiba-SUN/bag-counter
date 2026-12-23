// הוק מול אפרקט באותה יד, כמו במאמן: שני המונים יחד, והציון הגבוה מנצח כשזוהו תוך 300ms. node qa/pair.mjs <תיקיית נתונים>
import fs from "fs";
import { ARM, CycleCounter } from "../counters.js";
import { loadFrames, gated } from "./lib.mjs";
const dir = process.argv[2], truth = JSON.parse(fs.readFileSync(new URL("./truth.json", import.meta.url), "utf8")), opts = JSON.parse(process.env.CYC || "{}");
for (const [file, t] of Object.entries(truth)) {
  if (file.startsWith("_") || t.file || !["hook", "upper"].includes(t.kind)) continue;
  const m = JSON.parse(fs.readFileSync(`${dir}/${file}`, "utf8")), arm = ARM[(m.settings.stance === "orth") === (t.arm === "lead") ? "L" : "R"];
  const fr = loadFrames(m).filter((f) => f.ph === "O" || f.ph === "E"), cs = ["hook", "upper"].map((k) => [k, new CycleCounter(arm, k, opts)]), hits = [];
  cs.forEach(([, c]) => c.start(fr[0].t));
  for (const { f } of gated(fr, arm, m.video.w, m.video.h)) for (const [k, c] of cs)
    if (c.update(f.w, f.t, f.lm[27].visibility > 0.5 && f.lm[28].visibility > 0.5)) {
      const h = { k, t: c.hitT, sc: c.hitScore }, o = hits.find((x) => x.k !== k && !x.drop && Math.abs(x.t - h.t) < 300);
      if (o) (o.sc >= h.sc ? h : o).drop = true;
      hits.push(h);
    }
  const n = { right: 0, wrong: 0, none: 0 };
  for (const h of t.hits) { const near = (k) => hits.some((x) => !x.drop && x.k === k && Math.abs(x.t / 1000 - h) <= 0.6); near(t.kind) ? n.right++ : near(t.kind === "hook" ? "upper" : "hook") ? n.wrong++ : n.none++; }
  const other = t.kind === "hook" ? "upper" : "hook", ig = (x) => (t.ignore || []).some(([a, b]) => x >= a && x <= b), extra = hits.filter((x) => !x.drop && x.k === other && !ig(x.t / 1000)).length;
  console.log(`${t.kind.padEnd(6)} ${file.padEnd(30)} מתוך ${t.hits.length}: זוהה נכון ${n.right} · זוהה כמכה השנייה ${n.wrong} · לא זוהה ${n.none} · זיהויים של המכה השנייה בכל הסט ${extra}`);
}
