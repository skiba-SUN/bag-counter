// בודק את משוב סוף הסט (feedback.js) על הסטים המוקלטים שב-qa/truth.json.
// שימוש: node qa/feedback.mjs <תיקיית קבצי הנתונים> [--det] [--per]
//   ברירת מחדל: סביב זמני האמת (ספירה ידנית). --det: סביב מה שהמונה של גרסה 4 ספר (כמו באפליקציה). --per: שורה לכל מכה
import fs from "fs";
import { ARM, StraightCounter, CycleCounter } from "../counters.js";
import { analyzeSet, rawFrames, feedbackLines } from "../feedback.js";
import { gated } from "./lib.mjs";
const dir = process.argv[2], useDet = process.argv.includes("--det"), per = process.argv.includes("--per");
const truth = JSON.parse(fs.readFileSync(new URL("./truth.json", import.meta.url), "utf8"));
for (const [key, t] of Object.entries(truth)) {
  if (key.startsWith("_") || t.file) continue; // בדיקות הפוך (hookcheck וכו') לא רלוונטיות
  const kind = t.kind || "straight", m = JSON.parse(fs.readFileSync(`${dir}/${key}`, "utf8")), W = m.video.w, H = m.video.h;
  const arm = ARM[(m.settings.stance === "orth") === (t.arm === "lead") ? "L" : "R"];
  const fr = rawFrames(m.raw);
  const ign = (x) => (t.ignore || []).some(([a, b]) => x >= a && x <= b);
  let hits = t.hits.map((x) => x * 1000);
  if (useDet) { // מה שהמונה ספר, ברגע השיא שלו (באפליקציה: R.ctr.hitT ?? R.ctr.lastCount)
    const c = kind === "straight" ? new StraightCounter(arm) : new CycleCounter(arm, kind); c.start(fr[0]?.t ?? 0); hits = [];
    for (const { f } of gated(fr, arm, W, H)) if (c.update(f.w, f.t, f.lm[27].visibility > 0.5 && f.lm[28].visibility > 0.5)) hits.push(c.hitT ?? c.lastCount);
    hits = hits.filter((x) => !ign(x / 1000));
  }
  const fb = analyzeSet(fr, hits, arm, W, H), s = fb.speed, g = fb.guard;
  console.log(`${key.padEnd(30)} ${kind.padEnd(8)} מכות ${String(fb.n).padStart(2)} · גארד ${g.kept}/${g.of} · נמדדו ${s.n} · יציאה ${s.out} · חזרה ${s.ret} מ"ש` +
    (s.fastest ? ` · הכי מהירה ${(s.fastest.t / 1000).toFixed(2)}s (${s.fastest.out}+${s.fastest.ret})` : "") + (s.slow != null ? ` · שליש ראשון ${s.first} אחרון ${s.last} (${s.slow > 0 ? "+" : ""}${Math.round(s.slow * 100)}%)` : "") +
    (g.drops.length ? ` · ירידות ב: ${g.drops.map((x) => (x / 1000).toFixed(1)).join(" ")}` : ""));
  console.log("   " + feedbackLines(fb, { straight: kind === "straight" }).join("  |  "));
  if (per) for (const x of fb.per) console.log(`     ${(x.t / 1000).toFixed(2).padStart(7)} יציאה ${String(x.out).padStart(4)} חזרה ${String(x.ret).padStart(4)} החזקה ${String(x.hold).padStart(4)} [${x.t0 ? (x.t0 / 1000).toFixed(2) + "-" + (x.t1 / 1000).toFixed(2) : ""}] amp ${x.amp} · יד שנייה ${x.guard == null ? "?" : x.guard ? "✓" : "✗"} max ${x.ogMax ?? "-"} @${x.ogT ? (x.ogT / 1000).toFixed(2) : "-"} far ${x.far}`);
}
