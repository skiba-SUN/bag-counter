// בנק הרשתות (עדן 28.12: "בין 3 ל-5 רשתות לבדיקה, ככה שתמיד אפשר לחזור אחורה"). עד 5 רשתות ידיים, על אותן מכות.
// node qa/nets.mjs <תיקיית נתונים>          · כל הבנק: מה שאף רשת לא ראתה באימון, ואז כל ההקלטות המסומנות
// V=1 node qa/nets.mjs <תיקייה>             · גם אילו מכות כל רשת הרוויחה והפסידה מול זו שבאוויר
// לוקח כ-45 דקות. מחליפים כשבכל קבוצה הנכונות לא ירדו והמיותרות לא עלו, ובסך הכול יש שיפור (W-286)
// להחליף רשת: להעתיק אותה ל-tcn_net.js, להריץ qa/regress.mjs, ולעדכן live ב-qa/nets/nets.json. הישנה נשארת בבנק
import fs from "fs"; import { MotionNet } from "../tcn.js"; import { rawFrames } from "../feedback.js"; import { findSet } from "./lib.mjs";
const dir = process.argv[2], at = (f) => new URL(`./nets/${f}`, import.meta.url), json = (u) => JSON.parse(fs.readFileSync(u, "utf8")), { live, nets } = json(at("nets.json")), REAL = json(at("real.json")), T = json(new URL("./truth.json", import.meta.url));
const KIND = { jab: "straight", cross: "straight", lhook: "hook", rhook: "hook", lupper: "upper", rupper: "upper" }, LEAD = ["jab", "lhook", "lupper"];
const COACH = ["12-26_101514", "12-26_200116", "12-26_230625", "12-27_12056", "12-27_12356", "12-28_103002", "12-28_192147", "12-28_192352"].map((k) => `coach_data_${k}.json`), TEST = /flow_exam|free_data_12-28/; // אף רשת לא התאמנה עליהם
const sets = [...COACH.map((f) => [f, null, "new"]), ...Object.entries(T._combo).map(([f, t]) => [f, t, TEST.test(f) ? "new" : /down_/.test(f) ? "down" : "old"]), ...Object.entries(T._coach).filter(([f]) => f !== "_about").map(([f, t]) => [f, t, "old"])].map(([f, t, group]) => { const d = json(findSet(dir, f)); return { f, t, group, calls: d.coach?.calls, orth: d.settings.stance === "orth", F: rawFrames(d.raw, /12-28/.test(f) ? "OEGLCF" : "OE") }; });
// לכל מכה: ok / סוג אחר / miss. ולכל מיותרת: שורה
function score(net) {
  const R = {}, fp = [];
  for (const s of sets) {
    const H = [15, 16].flatMap((arm) => { const N = new MotionNet(net, arm), who = (arm === 15) === s.orth ? "lead" : "rear"; return s.F.flatMap((x) => N.push(x.w, x.lm, x.t)).map((h) => ({ t: h.t, kind: h.kind, who })); }).sort((a, b) => a.t - b.t), used = new Set(), put = (id, h) => { R[`${s.group}|${s.f}|${id}`] = h ? h.kind : "miss"; };
    if (s.t) { // סומן מהפריימים: הזוגות הקרובים קודם
      const P = s.t.hits.flatMap(([t, k], i) => H.map((h, j) => [Math.abs(h.t - t * 1000), i, j]).filter(([e, , j]) => e < 350 && H[j].who === (LEAD.includes(k) ? "lead" : "rear"))).sort((a, b) => a[0] - b[0]), got = {}; for (const [, i, j] of P) if (!(i in got) && !used.has(j)) { got[i] = H[j]; used.add(j); }
      s.t.hits.forEach(([t, k], i) => put(`${t}|${KIND[k]}`, got[i]));
      H.forEach((h, j) => { if (!used.has(j) && !s.t.ignore.some(([a, b]) => h.t > a * 1000 && h.t < b * 1000)) fp.push(`${s.group}|${s.f}|${(h.t / 1000).toFixed(1)}|${h.who} ${h.kind}`); });
    } else s.calls.forEach((c, i) => { // סט מאמן: מה שהתבקש, בין קריאה לקריאה
      const W = H.map((h, j) => [h, j]).filter(([h]) => h.t > c.t + 100 && h.t < (s.calls[i + 1]?.t ?? c.t + 6000) + 100);
      c.k.forEach((k, n) => { if (!KIND[k]) return; const who = LEAD.includes(k) ? "lead" : "rear", free = W.filter(([h, j]) => !used.has(j) && h.who === who), m = free.find(([h]) => h.kind === KIND[k]) || free[0]; if (m) used.add(m[1]); put(`${(c.t / 1000).toFixed(1)}.${n}|${KIND[k]}`, m?.[0]); });
      for (const [h, j] of W) if (!used.has(j) && !(REAL[s.f] || []).some(([t, w]) => w === h.who && Math.abs(t - h.t) < 350)) fp.push(`${s.group}|${s.f}|${(h.t / 1000).toFixed(1)}|${h.who} ${h.kind}`);
    });
  }
  return { R, fp };
}
const good = (r, id) => r.R[id] === id.split("|").at(-1), out = []; for (const n of nets) out.push({ ...n, r: score((await import(at(n.file))).TCN) }); const L = out.find((n) => n.name === live).r;
for (const [g, title] of [["new", "לא היה באימון של אף רשת (המבחן ההוגן)"], ["down", "ידיים למטה"], ["old", "הקלטות ישנות, רובן היו באימון"]]) {
  const ids = Object.keys(L.R).filter((id) => id.startsWith(g)); console.log(`\n${title}: ${ids.length} מכות`);
  for (const { name, seen, r } of out) { const up = ids.filter((id) => good(r, id) && !good(L, id)), dn = ids.filter((id) => !good(r, id) && good(L, id)), ok = ids.filter((id) => good(r, id)).length;
    console.log(`  ${name === live ? "🟢" : "  "} ${name.padEnd(12)} נכון ${ok} · פספוס ${ids.filter((id) => r.R[id] === "miss").length} · סוג ${ids.filter((id) => !good(r, id) && r.R[id] !== "miss").length} · מיותרות ${r.fp.filter((f) => f.startsWith(g)).length}${name === live ? "" : ` | מול זו שבאוויר: +${up.length} −${dn.length}`}${g === "down" && seen?.includes("down") ? " (ראתה באימון)" : ""}`);
    if (process.env.V && name !== live) { for (const id of up) console.log("      +", id); for (const id of dn) console.log("      −", id, "→", r.R[id]); } }
}
