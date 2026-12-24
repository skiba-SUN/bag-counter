// סימולציה של הסט המודרך בלי מצלמה: מתאמן מדומה שמגיב לקריאות. node qa/guide_sim.mjs
import { ARM } from "../counters.js";
import { GuideRun, program, TEXT } from "../guide.js";
import fs from "fs";
const clips = JSON.parse(fs.readFileSync(new URL("../audio/clips.json", import.meta.url), "utf8")); let bad = 0;
const ok = (c, t) => { if (!c) { bad++; console.log("❌", t); } };
for (const k in TEXT) ok(clips[k] === TEXT[k] && fs.existsSync(new URL(`../audio/${k}.mp3`, import.meta.url)), "קליפ חסר: " + k);
const base = Array(33).fill(0).map(() => ({ x: 0, y: 0, z: 0 }));
Object.assign(base, { 11: { x: .18, y: -.5, z: 0 }, 12: { x: -.18, y: -.5, z: 0 }, 13: { x: .2, y: -.25, z: -.05 }, 14: { x: -.2, y: -.25, z: -.05 }, 15: { x: .1, y: -.5, z: -.15 }, 16: { x: -.1, y: -.5, z: -.15 }, 23: { x: .1, y: 0, z: 0 }, 24: { x: -.1, y: 0, z: 0 } });
const armOf = (k) => ARM[["jab", "lhook", "lupper"].includes(k) ? "L" : "R"];
function run(part, { react = () => 1300, guard = () => true } = {}) {
  let face = 0, now = 0, hit = null, n = 0; const said = [], g = new GuideRun(part, armOf, { say: (k) => { said.push(k); return 1500; }, cue: (k) => { const d = react(n++); hit = d == null ? null : { t: now + d, w: armOf(k)[2] }; }, seen: () => {} });
  g.begin(0);
  for (; !g.done && now < 400000; now += 33) {
    const w = base.map((p) => ({ ...p })); for (const p of [w[15], w[16]]) { p.x += (Math.random() - .5) * .02; p.y += (Math.random() - .5) * .02; }
    if (hit && now >= hit.t && now < hit.t + 400) { const f = Math.sin(Math.PI * (now - hit.t) / 400); w[hit.w].y += .3 * f; w[hit.w].z -= .25 * f; }
    const F = g.cur?.face ?? face; face = F; const q = ((F || 0) * Math.PI) / 180, turned = w.map((p) => ({ x: p.x * Math.cos(q) - p.z * Math.sin(q), y: p.y, z: p.z * Math.cos(q) + p.x * -Math.sin(q) })); // המתאמן מסתובב לזווית שביקשו
    g.update(turned, now, guard(now), false);
  }
  return { g, said, sec: now / 1000, m: g.meta(0) };
}
for (const test of ["angles", "fast", "none", "chin"]) program(["rear", "lead"], test).forEach((p) => { const r = run(p, { face: true }), fc = r.m.calls.filter((c) => c.face != null); ok(fc.length === p.steps.filter((s) => s.face != null).length && fc.every((c) => c.ok && Math.abs(c.yaw - c.face) < 22), `${p.name}: לא חיכה לזווית ${JSON.stringify(fc)}`); ok(r.g.done && r.g.ok === r.g.total, `${p.name}: ${r.g.ok}/${r.g.total}`); console.log(p.name.padEnd(12), `${r.g.ok}/${r.g.total}`, r.sec.toFixed(0) + " שנ׳", r.said.join(" ")); });
for (const sides of [["rear", "lead"], ["rear"], ["lead"]]) {
  const P = program(sides); ok(P.length === sides.length * 3, "מספר חלקים"); ok(P.flatMap((p) => p.steps).filter((s) => s.chin).length === 1, "סנטר פעם אחת");
  P.forEach((p) => { const r = run(p); ok(r.g.done && r.g.ok === 12 && r.m.calls.filter((c) => c.k).length === 12, `${p.name}: ${r.g.ok}/12`); console.log(p.name.padEnd(10), `${r.g.ok}/12`, r.sec.toFixed(0) + " שנ׳", r.said.join(" ")); });
}
const p0 = program(["rear"])[0];
let r = run(p0, { react: (n) => (n === 2 ? null : 1300) }); ok(r.g.ok === 12 && r.m.calls.filter((c) => c.try === 2).length === 1, "פספוס אחד: חוזרים על הקריאה"); console.log("פספוס אחד", r.g.ok, r.sec);
r = run(p0, { react: () => null }); ok(r.g.done && r.g.ok === 0 && r.g.n === 12, "לא זורק בכלל: מגיע לסוף"); console.log("לא זורק", r.g.n, r.sec);
r = run(p0, { guard: () => false }); ok(r.g.done && r.g.ok === 12, "גארד לא מזוהה: ממשיך אחרי 10 שניות"); console.log("בלי גארד", r.g.ok, r.sec);
console.log(bad ? `❌ ${bad} כשלים` : "✅ הכל עבר"); process.exit(bad ? 1 : 0);
