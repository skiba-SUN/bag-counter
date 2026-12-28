// נתונים לרשת התנועה: פריימים בעולם (15 נקודות), חלונות אמת, וזיהויים של השיטות הקודמות להשוואה.
// node qa/tcn_data.mjs <תיקיית נתונים> <out.json> [folds.json של strike_net]
import fs from "fs";
import { ARM, StraightCounter, CycleCounter, guardArm, vis } from "../counters.js";
import { BentCounter } from "../strike.js";
import { loadFrames, gated, findSet } from "./lib.mjs";
const [dir, out, foldsF] = process.argv.slice(2), folds = foldsF ? JSON.parse(fs.readFileSync(foldsF, "utf8")) : {};
const T = JSON.parse(fs.readFileSync(new URL("./truth.json", import.meta.url), "utf8")), KIND = { jab: "straight", cross: "straight", lhook: "hook", rhook: "hook", lupper: "upper", rupper: "upper" }, LEAD = ["jab", "lhook", "lupper"];
export const PTS = [0, 11, 12, 13, 14, 15, 16, 23, 24, 25, 26, 27, 28, 7, 8];
const sets = [];
for (const set of [...new Set([...fs.readdirSync(dir).filter((f) => /_data_.*\.json$/.test(f) && !/\(\d\)/.test(f)), ...Object.keys(T._combo), ...Object.keys(T._coach).filter((k) => k !== "_about")])].sort()) {
  const t = T[set], g = /^(guided|plan)/.test(set), co = /^coach/.test(set), lab = T._coach[set]; if (!t && !g && !co) continue; const kn = /knee|teep|legs|low_|_low/.test(set) && g; if (/flow_exam|free_data_12-(27_205405|28)/.test(set)) continue; /* מבחן בלבד (7.7, 28.12) */ if (/(knee|teep|low)_combo|flow_(pace|def|walk)|down_/.test(set) && !T._combo?.[set]) continue; /* האגרופים שם אמיתיים: רק אחרי סימון ידני */ // בסט ברכיים משיכת הידיים היא לא אגרוף, חוץ ממה שסומן ב-_combo
  const m = JSON.parse(fs.readFileSync(findSet(dir, set), "utf8")); if (!m.raw) continue;
  const orth = m.settings.stance === "orth", side = (lead) => (orth === lead ? "L" : "R"), W = [], ignore = (t?.ignore || []).map(([a, b]) => [a * 1000, b * 1000]);
  const fr = loadFrames(m).filter((f) => f.ph === "O" || f.ph === "E"); if (fr.length < 50) continue;
  let end = 1e12;
  if (t) { const arm = side(t.arm === "lead"), tol = (t.tol || 0.35) * 1000; for (const h of t.hits) W.push({ arm, kind: t.kind || "straight", n: 1, a: h * 1000 - tol, b: h * 1000 + tol, t: h * 1000 }); for (const k of ["hook", "upper"]) for (const h of T[`${k}check:${set}`]?.hits || []) W.push({ arm, kind: k, n: 1, a: h * 1000 - 800, b: h * 1000 + 800, t: h * 1000 }); }
  if (g) for (const c of m.guide.calls) if (c.combo) c.combo = c.combo.filter((k) => !/knee|teep|low$/.test(k)); // הרשת הזו היא של הידיים
  if (g) for (const c of m.guide.calls) if (c.free?.odd && c.free.verdict) c.cut = true; /* אושר, אבל לא מה שביקשנו: 3 כאלה אושרו בטעות ב-25.12 */ else if (c.free && !c.free.verdict) { const ok = m.guide.calls.find((x) => x.free?.cid === c.free.cid && x.free.verdict && !x.free.odd); if (ok && !c.cut) { c.combo = ok.combo; c.reps = [{ hits: c.free.saw }]; } else { c.cut = true; } } // קומבינציה חופשית שלא זוהתה: אם אותה קומבינציה אושרה בניסיון אחר, יודעים מה היה בה. אחרת לא לומדים ממנה
  const C = kn ? [] : g ? m.guide.calls : co ? m.coach.calls : [], nx = (c) => C.find((x) => x.t > c.t)?.t ?? c.t + 6000;
  if (g) for (const c of C) {
    if (c.free && T._combo?.[set]) continue; // יש סימון ידני
    if (c.cut) { ignore.push([c.t, c.end ?? nx(c)]); continue; } // נקטע בהפסקה
    if (c.go && c.peak == null && c.t > fr.at(-1).t - 1500) continue; // הסט נעצר לפני שהיה זמן לזרוק
    if (c.combo && T._combo?.[set]) continue; // יש סימון ידני
    if (c.combo) { // הסוג לפי מה שביקשנו, הרגע לפי מה שזוהה. מספר מכות לא תואם באחת הידיים = לא יודעים מה היה שם, וכל מה שבין הקומבינציות לא נחשב "בלי מכה"
      const sure = []; for (const x of c.reps) { const by = {}, need = {}; for (const h of x.hits) (by[h[2]] ||= []).push(h[1]); for (const k of c.combo) (need[side(LEAD.includes(k)) === "L" ? 15 : 16] ||= []).push(k);
        if (![15, 16].every((i) => (by[i]?.length || 0) === (need[i]?.length || 0))) continue; const T = x.hits.map((h) => h[1]); sure.push([Math.min(...T) - 400, Math.max(...T) + 400]);
        for (const i of [15, 16]) (need[i] || []).forEach((k, j) => W.push({ arm: i === 15 ? "L" : "R", kind: KIND[k], n: 1, a: by[i][j] - 250, b: by[i][j] + 250, combo: c.combo.length })); }
      let from = Math.min(c.t, ...c.reps.flatMap((x) => x.hits.map((h) => h[1]))) - 400; for (const [a, b] of sure.sort((x, y) => x[0] - y[0])) { if (a > from) ignore.push([from, a]); from = Math.max(from, b); } ignore.push([from, (c.end ?? nx(c)) + 300]); continue;
    }
    if (c.k) W.push({ arm: side(LEAD.includes(c.k)), kind: KIND[c.k], n: 1, a: c.t - 100, b: nx(c) - 100, call: true });
    else if (c.do?.startsWith("fast:")) W.push({ arm: side(LEAD.includes(c.key)), kind: KIND[c.key], n: c.n, a: c.t + 800, b: nx(c), fast: true });
    else if (c.burst) W.push({ arm: side(LEAD.includes(c.burst)), kind: KIND[c.burst], n: T._n?.[set]?.[c.burst + ":" + c.tag] ?? Math.max(c.n, c.hits.length), a: c.t - 300, b: c.end ?? nx(c), fast: true });
    else if (c.do) W.push({ kind: "none", a: c.t, b: nx(c) });
    else if (c.chin) end = c.t;
  }
  if (T._combo?.[set]) { for (const [s, k] of T._combo[set].hits) W.push({ arm: side(LEAD.includes(k)), kind: KIND[k], n: 1, a: s * 1000 - 280, b: s * 1000 + 280, t: s * 1000, combo: true }); ignore.push(...T._combo[set].ignore.map(([a, b]) => [a * 1000, b * 1000])); }
  for (const x of T._extra?.[set] || []) W.push({ arm: side(LEAD.includes(x.k)), kind: KIND[x.k], n: 1, a: x.t * 1000 - 400, b: x.t * 1000 + 400, t: x.t * 1000 }); // מכות אמיתיות בלי קריאה (נראו בסרטון)
  if (lab) { for (const [s, k] of lab.hits) W.push({ arm: side(LEAD.includes(k)), kind: KIND[k], n: 1, a: s * 1000 - 280, b: s * 1000 + 280, t: s * 1000 }); ignore.push(...lab.ignore.map(([a, b]) => [a * 1000, b * 1000])); } // 7.7: סט מאמן שסומן: כל מה שבין המכות (גארד, קפיצות, טעינה) הוא "בלי מכה"
  else if (co) for (const c of C) for (const k of c.k) W.push({ arm: side(LEAD.includes(k)), kind: KIND[k], n: 1, a: c.t + 200, b: nx(c) + 200, coach: c.k.length });
  const det = { "4.9": [], "5.6": [] };
  for (const a of ["L", "R"]) for (const v of ["4.9", "5.6"]) for (const k of ["straight", "hook", "upper"]) {
    const c = k === "straight" ? new StraightCounter(ARM[a], v === "4.9" ? { lift: 0.2 } : {}) : v === "4.9" ? new CycleCounter(ARM[a], k) : new BentCounter(ARM[a], k, {}, ...(folds[set] ? [folds[set]] : []));
    c.start(fr[0].t);
    for (const { f, b } of gated(fr, ARM[a], m.video.w, m.video.h)) if (c.update(f.w, f.t, vis(f.lm, 27) > 0.5 && vis(f.lm, 28) > 0.5, guardArm(f.lm, ARM[a][2], b.torso, m.video.w, m.video.h))) det[v].push([a, k, Math.round(c.hitT ?? f.t)]);
  }
  sets.push({ set, ver: m.ver, orth, exam: co && !lab, W, ignore, end, det, t: fr.map((f) => f.t), w: fr.map((f) => PTS.flatMap((i) => [f.w[i].x, f.w[i].y, f.w[i].z].map((x) => +x.toFixed(4)))), q: fr.map((f) => { const L = f.lm, a = m.video.h / m.video.w, X = (i) => [L[i].x, L[i].y * a], s = [11, 12, 23, 24].map(X), o = [(s[0][0] + s[1][0]) / 2, (s[0][1] + s[1][1]) / 2], k = Math.hypot(o[0] - (s[2][0] + s[3][0]) / 2, o[1] - (s[2][1] + s[3][1]) / 2) || 1; return [0, 11, 12, 13, 14, 15, 16].flatMap((i) => { const p = X(i); return [+((p[0] - o[0]) / k).toFixed(3), +((p[1] - o[1]) / k).toFixed(3)]; }); }), v: fr.map((f) => PTS.map((i) => +f.lm[i].visibility.toFixed(2))) });
}
fs.writeFileSync(out, JSON.stringify(sets)); console.log(sets.length, "סטים", sets.map((s) => `${s.set.replace("_data", "")}:${s.W.length}`).join(" "));
