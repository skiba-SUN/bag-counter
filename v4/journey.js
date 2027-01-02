// מנוע המסלול (עדן 31.12.2026: "מסלול ברור... וכשיש מספיק הצלחה, האפליקציה מעדכנת אותו שהוא מוכן לעלות לשלב הבא"). מקבל אירועים, מחזיר באיזה שלב, מה חסר ומה נפתח.
// בלי מסך ובלי שעון: אותה היסטוריה נותנת תמיד אותו מצב, ולכן אפשר לבנות אותו מחדש. נבדק ב-qa/journey.mjs
// אירועים: { e: "cam", ok } · { e: "ask", k: [מה ביקשנו], ok: 1/0/null, body: כל הגוף נראה, yaw, got, sub: [[מקום, מה נראה]], why, x: בדיקה, p } · { e: "fix", goal, ok, of } · { e: "exam", goal, ok, of } · { e: "did", id } · { e: "told", s }. לכולם t
import { CFG, STAGES, THINGS } from "./journey_cfg.js";
import { angleOf } from "./coach.js";
export const PATH_END = STAGES.length;
const GOALS = STAGES.flatMap((s, i) => s.goals.map((g) => ({ ...g, stage: i }))), byId = Object.fromEntries(GOALS.map((g) => [g.id, g])), goalOf = (k) => GOALS.find((g) => g.ks?.some((x) => x.join() === k.join()));
export const goalInfo = (id) => byId[id];
export const fresh = () => ({ v: 1, n: 0, stage: 0, goals: Object.fromEntries(GOALS.map((g) => [g.id, { win: [], tries: 0, fixes: 0, st: null }])), opened: [], told: [], prof: {} });
const need = (g) => CFG.need[g.need], met = (s, i) => { const S = STAGES[i], n = S.goals.filter((g) => s.goals[g.id].st).length; return n >= (S.any || S.goals.length); };
function profile(s, e) { // לכל מכה וזווית: כמה ביקשנו, כמה נקלט, במה התבלבל. רק כשיודעים מה היה
  if (e.ok == null || !e.body) return; const sub = new Map(e.sub || (e.ok ? [] : e.k.length === 1 ? [[0, e.got || ""]] : [])), an = Math.abs(angleOf(e.yaw || 0)); if (!e.ok && !sub.size) return; // קומבינציה שנפלה בלי לדעת איפה: לא מאשימים אף מכה
  e.k.forEach((k, i) => { const P = (s.prof[k] ||= { n: 0, ok: 0, got: {}, an: {} }), A = (P.an[an] ||= { n: 0, ok: 0 }), good = !sub.has(i); P.n++; A.n++; if (good) { P.ok++; A.ok++; } else { const g = sub.get(i) || "none"; P.got[g] = (P.got[g] || 0) + 1; } });
}
// צעד אחד. משנה את המצב, ומחזיר את השלבים שנגמרו עכשיו (מה שהם פותחים: STAGES[i].opens)
export function step(s, e) {
  if (!e?.e) return []; const G = s.goals;
  if (e.e === "cam") { const g = G.cam; g.tries++; if (e.ok) g.st = "ok"; else if (!g.st && g.tries >= CFG.camTries) g.st = "soft"; }
  else if (e.e === "ask") {
    if (!Array.isArray(e.k)) return []; profile(s, e); const d = goalOf(e.k), g = d && G[d.id];
    if (g && d.stage <= s.stage && !["ok", "exam"].includes(g.st)) { g.tries++; if (e.ok != null && e.body) { g.win.push(e.ok ? 1 : 0); if (g.win.length > need(d).of) g.win.shift(); if (g.win.reduce((a, b) => a + b, 0) >= need(d).ok) g.st = "ok"; } }
  } else if (e.e === "fix") { const g = G[e.goal]; if (!g) return []; g.fixes++; g.tries = 0; if (!g.st && g.fixes >= CFG.fixes) g.st = "soft"; }
  else if (e.e === "exam") { const g = G[e.goal]; if (!g) return []; if (e.of && e.ok / e.of >= CFG.exam.ok / CFG.exam.n && g.st !== "ok") g.st = "exam"; }
  else if (e.e === "did") { const g = G[e.id]; if (!g) return []; g.st = "ok"; }
  else if (e.e === "told") { if (!s.told.includes(e.s)) s.told.push(e.s); }
  else return [];
  s.n++; const out = []; while (s.stage < PATH_END && met(s, s.stage)) { out.push(s.stage); s.opened.push([s.stage, e.t]); s.stage++; } return out; // מה שנפתח לא ננעל
}
export function replay(ev, base = null) { const s = base ? structuredClone(base) : fresh(); for (const e of ev) step(s, e); return s; }
// מה עכשיו: { do: cam / practice / fix / did / end, goal }
export function next(s) {
  if (s.stage >= PATH_END) return { do: "end" }; const S = STAGES[s.stage], g = S.goals.filter((g) => !s.goals[g.id].st).sort((a, b) => (S.any ? s.goals[a.id].fixes - s.goals[b.id].fixes : 0))[0]; // כשאפשר לבחור, קודם מה שעוד לא נכשל
  if (g.id === "cam") return { do: "cam", goal: "cam" }; if (g.did) return { do: "did", goal: g.id };
  return { do: s.goals[g.id].tries >= need(g).of ? "fix" : "practice", goal: g.id };
}
export const left = (s, id) => { const d = byId[id], g = s.goals[id]; return g.st ? 0 : !d.need ? 1 : Math.max(1, need(d).ok - g.win.reduce((a, b) => a + b, 0)); }; // כמה הצלחות עוד חסרות
export const caught = (s, id) => { const w = s.goals[id].win; return [w.reduce((a, b) => a + b, 0), w.length]; };
export const known = (s) => [...new Set(GOALS.filter((g) => g.ks && (s.stage >= PATH_END || (s.goals[g.id].st && g.stage <= s.stage))).flatMap((g) => g.ks.flat()))]; // מכות שכבר נפתחו לו. רק עליהן בנויים המאמן, השרשרת והאימון שלו
export const openFor = (s) => STAGES.slice(0, s.stage).flatMap((x) => x.opens);
export const learning = (s) => GOALS.filter((g) => s.goals[g.id].st === "soft" && g.ks).map((g) => g.id); // "עוד לומד אותה"
export const lockText = (o) => THINGS[o]?.[2] || "";
// חיזוק: עד שתי מכות שנקלטות פחות מהשאר, ורק אם ביקשנו מספיק כדי לדעת
export function weakest(s, ks = known(s)) { const R = ks.map((k) => [k, s.prof[k]]).filter(([, p]) => p?.n >= CFG.weak.min).map(([k, p]) => [k, p.ok / p.n]); if (R.length < 2) return []; return R.filter(([k, r]) => { const o = R.filter((x) => x[0] !== k); return r < o.reduce((a, x) => a + x[1], 0) / o.length - CFG.weak.gap; }).sort((a, b) => a[1] - b[1]).slice(0, 2).map((x) => x[0]); }
// לכל סט מצורפים האירועים שלו (ev) והמצב שאחריהם (at). בונים מחדש מכל הקבצים, בכל סדר ובלי כפולים. חסרים קבצים: יוצאים מנקודת השמירה המאוחרת ביותר
export function rebuild(blocks) {
  const key = (e) => e.t + e.e + (e.k || e.goal || e.id || e.s || ""), m = new Map(); for (const b of blocks) for (const e of b?.ev || []) if (e?.e && e.t) m.set(key(e), e);
  const ev = [...m.values()].sort((a, b) => a.t - b.t), s = replay(ev), at = blocks.map((b) => b?.at).filter((x) => x?.v === 1).sort((a, b) => b.n - a.n)[0]; return at && at.n > s.n ? structuredClone(at) : s;
}
export const shrink = ({ base, ev }, max = 600) => (ev.length <= max ? { base, ev } : { base: replay(ev.slice(0, -max), base), ev: ev.slice(-max) }); // הזיכרון של הטלפון קטן: הישן מתקפל למצב אחד
