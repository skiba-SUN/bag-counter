// בודק את המונה של מכה ישרה (גרסה 4) מול ספירה ידנית מהסרטון (qa/truth.json).
// שימוש: node qa/bench.mjs <תיקיית קבצי הנתונים>   (למשל "G:/האחסון שלי/קלוד/מאמן מכות")
import fs from "fs";
import { ARM, StraightCounter } from "../counters.js";
import { loadFrames, gated } from "./lib.mjs";
const dir = process.argv[2], truth = JSON.parse(fs.readFileSync(new URL("./truth.json", import.meta.url), "utf8"));
const TOL = 0.35; let sum = [0, 0, 0];
for (const [file, t] of Object.entries(truth)) {
  if (file.startsWith("_")) continue;
  const m = JSON.parse(fs.readFileSync(`${dir}/${file}`, "utf8")), W = m.video.w, H = m.video.h;
  const arm = ARM[(m.settings.stance === "orth") === (t.arm === "lead") ? "L" : "R"];
  const fr = loadFrames(m).filter((f) => f.ph === "O" || f.ph === "E");
  const c = new StraightCounter(arm), det = [];
  c.start(fr[0]?.t ?? 0);
  for (const { f } of gated(fr, arm, W, H)) if (c.update(f.w, f.t, f.lm[27].visibility > 0.5 && f.lm[28].visibility > 0.5)) det.push(c.lastCount / 1000);
  const ign = (x) => (t.ignore || []).some(([a, b]) => x >= a && x <= b);
  const d = det.filter((x) => !ign(x)), used = new Set(); let tp = 0;
  for (const x of d) { let bi = -1; t.hits.forEach((h, i) => { if (!used.has(i) && Math.abs(h - x) <= TOL && (bi < 0 || Math.abs(h - x) < Math.abs(t.hits[bi] - x))) bi = i; }); if (bi >= 0) { used.add(bi); tp++; } }
  const fp = d.length - tp, fn = t.hits.length - tp; sum = [sum[0] + tp, sum[1] + fp, sum[2] + fn];
  console.log(`${file.padEnd(28)} אמת ${String(t.hits.length).padStart(3)} · האפליקציה ספרה ${String(m.count).padStart(3)} · גרסה 4: נתפסו ${tp}, מיותרות ${fp}, פוספסו ${fn}${t.note ? "  (" + t.note + ")" : ""}`);
}
const [tp, fp, fn] = sum;
console.log(`סה"כ: נתפסו ${Math.round((100 * tp) / (tp + fn))}% מהמכות · ${Math.round((100 * tp) / (tp + fp))}% מהספירות נכונות`);
