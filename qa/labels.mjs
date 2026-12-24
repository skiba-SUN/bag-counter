// כל הסטים עם אמת: truth.json (סומן בעין) + סטים מודרכים (מה שהקול קרא). hits: { arm, kind, a, b } = חלון הזמן של המכה במ"ש
import fs from "fs";
const T = JSON.parse(fs.readFileSync(new URL("./truth.json", import.meta.url), "utf8")), KIND = { jab: "straight", cross: "straight", lhook: "hook", rhook: "hook", lupper: "upper", rupper: "upper" };
export function* labelled(dir) {
  const side = (m, lead) => ((m.settings.stance === "orth") === lead ? "L" : "R"), read = (f) => JSON.parse(fs.readFileSync(`${dir}/${f}`, "utf8"));
  for (const [set, t] of Object.entries(T)) {
    if (set[0] === "_" || t.file) continue;
    const m = read(set), arm = side(m, t.arm === "lead"), tol = (t.tol || 0.35) * 1000, mk = (kind, tl) => (h) => ({ arm, kind, t: h * 1000, a: h * 1000 - tl, b: h * 1000 + tl });
    yield { set, m, arm, ignore: t.ignore || [], end: Infinity, hits: [...t.hits.map(mk(t.kind || "straight", tol)), ...["hook", "upper"].flatMap((k) => (T[`${k}check:${set}`]?.hits || []).map(mk(k, 800)))] };
  }
  for (const set of fs.readdirSync(dir).filter((f) => /^guided.*_data_.*\.json$/.test(f) && !/\(\d\)/.test(f)).sort()) {
    // תנועה מוקדמת מדי או ארוכה מדי = תזוזה או יד מוסתרת, לא תגובה לקריאה
    const m = read(set), C = m.guide.calls, good = (c) => c.start - c.t >= 800 && c.end - c.start <= 1500, all = C.filter((c) => c.k && c.ok), calls = all.filter(good); const base = { set, m, ignore: [], end: Infinity };
    if (["none", "chin"].includes(m.guide.part)) { yield { ...base, arm: "L", hits: [] }; yield { ...base, arm: "R", hits: [] }; continue; } // כל זיהוי כאן הוא טעות. רצף מהיר נבדק לפי כמות ב-qa/guided.mjs
    if (!calls.length) continue;
    const isLead = (k) => ["jab", "lhook", "lupper"].includes(k);
    yield { set, m, arm: side(m, isLead(calls[0].k)), ignore: C.filter((c) => c.k && !calls.includes(c)).map((c) => [c.t / 1000, (C.find((x) => x.t > c.t)?.t ?? c.t + 8000) / 1000]), end: C.find((c) => c.chin)?.t ?? Infinity, hits: calls.map((c) => ({ arm: side(m, isLead(c.k)), kind: KIND[c.k], call: true, t: c.peak, a: c.t + 100, b: (C.find((x) => x.t > c.t)?.t ?? 1e12) + 100 })) };
  }
}
