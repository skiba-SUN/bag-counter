// מאפיינים של כל מקטע תנועה (הוק / אפרקט / ישרה / לא מכה), כדי לבדוק מה מפריד ביניהם. node qa/feat.mjs <תיקיית נתונים> [קובץ פלט]
import fs from "fs";
import { ARM, CycleCounter, toBody, armMetrics, guardArm } from "../counters.js";
import { loadFrames, gated } from "./lib.mjs";
const dir = process.argv[2], truth = JSON.parse(fs.readFileSync(new URL("./truth.json", import.meta.url), "utf8"));
export function segments(file, armKey, W0) {
  const m = JSON.parse(fs.readFileSync(`${dir}/${file}`, "utf8")), W = m.video.w, H = m.video.h;
  const arm = ARM[(m.settings.stance === "orth") === (armKey === "lead") ? "L" : "R"], [s, e, w] = arm;
  const c = new CycleCounter(arm, "hook"), fr = loadFrames(m).filter((f) => f.ph === "O" || f.ph === "E"), out = [];
  c.start(fr[0]?.t ?? 0); let cur = null, sg = null;
  for (const { f } of gated(fr, arm, W, H)) {
    const legs = f.lm[27].visibility > 0.5 && f.lm[28].visibility > 0.5; c.update(f.w, f.t, legs);
    if (c.seg && c.seg !== sg) { sg = c.seg; cur = []; }
    if (sg && cur) {
      const B = toBody(f.w), a = armMetrics(f.w, arm), L = a.len || 1, v = ["x", "y", "z"].map((k) => (B[w][k] - B[s][k]) / L), dv = v.map((x, i) => x - c.g[i]);
      cur.push({ t: f.t, dx: dv[0] * c.sign, dy: dv[1], dz: dv[2], d: Math.hypot(...dv), ang: a.angle, reach: a.reach, el: (B[s].y - B[e].y) / L, fv: (B[e].y - B[w].y) / L, wh: (B[s].y - B[w].y) / L, legs });
    }
    if (sg && !c.seg) { if (cur.length > 1) out.push({ frames: cur, sg }); sg = cur = null; }
  }
  return out;
}
const rows = [], mx = (fs, k) => Math.max(...fs.map((f) => f[k])), mn = (fs, k) => Math.min(...fs.map((f) => f[k]));
for (const [key, t] of Object.entries(truth)) {
  if (key.startsWith("_") || t.file) continue;
  for (const { frames: F, sg } of segments(key, t.arm)) {
    const pk = F.reduce((a, b) => (b.d > a.d ? b : a)), px = F.reduce((a, b) => (b.dx > a.dx ? b : a)), T = pk.t / 1000;
    if ((t.ignore || []).some(([a, b]) => T >= a && T <= b)) continue;
    const hit = t.hits.some((h) => Math.abs(h - T) <= (t.tol || 0.35)), n = t.kind || "straight";
    rows.push({ set: key.slice(0, 5) + key.match(/_(\d+)\./)[1], lab: hit ? n : "none", T: +T.toFixed(1), dur: Math.round(F.at(-1).t - F[0].t), dx: mx(F, "dx"), out: -mn(F, "dx"), up: -mn(F, "dy"), dn: mx(F, "dy"), dzmax: mx(F, "dz"), dzmin: mn(F, "dz"), elmax: mx(F, "el"), elpk: pk.el, elx: px.el, fvx: px.fv, fvpk: pk.fv, whmax: mx(F, "wh"), angpk: pk.ang, angx: px.ang, angmin: mn(F, "ang"), reach: mx(F, "reach"), lift: sg.lift });
  }
}
fs.writeFileSync(process.argv[3] || "feat.json", JSON.stringify(rows));
const F = ["dur", "dx", "out", "up", "dn", "dzmax", "dzmin", "elmax", "elpk", "elx", "fvx", "fvpk", "whmax", "angpk", "angx", "angmin", "reach", "lift"], q = (a, p) => { a.sort((x, y) => x - y); return a[Math.floor(p * (a.length - 1))]; };
const G = {}; for (const r of rows) (G[r.lab + " " + (r.lab === "straight" ? "" : r.set)] ||= []).push(r);
for (const [g, R] of Object.entries(G)) console.log("\n" + g, R.length, "\n " + F.map((k) => `${k} ${[0.1, 0.5, 0.9].map((p) => q(R.map((r) => r[k]), p).toFixed(2)).join("/")}`).join(" · "));
