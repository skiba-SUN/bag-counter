// סט מודרך (עדן 23.12.2026): האפליקציה קוראת כל מכה, מחכה לראות אותה, וממשיכה לבד. בלי DOM, כדי שאפשר לבדוק ב-node.
// המטרה: סטים שבהם יודעים מה נזרק בכל רגע. לכן הזיהוי כאן שואל רק "היד יצאה וחזרה?", בלי לנחש איזו מכה זו:
// אילו השתמשנו במוני ההוק והאפרקט, הטעויות שלהם היו נכנסות לאמת שלפיה מכוונים אותם.
import { toBody, armMetrics } from "./counters.js";

export class MoveWatch {
  constructor(arm, o = {}) { this.arm = arm; this.o = { on: 0.35, off: 0.22, rel: 0.4, minDur: 80, maxDur: 4000, follow: 0.12, ...o }; this.g = null; this.seg = null; this.d = 0; this.stillSince = 0; this.slow = null; }
  // מחזיר { start, peak, end } כשהיד יצאה מהגארד וחזרה (או הוחזקה בחוץ יותר מ-maxDur: אז הגארד נלמד מחדש ולא נספר)
  update(world, now) {
    const o = this.o, [s, , w] = this.arm, B = toBody(world), L = armMetrics(world, this.arm).len || 1;
    const v = ["x", "y", "z"].map((k) => (B[w][k] - B[s][k]) / L);
    this.g ??= v; this.slow ??= v;
    this.slow = this.slow.map((x, i) => x + 0.25 * (v[i] - x));
    if (Math.hypot(...v.map((x, i) => x - this.slow[i])) < 0.08) this.stillSince ||= now; else this.stillSince = 0; // עומדת = לא זזה עכשיו, לא "קרובה לגארד הישן"
    const d = this.d = Math.hypot(...v.map((x, i) => x - this.g[i]));
    if (!this.seg) {
      if (d < o.on) {
        if (d < o.off || this.still(now) > 400) this.g = this.g.map((x, i) => x + o.follow * (v[i] - x)); // הגארד התיישב קצת אחרת אחרי מכה: לומדים אותו
        return null;
      }
      this.seg = { start: now, peak: now, max: d };
    }
    const sg = this.seg;
    if (d > sg.max) { sg.max = d; sg.peak = now; }
    if (now - sg.start > o.maxDur) { this.g = v; this.seg = null; return null; }
    if (d > Math.max(o.off, o.rel * sg.max)) return null;
    this.seg = null;
    return now - sg.start < o.minDur ? null : { start: sg.start, peak: sg.peak, end: now };
  }
  still(now) { return this.stillSince ? now - this.stillSince : 0; }
}

// חלק = מה אומרים לפניו, ומה עושים. rep = מכה אחת עם הוראה משלה. say = הוראה בין לבין. chin = להרים סנטר
const reps = (n, k, tag) => Array(n).fill(0).map(() => ({ rep: k, tag }));
const single = (k, a, b, mid) => ({ k, name: k, steps: [{ say: a.say }, ...reps(6, k, a.tag), { say: mid || "g_hold", hold: 3000 }, { say: b.say }, ...reps(6, k, b.tag)] });
const mix = (ks, extra = []) => ({ k: ks[0], name: "mix_" + ks[0], mix: true, steps: [{ say: "g_mix" }, ...[0, 1, 2, 3].flatMap(() => ks.map((k) => ({ rep: k, tag: "" }))), ...extra] });
const HOOKS = [{ say: "g_low", tag: "low" }, { say: "g_high", tag: "high" }], UPS = [{ say: "g_slow", tag: "slow" }, { say: "g_fast", tag: "fast" }];
const PARTS = { rear: [single("rhook", ...HOOKS), single("rupper", ...UPS), mix(["cross", "rhook", "rupper"])], lead: [single("lhook", ...HOOKS), single("lupper", ...UPS), mix(["jab", "lhook", "lupper"])] };
// sides = ["rear","lead"] לפי הסדר. בדיקת הסנטר בסוף החלק האחרון
export function program(sides) {
  const parts = sides.flatMap((s) => PARTS[s]).map((p) => ({ ...p, steps: [...p.steps] }));
  if (parts.length) parts.at(-1).steps.push({ chin: 3500 });
  return parts;
}

// מריץ חלק אחד. say(clip, interrupt) מחזיר כמה מ"ש הקליפ נמשך
export class GuideRun {
  constructor(part, armOf, { say, cue, seen }) { this.p = part; this.armOf = armOf; this.say = say; this.cue = cue; this.seen = seen; this.i = -1; this.log = []; this.moves = []; this.w = {}; this.cur = null; this.at = 0; this.waitSince = 0; this.done = false; this.total = part.steps.filter((s) => s.rep).length; this.ok = 0; this.n = 0; }
  begin(now) { this.at = now + 1200; }
  get step() { return this.p.steps[this.i]; }
  // guard = שתי הידיים ליד הפנים · chin = האפליקציה התריעה עכשיו על סנטר גבוה
  update(world, now, guard, chin) {
    const s = this.step, moves = {};
    for (const k of new Set(this.p.steps.filter((x) => x.rep).map((x) => x.rep))) { const a = this.armOf(k), id = a[2]; if (!(id in moves)) moves[id] = (this.w[id] ||= new MoveWatch(a)).update(world, now); }
    for (const [id, m] of Object.entries(moves)) if (m) this.moves.push([+id, m.start, m.peak, m.end]); // כל תנועה נרשמת, גם מכה שיצאה לפני הקריאה: אחרת היא תיראה כספירת שווא
    if (this.cur) {
      const c = this.cur;
      if (c.chin) { if (chin) c.warned = now; if (now < c.until) return; this.at = now + this.say("g_chin_ok", true) + 300; this.cur = null; return; }
      const m = moves[this.armOf(c.k)[2]];
      if (m && m.start > c.t + 100) { // פחות מ-100 מ"ש אחרי הקריאה: תנועה שהתחילה לפניה
        Object.assign(c, m, { ok: true }); this.cur = null; this.ok++; this.n++; this.seen(true); this.at = now + (c.tag === "slow" ? 1100 : 700); this.waitSince = 0;
      } else if (now - c.t > 6000 && !this.w[this.armOf(c.k)[2]].seg) {
        c.ok = false; this.cur = null; this.seen(false);
        if (c.try < 2) { const d = this.say("g_again", true); this.at = now + d + 200; this.i--; this.retry = true; } else { this.n++; this.at = now + 700; }
        this.waitSince = 0;
      }
      return;
    }
    if (now < this.at) return;
    const nx = this.p.steps[this.i + 1];
    if (!nx) { this.done = true; return; }
    if (nx.rep) { // לפני כל קריאה: הידיים בגארד והיד עומדת. אחרי 10 שניות ממשיכים בכל מקרה
      this.waitSince ||= now;
      const w = this.w[this.armOf(nx.rep)[2]], waited = now - this.waitSince;
      if (!(guard && w.still(now) > 350) && waited < 10000) { if (waited > 3500 && !this.nagged) { this.nagged = true; this.say("hands_up", true); } return; }
      this.nagged = false; this.waitSince = 0;
    }
    this.i++;
    if (nx.say) { const d = this.say(nx.say, true); this.log.push({ say: nx.say, t: now }); this.at = now + d + (nx.hold || 500); return; }
    if (nx.chin) { const d = this.say("g_chin", true); this.cur = { chin: true, t: now, until: now + d + nx.chin }; this.log.push(this.cur); return; }
    this.cur = { k: nx.rep, tag: nx.tag, try: this.retry ? 2 : 1, t: now, ok: null }; this.retry = false;
    this.log.push(this.cur); this.cue(nx.rep, nx.tag);
  }
  meta(t0) { const r = (x) => (x == null ? null : Math.round(x - t0)); return { part: this.p.name, mix: !!this.p.mix, done: this.done, moves: this.moves.map(([id, ...t]) => [id, ...t.map(r)]), calls: this.log.map((c) => c.say ? { say: c.say, t: r(c.t) } : c.chin ? { chin: true, t: r(c.t), until: r(c.until), warned: r(c.warned) } : { k: c.k, tag: c.tag, try: c.try, t: r(c.t), ok: c.ok, start: r(c.start), peak: r(c.peak), end: r(c.end) }) }; }
}
// הטקסטים. אותם מפתחות ב-audio/clips.json (הקול), וכאן לגיבוי בקול המערכת
export const TEXT = {
  g_intro: "סט מודרך. אני אומר מה לזרוק, אתה זורק פעם אחת וחוזר לגארד. צפצוף גבוה אומר שראיתי, ואז אני ממשיך להוראה הבאה",
  g_part1: "חלק ראשון", g_part2: "חלק שני", g_part3: "חלק שלישי", g_part4: "חלק רביעי", g_part5: "חלק חמישי", g_part6: "חלק שישי ואחרון",
  g_in_hook_right: "הוקים ביד ימין", g_in_hook_left: "הוקים ביד שמאל", g_in_upper_right: "אפרקטים ביד ימין", g_in_upper_left: "אפרקטים ביד שמאל",
  g_in_mix: "שלוש מכות מתחלפות",
  g_low: "שש חזרות לגובה הסנטר", g_high: "עכשיו שש חזרות גבוה יותר, לגובה הרקה", g_slow: "שש חזרות לאט", g_fast: "עכשיו שש חזרות בקצב רגיל, מהיר",
  g_mix: "כל פעם אני אומר מכה אחרת. תקשיב, ותזרוק רק אותה",
  g_hold: "יפה. תישאר בגארד, הפסקה קצרה", g_again: "לא ראיתי. עוד פעם",
  g_rest: "סיימנו את החלק הזה. תוריד ידיים ותנוח. כשאתה מוכן, תרים גארד",
  g_chin: "עכשיו לא זורקים. תרים את הסנטר למעלה, ותחזיק", g_chin_ok: "מצוין. תוריד את הסנטר",
  g_end: "זהו, סיימנו הכל. עבודה טובה. אל תסגור את המסך עד שהקבצים עולים",
  g_c_hook_right_low: "הוק ימין, לסנטר", g_c_hook_right_high: "הוק ימין, גבוה", g_c_hook_left_low: "הוק שמאל, לסנטר", g_c_hook_left_high: "הוק שמאל, גבוה",
  g_c_upper_right_slow: "אפרקט ימין, לאט", g_c_upper_right_fast: "אפרקט ימין, מהר", g_c_upper_left_slow: "אפרקט שמאל, לאט", g_c_upper_left_fast: "אפרקט שמאל, מהר",
};
