// ריצה של שלב במסלול: מה אומרים, מה מבקשים, ומה לומדים מכל בקשה (עדן 31.12.2026). ההרצה עצמה היא GuideRun, כמו במסלול האורח. בלי DOM
import { CFG, STAGES } from "./journey_cfg.js"; import { goalInfo, next, known } from "./journey.js"; import { fixParts, align } from "./coach.js"; import { isLeg } from "./knee.js"; import { GuideRun } from "./guide.js"; import { LS } from "./env.js"; import { fresh, step, replay, shrink } from "./journey.js";
const id = (ks) => "cx:" + ks.join(), sayKey = (ks) => "j_" + (ks.length === 1 ? ks[0] : ks.join("_"));
export const PATH_TEXT = {
  j_place: "תעמיד את הטלפון לאורך, בגובה המותן, שניים עד שלושה מטר ממך. כל הגוף בתמונה", j_hi: "אני אומר מה לזרוק, ואתה זורק. חבטה, קלטתי את המכה. פעמון, הצלחת. זמזום, לא",
  j_jab: "ג'ב. היד הקדמית ישר קדימה, ומיד חוזרת לפנים. שוב ושוב, בקצב שלך", j_cross: "קרוס. היד האחורית ישר קדימה, והירך מסתובבת איתה. בקצב שלך", j_jab_cross: "עכשיו ביחד. ג'ב, קרוס, וחזרה לפנים",
  j_lhook: "הוק ביד הקדמית. המרפק בגובה הכתף, והיד באה מהצד", j_rhook: "הוק ביד האחורית. אותו דבר, מהצד השני", j_lupper: "אפרקט ביד הקדמית. מלמטה למעלה, קרוב לגוף", j_rupper: "אפרקט ביד האחורית. מלמטה למעלה, קרוב לגוף",
  j_jab_cross_lhook: "שלוש ברצף. ג'ב, קרוס, הוק", j_cross_lhook_cross: "קרוס, הוק, קרוס", j_rknee: "ברך אחורית. ישר קדימה, והירך נדחפת לפנים", j_lknee: "ברך קדמית. ישר קדימה", j_rteep: "טיפ ברגל האחורית. מרימים ברך, ודוחפים עם כף הרגל", j_lteep: "טיפ ברגל הקדמית. מרימים ברך, ודוחפים", j_rlow: "לואו קיק ברגל האחורית, לגובה הירך", j_llow: "לואו קיק ברגל הקדמית, לגובה הירך",
  j_exam: "בדיקה קצרה. חמש מכות מכל סוג", j_three: "אני צריך עוד שלוש כאלה", j_got: "קלטתי", j_outof: "מתוך", j_soft: "אני עוד לומד את זה. ממשיכים הלאה", j_stop: "עוצרים כאן. הכול שמור", j_go_on: "ממשיכים",
  jo_1: "כל הכבוד. נפתחו לך ג'ב קרוס, והמאמן", jo_2: "כל הכבוד. נפתחו לך קומבינציות של שלוש, ומשחק השרשרת", jo_3: "כל הכבוד. נפתחו לך אימון משלך, והשיאים", jo_4: "כל הכבוד. נפתח לך מצב זוגות", jo_5: "סיימת את המסלול. הכול פתוח",
};
const legs = (d) => d.ks.some((k) => k.some(isLeg));
export function practicePart(s, goal, live) { // live() = המצב העדכני. נגמר ברגע שיש מספיק, או כשצריך סשן שיפורים
  const d = goalInfo(goal), g = s.goals[goal], first = !g.tries && !g.fixes && !g.win.length, multi = d.ks.length > 1, enough = () => { const L = live(), x = L.goals[goal]; return !!x.st || next(L).do === "fix"; }, steps = [], of = CFG.need[d.need].of;
  const intro = (k) => (first ? { say: sayKey(k), hold: 1, sets: k[0] } : k.length > 1 ? { say: id(k), hold: 1 } : { name: k[0] });
  if (d.need === "combo") for (const k of [...d.ks, ...d.ks]) steps.push(intro(k), { combo: k, id: id(k), n: multi ? of / 2 : of });
  else { for (const k of d.ks) steps.push(intro(k), ...Array(multi ? of / 2 : of).fill(0).map(() => ({ rep: k[0], tag: "" }))); for (let i = 0; i < 4; i++) steps.push({ rep: d.ks[i % d.ks.length][0], tag: "" }); }
  return { k: d.ks[0].find((x) => !isLeg(x)) || "jab", name: "path_" + goal, title: d.name, path: true, goal, legs: legs(d), swingLow: goal === "low", steps, enough, intro: goal === "jab" && first ? "j_hi" : null };
}
export function examPart(s) { // "אני כבר מתאמן": 5 מכל סוג, כל מה שפותח את השלב הנוכחי
  const at = Math.max(1, s.stage); if (at >= STAGES.length) return null; const S = STAGES[at], G = S.goals.filter((g) => g.ks && !["ok", "exam"].includes(s.goals[g.id].st)).slice(0, S.any || 9); if (!G.length) return null;
  return { k: "jab", name: "path_exam" + at, title: "בדיקה קצרה", path: true, exam: G.map((g) => g.id), legs: G.some(legs), intro: "j_exam", steps: G.flatMap((g) => g.ks.flatMap((k) => (k.length > 1 ? [{ say: id(k), hold: 1 }, { combo: k, id: id(k), n: CFG.exam.n }] : [{ name: k[0] }, ...Array(CFG.exam.n).fill(0).map(() => ({ rep: k[0], tag: "" }))]))) };
}
// סשן שיפורים קצר, מאותו מנגנון של המאמן (fixParts): רק מכות שכבר נפתחו לו, ורק הבלבול שחזר הכי הרבה
export function fixPart(s, goal, asks) {
  const d = goalInfo(goal), L = asks.filter((a) => a.k && !a.ok && goalInfo(goal).ks.some((k) => k.join() === a.k.join())), kn = new Set([...known(s), ...d.ks.flat()]), by = new Map(); for (const a of L) { const sub = (a.sub || (a.got ? [[0, a.got]] : [])).filter(([, g]) => kn.has(g)), q = a.k.join() + "/" + sub.join("|"), x = by.get(q) || { a, sub, n: 0 }; x.n++; by.set(q, x); }
  const top = [...by.values()].sort((a, b) => !!b.sub.length - !!a.sub.length || b.n - a.n)[0], ask = top?.a.k || d.ks[0], doubt = { ask, sub: (top?.sub || []).map(([i, g]) => ({ i, got: g })), saw: [], yaw: top?.sub.length ? Math.round(top.a.yaw || 0) : 45, ok: false };
  if (Math.abs(doubt.yaw) < 25) doubt.yaw = 0; else doubt.yaw = doubt.yaw > 0 ? (doubt.yaw < 62 ? 45 : 75) : -45; const [p] = fixParts([doubt]); return { ...p, name: "path_fix_" + goal, path: true, goal, intro: "j_three" };
}
export function pathPart(s, asks, live) { const x = next(s); return x.do === "fix" ? fixPart(s, x.goal, asks) : x.do === "practice" ? practicePart(s, x.goal, live) : null; }
// מכל בקשה שנגמרה: אירוע אחד למנוע. קומבינציה: מה חסר ומה התבלבל לפי הסדר (align)
export function comboMiss(ask, hits, limb) { const a = align(ask, hits.filter((h) => h.k), limb, ask.length); if (a) return a.sub.map((x) => [x.i, x.got]); let j = 0; const out = []; ask.forEach((k, i) => { const q = hits.findIndex((h, n) => n >= j && h.k === k); if (q < 0) out.push([i, ""]); else j = q + 1; }); return out; }

// הזיכרון של המסלול בטלפון: היסטוריה קצרה ומצב. out = אירועים שעוד לא צורפו לקובץ של סט
const KEY = "journey";
export class Journey {
  constructor() { let D = null; try { D = JSON.parse(LS.getItem(KEY)); } catch {} this.base = D?.base || null; this.ev = Array.isArray(D?.ev) ? D.ev : []; this.out = Array.isArray(D?.out) ? D.out : []; this.s = replay(this.ev, this.base); }
  add(e) { e = { t: Date.now(), ...e }; if (this.ev.length && e.t <= this.ev.at(-1).t) e.t = this.ev.at(-1).t + 1; const op = step(this.s, e); this.ev.push(e); this.out.push(e); this.save(); return op; } // זמן עולה תמיד, כדי שהסדר יישמר גם בבנייה מחדש
  save() { ({ base: this.base, ev: this.ev } = shrink({ base: this.base, ev: this.ev })); try { LS.setItem(KEY, JSON.stringify({ base: this.base, ev: this.ev, out: this.out.slice(-600) })); } catch (e) { console.warn("journey", e); } }
  block() { const b = { ev: this.out, at: this.s }; this.out = []; this.save(); return structuredClone(b); } // מצורף לקובץ הנתונים של כל סט
  restore(s) { this.base = s; this.ev = []; this.out = []; this.s = structuredClone(s); this.save(); }
}

// שרשרת: מתחילים במכה אחת, וכל הצלחה מוסיפה עוד אחת. שתי טעויות מסיימות. מכה שלא נראתה מקבלת ניסיון חוזר
export const CHAIN_TEXT = { ch_in: "שרשרת. כל הצלחה מוסיפה מכה, עד שמונה. שתי טעויות, ונגמר", ch_again: "לא ראיתי את כולן. עוד פעם", ch_wrong: "זו מכה אחרת. עוד טעות אחת, ונגמר", ch_end: "נגמר. אורך השרשרת", ch_blind: "אני לא רואה טוב. עוצרים כאן", ch_top: "שמונה מכות. השרשרת הכי ארוכה", ch_same: "הצלחת שוב את אותו רצף", ch_miss: "הפעם לא קלטתי את כולן", ch_ask1: "יד אחת, אותו רצף שוב. שתי ידיים, מסיימים", ch_ask2: "יד ימין, אותו רצף. יד שמאל, רצף חדש. שתי ידיים, מסיימים", ch_ask3: "יד אחת, משחק חדש. שתי ידיים, מסיימים" };
// השאלה שבסוף כל תחנה ומשחק. אותה שפה בכולם: יד אחת ממשיכה, שתי ידיים מסיימות
export const MORE_TEXT = { m_more: "יד אחת, ממשיכים. שתי ידיים, מסיימים", m_next: "יד אחת, לשלב הבא. שתי ידיים, מסיימים", m_coach: "יד אחת, ממשיכים עם המאמן. שתי ידיים, מסיימים", m_bye: "לא ענית, אז סיימנו. הכול שמור" };
export const chainPart = (ks) => ({ k: ks.find((k) => !isLeg(k)) || "jab", name: "chain", title: "שרשרת", chain: true, ks, legs: ks.some(isLeg), intro: "ch_in", steps: [] });
const side = (k) => (/^(jab|l)/.test(k) ? "lead" : "rear");
export function chainNext(seq, ks, rnd = Math.random) { const p = seq.at(-1), L = ks.filter((k) => !p || (k !== p && (side(k) !== side(p) || (!isLeg(k) && !isLeg(p) && ks.length < 3)))), pool = L.length ? L : ks.filter((k) => k !== p), one = !p && ks.includes("jab") ? ["jab"] : pool.length ? pool : ks; return one[Math.floor(rnd() * one.length)]; } // מתחלפים בין צדדים: ככה גם זורקים באמת, וככה הזיהוי טוב יותר
// בסוף לא יוצאים לבד (עדן 2.1.2027): שואלים, והמתאמן עונה בהרמת יד. 8 הצליחו: אותו רצף שוב, או לסיים. אותו רצף הצליח פעמיים: אותו רצף, רצף חדש, או לסיים. נכשל בחזרה: שואלים שוב
const CUT_MS = 150000; // כל שתי דקות וחצי, בין רצפים, שומרים וממשיכים: הנתונים הגולמיים מוגבלים ל-4 דקות
export class ChainRun extends GuideRun {
  constructor(part, armOf, o) { super(part, armOf, o); const p = o.prev; this.o = o; this.seq = p?.keep ? [...p.seq] : []; this.keep = !!p?.keep; this.streak = p?.keep ? p.streak : 0; this.twice = !!(p?.keep && p.twice); this.best = p?.best || 0; this.games = p ? p.games : 1; this.wrong = 0; this.unseen = 0; this.st = "call"; this.rnd = o.rnd || Math.random; this.hs = []; this.total = 0; }
  begin(now, wait = 600) { this.t0 = now; this.at = now + wait; if (!this.seq.length) this.seq = [chainNext([], this.p.ks, this.rnd)]; if (!this.tell1("ch_in")) this.at = now + this.say("ch_in", true) + 300; }
  lead() {} // הפתיחה נאמרת ב-begin
  call(now) { this.cur = { combo: [...this.seq], id: id(this.seq), n: 1, reps: [], g: [], t: now, last: now, ...(this.keep && { again: true }) }; this.log.push(this.cur); this.hs = []; this.cur.said = this.say(id(this.seq), true); this.st = "go"; }
  get view() { const c = this.cur, ks = c?.combo || this.seq; return { ks, n: c ? c.g.length : 0, of: ks.length, c, g: c?.g, at: c ? at(ks, c.g) : 0 }; }
  update(world, now, guard, chin, seen, low, hits) {
    if (this.done) return; if (this.st === "call") { if (now >= this.at) this.call(now); return; }
    if (this.st === "end") { if (now >= this.at) this.ask2(now); return; } if (this.st === "ask") return;
    const c = this.cur, L = c.combo.length, limb = (k) => this.armOf(k)[2]; for (const h of hits || []) if (h.k && h.t > c.t + 100) { this.hs.push({ k: h.k, t: h.t, arm: h.arm }); c.last = Math.max(c.last, h.t); } this.hs.sort((a, b) => a.t - b.t); c.g = this.hs;
    if (align(c.combo, this.hs, limb, 0)) return this.end(c, now, "ok"); // הכול נראה: לא מחכים
    const quiet = this.hs.length ? now - c.last : 0, wait = c.combo.some(isLeg) ? 2400 : 1500, sub = align(c.combo, this.hs, limb, L); if (this.hs.length ? quiet > (sub ? 1000 : wait) + (isLeg(c.combo[L - 1]) ? 900 : 0) : now - c.t > c.said + 4500 + 400 * L) this.end(c, now, sub ? "wrong" : "unseen", sub?.sub.map((x) => [x.i, x.got]));
  }
  end(c, now, how, sub) {
    const ok = how === "ok", L = c.combo.length; c.ok = ok; c.end = now; c.how = how; c.reps.push({ ok, hits: [...this.hs] }); this.n++; this.cur = null; this.st = "call"; this.seen(ok, true, { ks: c.combo, hits: this.hs }); this.ask?.({ combo: c.combo, rep: c.reps[0], how, sub }, now);
    if (ok) this.ok++;
    if (this.keep) { this.streak = ok ? this.streak + 1 : 0; if (this.streak > 1) this.twice = true; return this.stop(now, ok ? "ch_same" : "ch_miss"); } // חוזר על רצף שכבר הצליח: אין כאן "עוד טעות אחת"
    if (ok) { this.unseen = 0; this.best = Math.max(this.best, L); if (L >= CFG.chain.max) { this.keep = true; this.streak = 1; return this.stop(now, "ch_top"); } this.seq.push(chainNext(this.seq, this.p.ks, this.rnd)); this.at = now + 900; return; }
    if (how === "wrong") { this.unseen = 0; if (++this.wrong >= CFG.chain.wrong) return this.stop(now, "ch_end"); this.at = now + this.say("ch_wrong", true) + 400; return; }
    if (++this.unseen >= CFG.chain.unseen) return this.stop(now, "ch_blind"); this.at = now + this.say("ch_again", true) + 400; // לא טעות שלו
  }
  stop(now, key) { this.over = key; this.st = "end"; this.at = now + this.say(key === "ch_end" ? "chain:" + this.best : key, true) + 200; }
  ask2(now) { // מה עכשיו. בלי מסך שואל (בדיקה) נגמר כאן
    if (!this.o.menu) { this.done = true; return; } this.st = "ask";
    this.o.menu(!this.keep ? { title: "עוד משחק?", key: "ch_ask3", opts: [{ g: "1", v: "new", label: "משחק חדש" }, { g: "B", v: "end", label: "לסיים" }] } : this.twice ? { title: "מה עכשיו?", key: "ch_ask2", opts: [{ g: "R", v: "again", label: "אותו רצף" }, { g: "L", v: "new", label: "רצף חדש" }, { g: "B", v: "end", label: "לסיים" }] } : { title: "עוד פעם?", key: "ch_ask1", opts: [{ g: "1", v: "again", label: "אותו רצף שוב" }, { g: "B", v: "end", label: "לסיים" }] });
  }
  answer(v, now) {
    if (this.st !== "ask") return false; this.picks = [...(this.picks || []), v]; if (v === "end") { this.done = this.quit = true; return; }
    if (v === "new") { this.keep = this.twice = false; this.streak = this.wrong = this.unseen = 0; this.games++; this.seq = [chainNext([], this.p.ks, this.rnd)]; }
    this.st = "call"; this.at = now + 500; if (now - this.t0 > CUT_MS) this.done = true;
  }
  resume(now) { if (this.cur) { this.cur.cut = true; this.cur = null; } if (this.st === "ask" || this.st === "end") { this.st = "end"; this.at = now + 300; return; } this.st = "call"; this.at = now + 700; }
}
// כמה מכות מהרצף כבר נקלטו, לפי הסדר
export const at = (ks, g = []) => { let i = 0; for (const h of g) if (h.k === ks[i]) i++; return i; };
