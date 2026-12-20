// מריץ את שתי שיטות הספירה על סשן מוקלט (קובץ הנתונים מהאפליקציה, גרסה 3 ומעלה), בלי טלפון.
// שימוש: node qa/replay.mjs data.json [--calib N]   (N = כמה מכות ראשונות ללמוד מהן אם בסשן לא היה שלב לימוד; ברירת מחדל 5)
import fs from "fs";
import { ARM, armMetrics, bodyCheck, guardArm, inGuard, Tracker, vis, embed, Calibrator, KnnCounter, RuleCounter, profileFromJSON } from "../counters.js";
const file = process.argv[2], ci = process.argv.indexOf("--calib"), N = ci > 0 ? +process.argv[ci + 1] : 5;
const m = JSON.parse(fs.readFileSync(file, "utf8"));
const W = m.video.w, H = m.video.h;
const lead = ["jab", "lhook", "lupper"].includes(m.settings.strike); // כמו trackedArm() באפליקציה
const arm = ARM[(m.settings.stance === "orth") === lead ? "L" : "R"];
const fr = m.raw.filter((r) => r[2]).map(([t, ph, lm, w]) => ({ t, ph, lm: lm.map(([x, y, v]) => ({ x, y, visibility: v })), w: w.map(([x, y, z]) => ({ x, y, z })) }));
// שלבים: F מסגרת, G גארד, L לימוד, C ספירה לאחור, O סופרים, E הגיע ליעד
const goFr = fr.filter((f) => f.ph === "O" || f.ph === "E");
const guardFr = fr.filter((f) => f.ph === "G" && inGuard(f.lm, bodyCheck(f.lm, W, H).torso || 1, W, H));
console.log(`frames ${fr.length} · guard ${guardFr.length} · learn ${fr.filter((f) => f.ph === "L").length} · go ${goFr.length} · app counted ${m.count} (${m.method})`);

const cal = new Calibrator(N);
guardFr.forEach((f) => cal.addGuard(embed(f.w)));
cal.begin();
let learnFr = fr.filter((f) => f.ph === "L"), countFr = goFr;
const useSaved = !learnFr.length && m.profile && ci < 0; // האפליקציה השתמשה בפרופיל שמור: משחזרים בדיוק אותו
if (useSaved) console.log("using the saved profile the app used");
else if (!learnFr.length) { // אין שלב לימוד ואין פרופיל: לומדים מ-N המכות הראשונות של הסט, וסופרים את השאר
  let i = 0;
  for (; i < goFr.length && !cal.finished; i++) cal.update(embed(goFr[i].w), goFr[i].t, armMetrics(goFr[i].w, arm).angle);
  countFr = goFr.slice(i);
  console.log(`learned from first ${cal.done} reps of the set (until ${goFr[i - 1]?.t}ms)`);
} else for (const f of learnFr) { const k = cal.update(embed(f.w), f.t, armMetrics(f.w, arm).angle); if (k) console.log(`  learn rep ${k} @${f.t}`); }
console.log(`calib noise ${cal.noise.toFixed(1)} on ${cal.on.toFixed(1)} off ${cal.off.toFixed(1)} · reps ${cal.done}`);
const prof = useSaved ? profileFromJSON(m.profile) : cal.done ? cal.profile() : (m.profile ? profileFromJSON(m.profile) : null);
if (cal.done && !useSaved) console.log(`peak samples ${prof.peak.length} · dropped reps ${cal.dropped}`);
const t0 = countFr[0]?.t ?? 0;
const runs = { rule: new RuleCounter(arm, m.settings.sens || "mid") };
if (prof) runs.knn = new KnnCounter(prof, {}, arm);
if (prof) console.log(`peak elbow angle ${prof.ang ?? 'none (old profile)'}`);
for (const [name, c] of Object.entries(runs)) {
  c.start(t0); const hits = []; const trk = new Tracker();
  for (const f of countFr) { // אותו מסנן כמו באפליקציה: גוף, אותו בן אדם (אותו Tracker), שורש כף היד נראה
    const b = bodyCheck(f.lm, W, H); if (!b.core) continue;
    if (!trk.lock) trk.lockOn(b);
    if (!trk.update([f.lm], W, H, f.t).same || vis(f.lm, arm[2]) <= 0.4) continue;
    const g = guardArm(f.lm, arm[2], b.torso, W, H);
    if (name === "knn" ? c.update(f.w, f.t) : c.update(f.w, g, f.t)) hits.push(f.t);
  }
  console.log(`${name.padEnd(4)} counted ${String(hits.length).padStart(3)}: ${hits.map((t) => (t / 1000).toFixed(1)).join(" ")}`);
}
