// מאמן קורא מכות: כמה קריאות היו נתפסות. אותו חלון זמן והכרעה כמו באפליקציה. node qa/coach.mjs <תיקיית נתונים> [clipMs=1900]
import fs from "fs";
import { ARM, StraightCounter, CycleCounter, guardArm, vis } from "../counters.js";
import { BentCounter } from "../strike.js";
import { loadFrames, gated } from "./lib.mjs";
const dir = process.argv[2], clip = +process.argv[3] || 1900, RIVAL = { jab: "cross", cross: "jab", lhook: "lupper", lupper: "lhook", rhook: "rupper", rupper: "rhook" };
for (const f of fs.readdirSync(dir).filter((f) => /^coach_data_.*\.json$/.test(f))) {
  const m = JSON.parse(fs.readFileSync(`${dir}/${f}`, "utf8")), lead = m.settings.stance === "orth" ? "L" : "R", rear = lead === "L" ? "R" : "L", fr = loadFrames(m).filter((x) => x.ph === "O");
  for (const [nm, C, lim] of [["4.9", CycleCounter, () => 2000], ["4.9 + זמן", CycleCounter, (n) => clip + (n > 1 ? 3500 : 2200)], ["5.0", BentCounter, (n) => clip + (n > 1 ? 3500 : 2200)]]) {
    const hits = [];
    for (const k of Object.keys(RIVAL)) {
      const arm = ARM[["jab", "lhook", "lupper"].includes(k) ? lead : rear], c = /jab|cross/.test(k) ? new StraightCounter(arm) : new C(arm, /hook/.test(k) ? "hook" : "upper"); c.start(fr[0].t);
      for (const { f: x, b } of gated(fr, arm, m.video.w, m.video.h)) if (c.update(x.w, x.t, vis(x.lm, 27) > 0.5 && vis(x.lm, 28) > 0.5, guardArm(x.lm, arm[2], b.torso, m.video.w, m.video.h))) hits.push({ k, t: c.hitT, at: x.t, sc: c.hitScore });
    }
    hits.sort((a, b) => a.at - b.at).forEach((h, i) => { const o = hits.slice(0, i).find((x) => x.k === RIVAL[h.k] && !x.drop && Math.abs(x.t - h.t) < 300); if (o) (o.sc >= h.sc ? h : o).drop = true; });
    const miss = [], ok = m.coach.calls.filter((c, i) => { const end = Math.min(m.coach.calls[i + 1]?.t ?? Infinity, c.t + lim(c.k.length)), need = [...c.k]; for (const h of hits) if (!h.drop && h.t > c.t + 100 && h.at + 300 < end + 300 && need.includes(h.k)) need.splice(need.indexOf(h.k), 1); if (need.length) miss.push(c.k.join("+")); return !need.length; }).length;
    console.log(f, nm.padEnd(10), `${ok}/${m.coach.calls.length}`, "| לא נתפסו:", miss.join(" "));
  }
}
