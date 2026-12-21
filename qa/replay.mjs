// מריץ את שתי שיטות הספירה על סשן מוקלט (קובץ הנתונים מהאפליקציה, גרסה 3 ומעלה), בלי טלפון.
// שימוש: node qa/replay.mjs data.json [--calib N]   (N = כמה מכות ראשונות ללמוד מהן אם בסשן לא היה שלב לימוד; ברירת מחדל 5)
import fs from "fs";
import { loadFrames, gated } from "./lib.mjs";
import { ARM, StraightCounter, armMetrics, bodyCheck, guardArm, inGuard, embed, Calibrator, KnnCounter, RuleCounter, profileFromJSON } from "../counters.js";
const file = process.argv[2], ci = process.argv.indexOf("--calib"), N = ci > 0 ? +process.argv[ci + 1] : 5;
const m = JSON.parse(fs.readFileSync(file, "utf8"));
const W = m.video.w, H = m.video.h;
const lead = ["jab", "lhook", "lupper"].includes(m.settings.strike); // כמו trackedArm() באפליקציה
const arm = ARM[(m.settings.stance === "orth") === lead ? "L" : "R"];
const fr = loadFrames(m);
const goFr = fr.filter((f) => f.ph === "O" || f.ph === "E");
const guardFr = fr.filter((f) => f.ph === "G" && inGuard(f.lm, bodyCheck(f.lm, W, H).torso || 1, W, H));
console.log(`frames ${fr.length} · guard ${guardFr.length} · learn ${fr.filter((f) => f.ph === "L").length} · go ${goFr.length} · app counted ${m.count} (${m.method})`);

const cal = new Calibrator(N);
guardFr.forEach((f) => cal.addGuard(embed(f.w)));
cal.begin();
let learnFr = fr.filter((f) => f.ph === "L"), countFr = goFr;
const savedProf = m.profile ? profileFromJSON(m.profile) : null; // null = פרופיל מגרסה קודמת, לא מתאים להשוואה של גרסה 4
if (m.profile && !savedProf) console.log("saved profile is from an older version: learning from the set instead");
const useSaved = !learnFr.length && savedProf && ci < 0; // האפליקציה השתמשה בפרופיל שמור: משחזרים בדיוק אותו
if (useSaved) console.log("using the saved profile the app used");
else if (!learnFr.length) { // אין שלב לימוד ואין פרופיל: לומדים מ-N המכות הראשונות של הסט, וסופרים את השאר
  let i = 0;
  for (; i < goFr.length && !cal.finished; i++) cal.update(embed(goFr[i].w), goFr[i].t, armMetrics(goFr[i].w, arm).angle);
  countFr = goFr.slice(i);
  console.log(`learned from first ${cal.done} reps of the set (until ${goFr[i - 1]?.t}ms)`);
} else for (const f of learnFr) { const k = cal.update(embed(f.w), f.t, armMetrics(f.w, arm).angle); if (k > 0) console.log(`  learn rep ${k} @${f.t}`); }
console.log(`calib noise ${cal.noise.toFixed(1)} on ${cal.on.toFixed(1)} off ${cal.off.toFixed(1)} · reps ${cal.done}`);
const prof = useSaved ? savedProf : cal.done ? cal.profile() : savedProf;
if (cal.done && !useSaved) console.log(`peak samples ${prof.peak.length} · dropped reps ${cal.dropped}`);
const t0 = countFr[0]?.t ?? 0;
const runs = { rule: new RuleCounter(arm, m.settings.sens || "mid"), straight: new StraightCounter(arm) };
if (prof) runs.knn = new KnnCounter(prof, { straight: ["jab", "cross"].includes(m.settings.strike) }, arm);
if (prof) console.log(`peak elbow angle ${prof.ang ?? 'none (old profile)'}`);
for (const [name, c] of Object.entries(runs)) {
  c.start(t0); const hits = [];
  for (const { f, b } of gated(countFr, arm, W, H)) { // אותו מסנן כמו באפליקציה
    const g = guardArm(f.lm, arm[2], b.torso, W, H);
    if (name === "rule" ? c.update(f.w, g, f.t) : c.update(f.w, f.t, f.lm[27].visibility > 0.5 && f.lm[28].visibility > 0.5)) hits.push(f.t);
  }
  console.log(`${name.padEnd(4)} counted ${String(hits.length).padStart(3)}: ${hits.map((t) => (t / 1000).toFixed(1)).join(" ")}`);
}
