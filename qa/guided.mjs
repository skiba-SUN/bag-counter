// סט מודרך: מה המונים זיהו בכל מכה שנקראה, ובאיזו זווית הגוף עמד. node qa/guided.mjs <תיקיית נתונים> [--list]
// לכל קריאה: כל ששת המונים של אותה יד רצים יחד (כמו במאמן), ובודקים מה זוהה סביב התנועה
import fs from "fs";
import { ARM, StraightCounter, guardArm, vis } from "../counters.js";
import { BentCounter } from "../strike.js";
import { loadFrames, gated } from "./lib.mjs";
const dir = process.argv[2], list = process.argv.includes("--list");
const med = (a) => [...a].sort((x, y) => x - y)[a.length >> 1];
export const yawOf = (w) => (Math.atan2(w[24].z - w[23].z, w[23].x - w[24].x) * 180) / Math.PI; // 0 = פנים למצלמה, חיובי = צד שמאל קרוב למצלמה
const all = {};
for (const file of fs.readdirSync(dir).filter((f) => /^guided.*_data_.*\.json$/.test(f) && !/\(\d\)/.test(f)).sort()) {
  const m = JSON.parse(fs.readFileSync(`${dir}/${file}`, "utf8")), lead = m.settings.stance === "orth" ? "L" : "R", rear = lead === "L" ? "R" : "L", isLead = (k) => ["jab", "lhook", "lupper"].includes(k);
  for (const c of m.guide.calls.filter((c) => c.burst)) console.log(`רצף ${c.burst}: ביקשנו ${c.n}, נתפסו ${c.hits.length}${c.other ? " · זוהו אחרות: " + c.other.map((x) => x[0]).join(",") : ""}${c.hidden ? " · יד מוסתרת" : ""}`);
  const fr = loadFrames(m).filter((f) => f.ph === "O"), calls = m.guide.calls.filter((c) => c.k);
  console.log(`\n## ${file} · גרסה ${m.ver} · נקראו ${calls.length}, נראו ${calls.filter((c) => c.ok).length}, חזרות ${calls.filter((c) => c.try > 1).length} · הסתיים: ${m.guide.done} · פריימים ${m.raw.length} · ${m.seconds} שנ׳`);
  for (const c of m.guide.calls.filter((c) => c.chin)) console.log("סנטר:", c.warned ? `התריע אחרי ${c.warned - c.t} מ"ש` : "לא התריע", "· התראות בכלל:", m.guide.chinAt.length);
  if (!fr.length) continue;
  const hits = [], yaw = [];
  for (const L of [true, false]) { // שתי הידיים, כל אחת עם שלושת המונים שלה
    const arm = ARM[L ? lead : rear], cs = [[L ? "jab" : "cross", new StraightCounter(arm)], [L ? "lhook" : "rhook", new BentCounter(arm, "hook")], [L ? "lupper" : "rupper", new BentCounter(arm, "upper")]];
    cs.forEach(([, c]) => c.start(fr[0].t));
    for (const { f, b } of gated(fr, arm, m.video.w, m.video.h)) {
      yaw.push([f.t, yawOf(f.w)]);
      for (const [k, c] of cs) if (c.update(f.w, f.t, vis(f.lm, 27) > 0.5 && vis(f.lm, 28) > 0.5, guardArm(f.lm, arm[2], b.torso, m.video.w, m.video.h))) hits.push({ k, t: c.hitT ?? f.t, sc: +(c.hitScore ?? 0).toFixed(2) });
    }
  }
  for (const c of m.guide.calls.filter((c) => c.do)) { const H = hits.filter((h) => h.t > c.t && h.t < c.until), g = {}; H.forEach((h) => (g[h.k] = (g[h.k] || 0) + 1)); console.log(c.do.padEnd(12), c.key ? `צריך ${c.n} ${c.key}` : "צריך 0", "· זוהה", JSON.stringify(g)); }
  for (const c of m.guide.calls.filter((c) => c.face != null)) console.log(`זווית מבוקשת ${c.face}° · בפועל ${c.yaw}°`);
  for (const c of calls) {
    const next = m.guide.calls.find((x) => x.t > c.t)?.t ?? fr.at(-1).t + 1, H = hits.filter((h) => h.t > c.t && h.t < next && isLead(h.k) === isLead(c.k)), y = yaw.filter(([t]) => t > c.t && t < next).map((x) => x[1]);
    const got = [...new Set(H.map((h) => h.k))].join("+") || "-", yw = y.length ? Math.round(med(y)) : null;
    const r = { set: file, k: c.k, tag: c.tag, ok: c.ok, yaw: yw, got, n: H.filter((h) => h.k === c.k).length }; (all[c.k] ||= []).push(r);
    if (list) console.log(`${c.k.padEnd(7)}${(c.tag || "").padEnd(5)} t=${(c.t / 1000).toFixed(1)} תנועה=${c.ok ? ((c.end - c.start) + "ms @" + ((c.peak - c.t) / 1000).toFixed(1)) : "לא"} זווית ${yw}° זוהה: ${H.map((h) => h.k + "@" + ((h.t - c.t) / 1000).toFixed(1) + "(" + h.sc + ")").join(" ") || "-"}`);
  }
}
console.log("\n=== סיכום");
for (const [k, R] of Object.entries(all)) { const g = {}; R.forEach((r) => (g[r.got] = (g[r.got] || 0) + 1)); console.log(k.padEnd(7), R.length, JSON.stringify(g), "זוויות", R.map((r) => r.yaw).join(",")); }
