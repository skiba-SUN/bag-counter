// קומבינציה חופשית (עדן 25.12.2026): האפליקציה אומרת כמה מכות, המתאמן ממציא, זורק על "צא", והאפליקציה אומרת מה זיהתה.
// הוא עונה בהרמת יד אם זה נכון. התשובה שלו היא האמת שלפיה מודדים ומאמנים, במקום לסמן ידנית מהסרטון. בלי DOM, נבדק ב-qa/free_sim.mjs
// אותו ממשק כמו GuideRun (guide.js). סיבוב שאושר נכנס ל-log כמו קומבינציה רגילה (combo, reps), אז המהירות, הסנטר וההיסטוריה עובדים בלי שינוי
import { yawOf } from "./counters.js";
import { isLeg, noSwing } from "./knee.js";
const SIZES = [2, 3, 4, 5], THINK = 2000, PART_MS = 150000, IDLE = 60000, EARLY = 400, SURE = 800; // EARLY: מי שיוצא יחד עם ה"צא" ולא אחריו // חלק = עד 2.5 דקות, ואז שומרים וממשיכים: הנתונים הגולמיים מוגבלים ל-4 דקות
export const freePart = () => ({ k: "jab", name: "free", title: "חופשי", intro: "fr_in", free: true, steps: [] });
export class FreeRun {
  // say(keys, interrupt) = אומר קליפים ברצף ומחזיר כמה מ"ש הדיבור. menu(m) = פותח שאלה, null סוגר. prev = החלק הקודם באותו תרגול
  constructor(part, { say, menu, seen, name, idle = () => {}, rnd = Math.random, prev = null }) {
    Object.assign(this, { p: part, say, menu, seen, name, idle, rnd }); this.log = []; this.moves = []; this.rt = []; this.cur = null; this.done = false; this.total = 0; this.n = 0; this.ok = 0; this.at = 0; this.st = "wait";
    this.bag = prev?.bag || []; this.cid = prev?.cid || 0; this.asked = prev?.asked || 0; this.know = prev?.know || null; this.again = prev?.again || false; this.size = prev?.size || 0; this.early = []; this.back = null;
  }
  begin(now) { this.t0 = now; this.at = now + 1200; this.st = "wait"; }
  update(world, now, guard, chin, seen, low, hits) {
    hits ||= [];
    if (this.st === "wait") { if (now >= this.at) this.call(now); return; }
    if (this.st === "think") { this.early.push(...hits); if (now >= this.at) { this.st = "go"; const c = this.cur; c.go = c.last = now; hits = null; c.yaw = Math.round(yawOf(world)); this.say(["g_go"], true); } return; }
    if (this.st === "go") {
      const c = this.cur;
      for (const h of [...this.early.splice(0), ...hits].sort((a, b) => a.t - b.t)) if (h.t > c.go - (h.sc >= 0.9 || isLeg(h.k) ? SURE : EARLY)) { c.saw.push({ k: h.k, t: h.t, arm: h.arm }); c.last = Math.max(c.last, h.t); c.saw = noSwing(c.saw.sort((a, b) => a.t - b.t)); } // ברך מזוהה מהר יותר מאגרוף. SURE: 26.12 ג'ב ברור יצא 0.6 שנ' לפני ה"צא" ונזרק. אחרי ברך מחכים יותר, כי הרגל צריכה לרדת לפני המכה הבאה
      const quiet = !c.saw.length ? 6000 : c.saw.length >= c.n ? (isLeg(c.saw.at(-1).k) ? 1500 : 1100) : 2400; // חסרות מכות: אולי אחת באמצע לא זוהתה, והבאות עוד בדרך (28.12: ב-1750 נחתכו 4 סיבובים)
      if (now - c.last > quiet && !(this.knees?.busy && now - c.last < quiet + 1000)) this.tell(now); // 8.1: לואו מדווח 0.4-0.6 שנ' אחרי הבעיטה. רגל באוויר: לא סוגרים לפניה. // הזיהוי מגיע כ-0.33 שנ' אחרי המכה
      return;
    }
    if (this.st === "tell" && now >= this.at) return this.ask(now); // אחרי שסיימתי להקריא
    if (this.st === "menu" && now - this.at > IDLE) { this.at = now; this.idle(); } // הלך ולא ענה: עוצרים, כדי שההקלטה לא תרוץ לשווא
  }
  call(now) { // "תמציא קומבינציה של שלוש מכות", או "אותה קומבינציה"
    if (!this.again) { if (!this.bag.length) this.bag = [...SIZES].sort(() => this.rnd() - 0.5); this.size = this.bag.pop(); this.cid++; this.know = null; } // כל גודל מגיע פעם אחת לפני שחוזרים
    this.cur = { n: this.size, cid: this.cid, again: this.again, t: now, go: null, saw: [], verdict: null }; this.log.push(this.cur); this.early = [];
    this.st = "think"; this.at = now + this.say([this.again ? "fr_same" : "fr_n" + this.size], true) + (this.again ? THINK / 2 : THINK);
  }
  tell(now) {
    const c = this.cur, ks = c.saw.map((h) => h.k); c.seenAt = now;
    if (!ks.length) { this.judge(c, false); this.seen(null); this.at = now + this.say(["fr_none"], true); this.st = "tell"; this.nx = "next"; return; }
    const same = this.know && ks.join() === this.know.join(); // כבר אישר אותה: אין טעם לשאול שוב
    if (same) { this.judge(c, true); this.seen(true); }
    c.odd = same ? null : this.know ? "diff" : ks.length < c.n ? "less" : null; // לא מה שביקשנו: אומרים את זה, כדי שלא יאשרו בטעות (25.12: 3 כאלה אושרו)
    this.at = now + this.say(same ? ["fr_ok_again"] : [c.odd ? "fr_" + c.odd : "fr_saw", ...ks], true); this.st = "tell"; this.nx = same ? "next" : "right";
  }
  ask(now) {
    const c = this.cur, long = this.asked < 4; this.asked++; this.st = "menu"; this.at = now;
    const m = this.nx === "right" ? { kind: "right", key: long ? "fr_q" : "fr_q2", title: "נכון?", opts: [{ g: "1", v: "yes", label: "צדקת" }, { g: "B", v: "no", label: "טעית" }] }
      : { kind: "next", key: long ? "fr_next" : "fr_next2", title: "מה עכשיו?", ok: c.verdict, opts: [{ g: "1", v: "again", label: "עוד פעם" }, { g: "B", v: "new", label: "תמשיך" }], back: c.asked };
    m.words = c.saw.map((h) => this.name(h.k)); m.note = c.odd === "less" ? `ביקשתי ${c.n}, זיהיתי ${c.saw.length}` : c.odd === "diff" ? "אחרת מהפעם הקודמת" : !c.saw.length ? "לא זיהיתי אף מכה" : "";
    m.full = this.nx === "right" ? "fr_q" : "fr_next"; this.say([m.key], true); this.menu(m);
  }
  answer(v, now) {
    if (v === "back") return this.undo(now);
    if (this.st !== "menu" && this.st !== "tell") return false; // 7.0: אפשר לענות גם באמצע ההקראה. מי שכבר יודע לא מחכה
    const c = this.cur; if ((this.nx === "right") !== (v === "yes" || v === "no")) return false; // תשובה לשאלה אחרת
    if (v === "yes" || v === "no") { c.asked = true; this.judge(c, v === "yes"); this.seen(v === "yes"); this.nx = "next"; return this.ask(now); }
    this.menu(null); this.again = v === "again"; c.end = now; this.back = c.asked ? c : null; this.cur = null; this.st = "wait"; this.at = now + 500;
    const long = now - this.t0; if (long > PART_MS + 50000 || (long > PART_MS && !this.again)) this.done = true; // ניסיון חוזר נשאר עם הראשון, באותו קובץ
  }
  get wants() { // אילו פקודות מתאימות עכשיו
    if (this.st === "menu" || this.st === "tell") return this.nx === "right" ? ["yes", "no"] : ["again", "new", ...(this.cur?.asked ? ["back"] : [])];
    return (this.st === "wait" || this.st === "think") && this.back?.asked ? ["back"] : [];
  }
  undo(now) { // "אחורה": חוזרים לשאלה האחרונה ומבטלים את התשובה. גם כשכבר התחלנו את הקומבינציה הבאה
    let c = this.cur; if (this.st === "menu" && this.nx === "right") return false;
    if (this.st === "wait" || this.st === "think") { const b = this.back; if (!b?.asked) return false; if (c) this.log.splice(this.log.indexOf(c), 1); if (this.cid !== b.cid) { if (c) this.bag.push(this.size); this.cid = b.cid; this.size = b.n; } c = this.cur = b; this.again = b.again; }
    if (this.st === "go" || this.st === "tell" || !c?.asked) return false;
    this.n--; if (c.verdict) this.ok--; this.know = c.before; c.verdict = null; c.ok = c.combo = c.end = undefined; c.reps = []; c.asked = false; c.undone = true; this.back = null; this.nx = "right"; this.seen("undo"); this.ask(now); return true;
  }
  judge(c, ok) { // אושר: הסוגים הם האמת. לא אושר: לא נכנס להיסטוריה, ואם אותה קומבינציה תאושר אחר כך נדע מה היה בה (qa/tcn_data.mjs)
    c.before = this.know; c.verdict = c.ok = ok; this.n++; if (!ok) return;
    this.ok++; c.combo = c.saw.map((h) => h.k); c.reps = [{ ok: true, hits: c.saw }]; this.know = c.odd ? null : c.combo; // אישור חשוד לא הופך לאמת שמולה משווים
  }
  resume(now) { // אחרי הפסקה: הסיבוב שנקטע לא נספר, וקוראים אותו מחדש
    const c = this.cur; this.menu(null); this.cur = this.back = null; this.at = now + 700; this.st = "wait"; if (!c) return;
    c.end = now; if (c.verdict == null) { c.cut = true; if (!c.again) { this.bag.push(c.n); this.cid--; } this.again = c.again; } else this.again = false;
  }
  sum() { const L = this.log.filter((c) => c.verdict != null); return { ok: L.filter((c) => c.verdict).length, of: L.length, bad: L.filter((c) => !c.verdict).map((c) => c.saw.map((h) => h.k)) }; }
  meta(t0) {
    const r = (x) => (x == null ? null : Math.round(x - t0)), H = (hs) => hs.map((h) => [h.k, r(h.t), h.arm]);
    return { part: this.p.name, done: this.done, moves: [], rt: [], calls: this.log.map((c) => ({ free: { n: c.n, cid: c.cid, again: c.again, verdict: c.verdict, odd: c.odd, undone: c.undone, yaw: c.yaw, go: r(c.go), saw: H(c.saw) }, combo: c.combo || null, n: 1, ok: c.ok ?? null, cut: c.cut, t: r(c.t), end: r(c.end ?? c.seenAt), reps: (c.reps || []).map((x) => ({ ok: true, hits: H(x.hits) })) })) };
  }
}
// פקודות קול. "צדקת/טעית" ולא "כן/לא": מילים ארוכות ושונות, שקל לזהות (עדן 25.12). בודקים את המילה המתאימה האחרונה שנאמרה
const VOICE = [["yes", /^[צסז]ו?דק/], ["no", /^[טת]ע[יו]/], ["back", /^(אחור|ל?אחורה|ל?חזור|תחזור|תיקון)/], ["again", /^(עוד|שוב)$/], ["new", /^[תלנמ]?ה?משי[כך]|^הלאה$|^הבאה?$/]];
const OTHER = ["again", "new", "back"];
export function freeWord(words, want) { // want = מה מתאים עכשיו: ["yes","no"] וכו'. מחזיר [פקודה, המילים שנשארו אחריה] או null
  const at = (i, list) => VOICE.find(([v, re]) => list.includes(v) && re.test(words[i]))?.[0];
  let end = words.length; if (want.includes("yes")) { let seen = false; for (let i = 0; i < words.length; i++) { if (at(i, want)) seen = true; else if (seen && at(i, OTHER)) { end = i; break; } } } // "צדקת, תמשיך" במשפט אחד: שתי פקודות
  for (let i = end - 1; i >= 0; i--) { const v = at(i, want); if (v) return [v === "yes" && words[i - 1] === "לא" ? "no" : v, words.slice(i + 1)]; } // "לא טעית" ו"לא, טעית" נשמעים אותו דבר: נשארים עם "טעית", כי אישור שגוי מזיק לאימון ודחייה לא
  return null;
}
export class Ear { // הדפדפן מחזיר שוב ושוב את כל מה שנאמר מתחילת ההאזנה. כאן נשאר רק מה שנאמר מאז mark()
  constructor() { this.reset(); }
  words(r) { return r[0].transcript.replace(/[^א-תa-z\s]/gi, " ").trim().split(/\s+/).filter(Boolean); }
  hear(results) {
    const L = results.length, W = []; if (L - 1 < this.k) this.reset();
    for (let i = this.k; i < L; i++) { const w = this.words(results[i]); let from = 0; if (i === this.k && this.n) { const at = w.lastIndexOf(this.w, this.n - 1); from = at < 0 ? this.n : at + 1; } /* התמלול משתנה תוך כדי: מחפשים איפה המילה האחרונה שכבר טופלה */ W.push(...w.slice(from)); }
    this.last = L ? [L - 1, this.words(results[L - 1])] : [0, []]; return W;
  }
  // ההד של האפליקציה עצמה מהרמקול: שתי מילים ברצף מתוך מה שהיא אומרת, חוץ מפקודה שעומדת לבד ("עוד פעם"). נשאר מה שבא אחרי
  static own(W, said) { const S = ` ${said.replace(/[^א-ת\s|]/g, " ").split(/\s+/).filter(Boolean).join(" ")} `; let cut = 0; for (let i = 0; i + 1 < W.length; i++) if (S.includes(` ${W[i]} ${W[i + 1]} `) && !VOICE.some(([, re]) => re.test(W[i]))) cut = i + 2; return W.slice(cut); }
  mark() { const [k, w] = this.last; this.k = k; this.n = w.length; this.w = w.at(-1); }
  reset() { this.k = this.n = 0; this.w = null; this.last = [0, []]; }
}
export const FREE_TEXT = {
  fr_in: "קומבינציה חופשית. אני אומר כמה מכות, ואתה ממציא. זורקים רק כשאני אומר צא. אחר כך אני אומר מה זיהיתי, ואתה עונה לי בקול או בהרמת יד",
  fr_n2: "תמציא קומבינציה של שתי מכות", fr_n3: "תמציא קומבינציה של שלוש מכות", fr_n4: "תמציא קומבינציה של ארבע מכות", fr_n5: "תמציא קומבינציה של חמש מכות",
  fr_same: "אותה קומבינציה", fr_saw: "זיהיתי", fr_less: "זיהיתי פחות ממה שביקשתי", fr_diff: "הפעם זיהיתי משהו אחר", fr_none: "לא זיהיתי אף מכה", fr_ok_again: "גם הפעם זיהיתי נכון",
  fr_q: "נכון? תגיד צדקת, או טעית. אפשר גם יד אחת לצדקת, ושתי ידיים לטעית", fr_q2: "נכון?",
  fr_next: "תגיד עוד פעם, לאותה קומבינציה. או תמשיך, לחדשה. אפשר גם יד אחת לעוד פעם, ושתי ידיים לתמשיך", fr_next2: "מה עכשיו?",
};
