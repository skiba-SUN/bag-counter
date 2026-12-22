// בודק את המונים של גרסה 4 (מכה ישרה, הוק, אפרקט) מול ספירה ידנית מהסרטון (qa/truth.json).
// שימוש: node qa/bench.mjs <תיקיית קבצי הנתונים>   (למשל "G:/האחסון שלי/קלוד/מאמן מכות")
import fs from "fs";
import { ARM, StraightCounter, CycleCounter } from "../counters.js";
import { loadFrames, gated } from "./lib.mjs";
const dir = process.argv[2], truth = JSON.parse(fs.readFileSync(new URL("./truth.json", import.meta.url), "utf8"));
const sums = {};
for (const [key, t] of Object.entries(truth)) {
  if (key.startsWith("_")) continue;
  const file = t.file || key, kind = t.kind || "straight", TOL = t.tol || 0.35;
  const m = JSON.parse(fs.readFileSync(`${dir}/${file}`, "utf8")), W = m.video.w, H = m.video.h;
  const arm = ARM[(m.settings.stance === "orth") === (t.arm === "lead") ? "L" : "R"];
  const fr = loadFrames(m).filter((f) => f.ph === "O" || f.ph === "E");
  const c = kind === "straight" ? new StraightCounter(arm) : new CycleCounter(arm, kind, JSON.parse(process.env.CYC || "{}")), det = [];
  c.start(fr[0]?.t ?? 0);
  for (const { f } of gated(fr, arm, W, H)) if (c.update(f.w, f.t, f.lm[27].visibility > 0.5 && f.lm[28].visibility > 0.5)) det.push((c.hitT ?? c.lastCount) / 1000);
  const ci = m.cols.indexOf("count"); let last = 0; const app = []; // מה שהאפליקציה עצמה ספרה בסט, לאותה השוואה
  if (!t.file) for (const r of m.frames) if (r[ci] > last) { last = r[ci]; app.push((r[0] + m.goAt) / 1000); }
  const ign = (x) => (t.ignore || []).some(([a, b]) => x >= a && x <= b);
  const score = (xs) => { const d = xs.filter((x) => !ign(x)), used = new Set(); let tp = 0;
    for (const x of d) { let bi = -1; t.hits.forEach((h, i) => { if (!used.has(i) && Math.abs(h - x) <= TOL && (bi < 0 || Math.abs(h - x) < Math.abs(t.hits[bi] - x))) bi = i; }); if (bi >= 0) { used.add(bi); tp++; } }
    return [tp, d.length - tp]; };
  const [tp, fpN] = score(det), [atp, afp] = score(app), d = { length: tp + fpN };
  const fp = d.length - tp, fn = t.hits.length - tp, sm = (sums[kind] ||= [0, 0, 0]); sm[0] += tp; sm[1] += fp; sm[2] += fn;
  console.log(`${kind.padEnd(8)} ${file.padEnd(30)} אמת ${String(t.hits.length).padStart(3)} · האפליקציה ספרה ${String(m.count).padStart(3)} · גרסה 4: נתפסו ${tp}, מיותרות ${fp}, פוספסו ${fn}${app.length ? ` · האפליקציה: נתפסו ${atp}, מיותרות ${afp}` : ""}${t.note ? "  (" + t.note + ")" : ""}`);
}
for (const [k, [tp, fp, fn]] of Object.entries(sums))
  console.log(`סה"כ ${k}: נתפסו ${tp + fn ? Math.round((100 * tp) / (tp + fn)) + "%" : "-"} מהמכות · ${tp + fp ? Math.round((100 * tp) / (tp + fp)) + "%" : "-"} מהספירות נכונות (${fp} מיותרות)`);
