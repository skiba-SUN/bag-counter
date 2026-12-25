// קומבינציה חופשית (עדן 25.12.2026): האפליקציה אומרת כמה מכות, המתאמן ממציא, זורק על "צא", והאפליקציה אומרת מה זיהתה.
// הוא עונה בהרמת יד אם זה נכון. התשובה שלו היא האמת שלפיה מודדים ומאמנים, במקום לסמן ידנית מהסרטון. בלי DOM, נבדק ב-qa/free_sim.mjs
// אותו ממשק כמו GuideRun (guide.js). סיבוב שאושר נכנס ל-log כמו קומבינציה רגילה (combo, reps), אז המהירות, הסנטר וההיסטוריה עובדים בלי שינוי
import { yawOf } from "./counters.js";
const SIZES = [2, 3, 4, 5], THINK = 2000, PART_MS = 150000, IDLE = 60000; // חלק = עד 2.5 דקות, ואז שומרים וממשיכים: הנתונים הגולמיים מוגבלים ל-4 דקות
export const freePart = () => ({ k: "jab", name: "free", title: "חופשי", intro: "fr_in", free: true, steps: [] });
export class FreeRun {
  // say(keys, interrupt) = אומר קליפים ברצף ומחזיר כמה מ"ש הדיבור. menu(m) = פותח שאלה, null סוגר. prev = החלק הקודם באותו תרגול
  constructor(part, { say, menu, seen, name, idle = () => {}, rnd = Math.random, prev = null }) {
    Object.assign(this, { p: part, say, menu, seen, name, idle, rnd }); this.log = []; this.moves = []; this.rt = []; this.cur = null; this.done = false; this.total = 0; this.n = 0; this.ok = 0; this.at = 0; this.st = "wait";
    this.bag = prev?.bag || []; this.cid = prev?.cid || 0; this.asked = prev?.asked || 0; this.know = prev?.know || null; this.again = prev?.again || false; this.size = prev?.size || 0; this.left = null;
  }
  begin(now) { this.t0 = now; this.at = now + 1200; this.st = "wait"; }
  update(world, now, guard, chin, seen, low, hits) {
    hits ||= [];
    if (this.st === "wait") { if (now >= this.at) this.call(now); return; }
    if (this.st === "think") { if (now >= this.at) { this.st = "go"; const c = this.cur; c.go = c.last = now; c.yaw = Math.round(yawOf(world)); this.say(["g_go"], true); } return; }
    if (this.st === "go") {
      const c = this.cur;
      for (const h of [...hits].sort((a, b) => a.t - b.t)) if (h.t > c.go) { c.saw.push({ k: h.k, t: h.t, arm: h.arm }); c.last = Math.max(c.last, h.t); }
      if (now - c.last > (!c.saw.length ? 6000 : c.saw.length >= c.n ? 1100 : 1750)) this.tell(now); // הזיהוי מגיע כ-0.33 שנ' אחרי המכה
      return;
    }
    if (this.st === "tell" && now >= this.at) return this.ask(now); // אחרי שסיימתי להקריא
    if (this.st === "menu" && now - this.at > IDLE) { this.at = now; this.idle(); } // הלך ולא ענה: עוצרים, כדי שההקלטה לא תרוץ לשווא
  }
  call(now) { // "תמציא קומבינציה של שלוש מכות", או "אותה קומבינציה"
    if (!this.again) { if (!this.bag.length) this.bag = [...SIZES].sort(() => this.rnd() - 0.5); this.size = this.bag.pop(); this.cid++; this.know = null; } // כל גודל מגיע פעם אחת לפני שחוזרים
    this.cur = { n: this.size, cid: this.cid, again: this.again, t: now, go: null, saw: [], verdict: null }; this.log.push(this.cur);
    this.st = "think"; this.at = now + this.say([this.again ? "fr_same" : "fr_n" + this.size], true) + (this.again ? THINK / 2 : THINK);
  }
  tell(now) {
    const c = this.cur, ks = c.saw.map((h) => h.k); c.seenAt = now;
    if (!ks.length) { this.judge(c, false); this.seen(null); this.at = now + this.say(["fr_none"], true); this.st = "tell"; this.nx = "next"; return; }
    const same = this.know && ks.join() === this.know.join(); // כבר אישר אותה: אין טעם לשאול שוב
    if (same) { this.judge(c, true); this.seen(true); }
    this.at = now + this.say(same ? ["fr_ok_again"] : ["fr_saw", ...ks], true); this.st = "tell"; this.nx = same ? "next" : "right";
  }
  ask(now) {
    const c = this.cur, long = this.asked < 4; this.asked++; this.st = "menu"; this.at = now;
    const m = this.nx === "right" ? { kind: "right", key: long ? "fr_q" : "fr_q2", full: "fr_q", title: "זיהיתי נכון?", opts: [{ g: "1", v: "yes", label: "נכון", words: /^(?!.*(^|\s)לא(\s|$)).*(^|\s)(כן|נכון)(\s|$)/ }, { g: "B", v: "no", label: "לא נכון", words: /(^|\s)לא(\s|$)/ }] }
      : { kind: "next", key: long ? (c.verdict ? "fr_next_ok" : "fr_next_bad") : "fr_next2", full: c.verdict ? "fr_next_ok" : "fr_next_bad", title: "ומה עכשיו?", opts: [{ g: "1", v: "again", label: c.verdict ? "אותה, מזווית אחרת" : "לנסות אותה שוב", words: /שוב|עוד פעם|אותה/ }, { g: "B", v: "new", label: "קומבינציה חדשה", words: /חדש|הבאה/ }] };
    m.sub = c.saw.length ? c.saw.map((h) => this.name(h.k)).join(" · ") : "לא זיהיתי אף מכה"; m.opts.forEach((o) => (o.act = "free"));
    this.say([m.key], true); this.menu(m);
  }
  answer(v, now) {
    if (this.st !== "menu") return;
    const c = this.cur;
    if (v === "yes" || v === "no") { this.judge(c, v === "yes"); this.seen(v === "yes"); this.nx = "next"; return this.ask(now); }
    this.menu(null); this.again = v === "again"; c.end = now; this.cur = null; this.st = "wait"; this.at = now + 500;
    const long = now - this.t0; if (long > PART_MS + 50000 || (long > PART_MS && !this.again)) this.done = true; // ניסיון חוזר נשאר עם הראשון, באותו קובץ
  }
  judge(c, ok) { // אושר: הסוגים הם האמת. לא אושר: לא נכנס להיסטוריה, ואם אותה קומבינציה תאושר אחר כך נדע מה היה בה (qa/tcn_data.mjs)
    c.verdict = c.ok = ok; this.n++; if (!ok) return;
    this.ok++; this.know = c.combo = c.saw.map((h) => h.k); c.reps = [{ ok: true, hits: c.saw }];
  }
  resume(now) { // אחרי הפסקה: הסיבוב שנקטע לא נספר, וקוראים אותו מחדש
    const c = this.cur; this.menu(null); this.cur = null; this.at = now + 700; this.st = "wait"; if (!c) return;
    c.end = now; if (c.verdict == null) { c.cut = true; if (!c.again) { this.bag.push(c.n); this.cid--; } this.again = c.again; } else this.again = false;
  }
  sum() { const L = this.log.filter((c) => c.verdict != null); return { ok: L.filter((c) => c.verdict).length, of: L.length, bad: L.filter((c) => !c.verdict).map((c) => c.saw.map((h) => h.k)) }; }
  meta(t0) {
    const r = (x) => (x == null ? null : Math.round(x - t0)), H = (hs) => hs.map((h) => [h.k, r(h.t), h.arm]);
    return { part: this.p.name, done: this.done, moves: [], rt: [], calls: this.log.map((c) => ({ free: { n: c.n, cid: c.cid, again: c.again, verdict: c.verdict, yaw: c.yaw, go: r(c.go), saw: H(c.saw) }, combo: c.combo || null, n: 1, ok: c.ok ?? null, cut: c.cut, t: r(c.t), end: r(c.end ?? c.seenAt), reps: (c.reps || []).map((x) => ({ ok: true, hits: H(x.hits) })) })) };
  }
}
export const FREE_TEXT = {
  fr_in: "קומבינציה חופשית. אני אומר כמה מכות, ואתה ממציא. זורקים רק כשאני אומר צא. אחר כך אני אומר מה זיהיתי, ואתה עונה בהרמת יד",
  fr_n2: "תמציא קומבינציה של שתי מכות", fr_n3: "תמציא קומבינציה של שלוש מכות", fr_n4: "תמציא קומבינציה של ארבע מכות", fr_n5: "תמציא קומבינציה של חמש מכות",
  fr_same: "אותה קומבינציה", fr_saw: "זיהיתי", fr_none: "לא זיהיתי אף מכה", fr_ok_again: "שוב זיהיתי נכון",
  fr_q: "נכון? יד אחת למעלה, כן. שתי ידיים, לא", fr_q2: "נכון?",
  fr_next_ok: "אותה קומבינציה מזווית אחרת? יד אחת. קומבינציה חדשה? שתי ידיים", fr_next_bad: "לנסות שוב את אותה קומבינציה? יד אחת. קומבינציה חדשה? שתי ידיים", fr_next2: "שוב, או חדשה?",
};
