// סט מודרך (עדן 23.12.2026): האפליקציה קוראת כל מכה, מחכה לראות אותה, וממשיכה לבד. בלי DOM, כדי שאפשר לבדוק ב-node.
// המטרה: סטים שבהם יודעים מה נזרק בכל רגע. לכן הזיהוי כאן שואל רק "היד יצאה וחזרה?", בלי לנחש איזו מכה זו:
// אילו השתמשנו במוני ההוק והאפרקט, הטעויות שלהם היו נכנסות לאמת שלפיה מכוונים אותם.
import { toBody, armMetrics, yawOf } from "./counters.js";
import { freePart, FREE_TEXT } from "./free.js";
import { isLeg, isElbow } from "./knee.js";

export { yawOf };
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
    return now - sg.start < o.minDur ? null : { start: sg.start, peak: sg.peak, end: now, size: sg.max };
  }
  still(now) { return this.stillSince ? now - this.stillSince : 0; }
}

// הוכחה שהיד באמת נזרקה, כשהרשת לא ראתה מכה (עדן 2.1.2027: "עוד לא הוצאתי את המרפק וכבר החשבת את זה"). כף היד רועדת גם בגארד, המרפק לא.
// בהקלטות שלו (qa/elbow.mjs): 18 מ-18 ספירות שווא היו בלי זה. ג'ב וקרוס: המרפק מהיר בתמונה. מרפק: המרפק עולה לגובה הכתף. המידות באורך פלג הגוף ובאורך הזרוע
export const PROOF = { speed: 3.4, upper: 2.8 /* באפרקט המרפק איטי יותר: ב-3.4 רק 62 מ-103 אפרקטים אמיתיים עברו */, high: 0.17, highUp: 0.12, gap: 700 };
export class Proof {
  constructor() { this.q = []; }
  push(world, lm, now, W, H) { const t = Math.hypot(((lm[11].x + lm[12].x - lm[23].x - lm[24].x) / 2) * W, ((lm[11].y + lm[12].y - lm[23].y - lm[24].y) / 2) * H), y = (s, e, w) => { const d = (a, b) => Math.hypot(world[a].x - world[b].x, world[a].y - world[b].y, world[a].z - world[b].z); return (world[e].y - world[s].y) / (d(s, e) + d(e, w) || 1); }; this.q.push({ t: now, tor: t, 15: [lm[13].x * W, lm[13].y * H, y(11, 13, 15)], 16: [lm[14].x * W, lm[14].y * H, y(12, 14, 16)] }); while (this.q[0].t < now - 1800) this.q.shift(); }
  ok(id, t, k, last = 0) { // id = כף היד (15 / 16), t = שיא התנועה, last = המכה הקודמת
    if (isElbow(k)) { const lim = /up/.test(k) ? PROOF.highUp : PROOF.high; return this.q.some((x) => x.t > t - 450 && x.t < t + 100 && x[id][2] < lim && this.q.some((z) => z.t > last && z.t < x.t && z[id][2] > lim + 0.15)); } // ירד בין שתי מכות: אחרת זה הסוף של הקודמת
    const Q = this.q.filter((x) => x.t > t - 280 && x.t < t + 120), T = this.q.filter((x) => x.t > t - 1100 && x.t < t + 120).map((x) => x.tor).sort((a, b) => a - b), tor = T[T.length >> 1] || 1;
    return Q.some((b) => { const a = Q.findLast((x) => b.t - x.t >= 60); return a && Math.hypot(b[id][0] - a[id][0], b[id][1] - a[id][1]) / tor / ((b.t - a.t) / 1000) >= (/upper/.test(k) ? PROOF.upper : PROOF.speed); });
  }
}
// חלק = מה אומרים לפניו, ומה עושים. rep = מכה אחת עם הוראה משלה. say = הוראה בין לבין. chin = להרים סנטר
const reps = (n, k, tag) => Array(n).fill(0).map(() => ({ rep: k, tag }));
// חוקי הקול (עדן 25.12.2026), נבדקים ב-qa/guide_sim.mjs:
// 1. אותה מכה ברצף (burst): נאמרת פעם אחת בהתחלה, אחר כך רק צפצוף על כל מכה שנתפסה. הקצב של המתאמן, בלי המתנות.
// 2. שם של מכה נאמר לפניה רק כשהיא שונה מהקודמת.   3. עבודה על תזמון (go): שם פעם אחת, ואז רק "צא".
const burst = (k, n, tag) => ({ burst: k, n, tag });
const single = (k, a, b, mid) => ({ k, name: k, easy: true, steps: [{ say: a.say }, burst(k, 6, a.tag), { say: mid || "g_hold", hold: 1500, must: true }, { say: b.say, must: true }, burst(k, 6, b.tag)] }); // must = הוראה חדשה, לא מדלגים עליה גם אם ממשיכים לזרוק
const goes = (sides) => sides.map((s) => ({ k: SIDE[s][0], name: "go_" + s, title: "צא!", side: s, intro: "g_in_go", steps: SIDE[s].flatMap((k) => [{ name: k }, ...Array(6).fill(0).map(() => ({ go: k }))]) }));
const mix = (ks, extra = []) => ({ k: ks[0], name: "mix_" + ks[0], mix: true, steps: [{ say: "g_mix" }, ...[0, 1, 2, 3].flatMap(() => ks.map((k) => ({ rep: k, tag: "" }))), ...extra] });
const HOOKS = [{ say: "g_low", tag: "low" }, { say: "g_high", tag: "high" }], UPS = [{ say: "g_slow", tag: "slow" }, { say: "g_fast", tag: "fast" }];
const PARTS = { rear: [single("rhook", ...HOOKS), single("rupper", ...UPS), mix(["cross", "rhook", "rupper"])], lead: [single("lhook", ...HOOKS), single("lupper", ...UPS), mix(["jab", "lhook", "lupper"])] };
// sides = ["rear","lead"] לפי הסדר. בדיקת הסנטר בסוף החלק האחרון
// 24.12: ריצות מבחן נוספות. angles = כל מכה בכמה זוויות (מחכה שהגוף באמת הסתובב) · fast = 5 מכות ברצף, לספירה · none = תנועות שאינן מכות, צריך 0
const SIDE = { rear: ["cross", "rhook", "rupper"], lead: ["jab", "lhook", "lupper"] };
const FACE = [["g_f_front", 0], ["g_f_left", 45], ["g_f_right", -45], ["g_f_side", 75]]; // מעלות: חיובי = כתף שמאל קרובה למצלמה
function angles(sides) {
  const ks = sides.flatMap((s) => SIDE[s]);
  return FACE.map(([say, yaw], i) => ({ k: ks[0], name: "angle" + yaw, title: "זווית " + (i + 1), intro: "g_in_angle", steps: [{ face: yaw, say }, ...[0, 1].flatMap(() => ks.map((k) => ({ rep: k, tag: "" })))] }));
}
const doing = (key, hold, x = {}) => ({ do: key, hold, ...x });
// 2.1.2027: עד 1.0 זה היה שלב הקלטה (doing) שלא סופר כלום, ועדן זרק 60 מכות וקיבל 0. עכשיו כל מכה נספרת, כמו בכל תחנה. quick = לא מחכים למכה שלא נקלטה: אחרי שתי שניות שקט אומרים כמה נקלטו, וממשיכים
const fast = (sides, st) => sides.map((s, i) => ({ k: SIDE[s][0], name: "fast_" + s, title: "רצף מהיר", side: s, easy: true, intro: "g_in_fast", steps: [i ? null : st === "south" ? { face: -45, say: "g_f_right" } : { face: 45, say: "g_f_left" }, ...SIDE[s].flatMap((k) => [0, 1].flatMap(() => [{ say: "fast:" + k }, { ...burst(k, 5, ""), quick: true }]))].filter(Boolean) }));
// 7.1 (עדן 26.12: "בריצה אחת אתה כבר תקבל את כל הנתונים"): תזוזה, הגנות וסנטר בריצה אחת, במקום שתי תחנות. לכל כלי חדש (ברכיים) נשאר גם חלק משלו עם התנועות שדומות לו
const none = () => [{ k: "jab", name: "none", title: "בלי מכות", intro: "g_in_none", legs: true, steps: [[0, "g_f_front"], [45, "g_f_left"]].flatMap(([yaw, say], i) => [{ face: yaw, say }, ...(i ? [] : [doing("g_n_move", 9000, { big: "תזוזה" }), doing("g_n_feint", 8000, { big: "הטעיות" }), doing("g_n_face", 6000, { big: "לגעת בפנים" }), doing("g_n_kick", 8000, { big: "בעיטות נמוכות" }), doing("g_n_walk", 8000, { big: "ללכת לטלפון ולחזור" })]), doing("g_n_slip", 8000, { big: "התחמקויות" }), doing("g_n_check", 10000, { big: "רגל להגנה" })]) }, ...chinTest()];
// מדריך לסנטר (עדן 24.12): אותו ראש ישר, למעלה ולמטה בכל זווית. מזה לומדים מה באמת "סנטר למעלה" ואם מהצד המדידה זזה
const chinTest = () => [{ k: "jab", name: "chin", title: "סנטר", intro: "g_in_chin", steps: [["g_f_front", 0], ["g_f_left", 45], ["g_f_right", -45]].flatMap(([say, yaw]) => [{ face: yaw, say }, doing("g_ch_ok", 4000), doing("g_ch_bit", 4000), doing("g_ch_up", 4000), doing("g_ch_down", 4000), doing("g_ch_side", 5000)]) }];
// קומבינציות (עדן 25.12): כל קומבינציה 5 פעמים מלפנים, 5 משמאל ו-5 מימין. השם נאמר פעם אחת, והקצב של המתאמן. אפרקט = היד האחורית
const COMBOS = [["12", "ג'ב קרוס", ["jab", "cross"]], ["123", "ג'ב קרוס הוק", ["jab", "cross", "lhook"]], ["1234", "ג'ב קרוס הוק אפרקט", ["jab", "cross", "lhook", "rupper"]]];
const combos = () => COMBOS.map(([id, title, ks], i) => ({ k: "jab", name: "combo" + id, easy: true, title, intro: i ? "g_next_cmb" : "g_in_cmb", steps: FACE.slice(0, 3).flatMap(([say, yaw], j) => [{ face: yaw, say }, ...(j ? [] : [{ say: "g_cmb_" + id, hold: 1 }]), { combo: ks, id, n: 5 }]) }));
// ברכיים (עדן 25.12): 5 מכל זווית לכל רגל, אחר כך בתוך קומבינציה, ובסוף תנועות דומות שאסור לספור
const knees = () => [...[["rknee", "ברך אחורית", "g_in_kr"], ["lknee", "ברך קדמית", "g_in_kl"]].map(([k, title, intro]) => ({ k: "jab", name: k, title, intro, legs: true, steps: FACE.slice(0, 3).flatMap(([say, yaw]) => [{ face: yaw, say }, { say: "g_kn5" }, burst(k, 5, "")]) })),
  { k: "jab", name: "knee_combo", title: "ג'ב קרוס ברך", intro: "g_in_kc", legs: true, steps: FACE.slice(0, 3).flatMap(([say, yaw], j) => [{ face: yaw, say }, ...(j ? [] : [{ say: "g_cmb_12k", hold: 1 }]), { combo: ["jab", "cross", "rknee"], id: "12k", n: 5 }]) },
  { k: "jab", name: "knee_none", title: "בלי ברכיים", intro: "g_in_kn", legs: true, steps: FACE.slice(0, 2).flatMap(([say, yaw]) => [{ face: yaw, say }, doing("g_n_check", 12000, { big: "רגל להגנה" }), doing("g_n_step", 10000, { big: "צעדים" }), doing("g_n_duck", 8000, { big: "למטה ולמעלה" })]) }];
// ברך בין אגרופים (26.12): בתרגול החופשי כל הברכיים נתפסו, והאגרופים סביבן נפלו. בסט הראשון הוקלט רק ג'ב-קרוס-ברך, בלי הוק, בלי אפרקטים ובלי מכה אחרי הברך
const mixed = (id, name, title, intro, ks, n = 4) => ({ k: "jab", name, easy: true, title, intro, legs: true, steps: FACE.slice(0, 3).flatMap(([say, yaw], j) => [{ face: yaw, say }, ...(j ? [] : [{ say: "g_cmb_" + id, hold: 1 }]), { combo: ks, id, n }]) });
const kneeMix = () => [mixed("65k3", "knee_combo_a", "אפרקטים, ברך, הוק", "g_in_km", ["rupper", "lupper", "rknee", "lhook"]), mixed("123k", "knee_combo_b", "ג'ב קרוס הוק ברך", "g_next_cmb", ["jab", "cross", "lhook", "rknee"]), mixed("2j2", "knee_combo_c", "קרוס, ברך קדמית, קרוס", "g_next_cmb", ["cross", "lknee", "cross"])];
// טיפים (עדן 26.12): תאילנדי ויפני, כל אחד בתחנה משלו. כל רגל 4 פעמים מ-4 זוויות, כי מהצד רואים הכי טוב איך הרגל נשלחת.
// בתחנה השנייה הם מתחלפים באקראי באותה עמידה: אחרת הרשת יכולה ללמוד "הסט השני" במקום "טיפ יפני"
// דומה לטיפ ולא טיפ: ברך (אותה הרמה, בלי לשלוח), הטעיה (מרים ומחזיר), רגל להגנה, צעד גדול, לואו קיק
const teepMain = (k, title, intro) => ({ k: "jab", name: k, title, intro, legs: true, steps: FACE.flatMap(([say, yaw], i) => [{ face: yaw, say }, ...(i ? [] : [{ say: "g_x4" }]), { name: "r" + k }, burst("r" + k, 4, ""), { name: "l" + k }, burst("l" + k, 4, "")]) });
const teeps = () => [teepMain("teep", "טיפ", "g_in_teep"),
  mixed("12t", "teep_combo_a", "ג'ב קרוס טיפ", "g_in_tc", ["jab", "cross", "rteep"], 3), mixed("t23", "teep_combo_b", "טיפ קדמי, קרוס, הוק", "g_next_cmb", ["lteep", "cross", "lhook"], 3),
  { k: "jab", name: "teep_like", title: "דומה, אבל לא טיפ", intro: "g_in_tn", legs: true, steps: FACE.slice(0, 2).flatMap(([say, yaw], i) => [{ face: yaw, say }, { name: "rknee" }, burst("rknee", 3, ""), doing("g_n_tfake", 9000, { big: "להרים ולהחזיר" }), doing("g_n_check", 8000, { big: "רגל להגנה" }), ...(i ? [doing("g_n_kick", 8000, { big: "בעיטות נמוכות" })] : [doing("g_n_lunge", 7000, { big: "צעד גדול" })])]) }];
const TMIX = [["rteep", "rjteep", "ljteep", "lteep", "rjteep", "rteep", "lteep", "ljteep"], ["rteep", "ljteep", "lteep", "rjteep", "ljteep", "rteep", "rjteep", "lteep"], ["ljteep", "lteep", "rjteep", "rteep", "ljteep", "lteep", "rteep", "rjteep"]];
const jteeps = () => [teepMain("jteep", "טיפ יפני", "g_in_jteep"),
  { k: "jab", name: "teep_mix", title: "מתחלפים", intro: "g_in_tm", legs: true, steps: FACE.slice(0, 3).flatMap(([say, yaw], i) => [{ face: yaw, say }, ...TMIX[i].map((k) => ({ rep: k, tag: /j/.test(k) ? "" : "thai" }))]) }];
// לואו קיק (7.6, עדן 26.12), באוויר: כל רגל 4 פעמים מ-4 זוויות, בתוך קומבינציה, ואז מה שדומה לו: טיפ, ברך, הגנה, צעד והחלפת רגליים
const lows = () => [{ k: "jab", name: "low", title: "לואו קיק", intro: "g_in_low", legs: true, swing: true, steps: FACE.flatMap(([say, yaw], i) => [{ face: yaw, say }, ...(i ? [] : [{ say: "g_x4" }]), { name: "rlow" }, burst("rlow", 4, ""), { name: "llow" }, burst("llow", 4, "")]) },
  { ...mixed("12l", "low_combo_a", "ג'ב קרוס לואו", "g_in_lc", ["jab", "cross", "rlow"], 3), swing: true }, { ...mixed("3l", "low_combo_b", "הוק ולואו", "g_next_cmb", ["lhook", "rlow"], 3), swing: true },
  { k: "jab", name: "low_like", title: "דומה, אבל לא לואו", intro: "g_in_ln", legs: true, steps: FACE.slice(0, 2).flatMap(([say, yaw]) => [{ face: yaw, say }, { name: "rteep" }, burst("rteep", 3, ""), { name: "rknee" }, burst("rknee", 3, ""), doing("g_n_check", 8000, { big: "רגל להגנה" }), doing("g_n_lunge", 7000, { big: "צעד גדול" }), doing("g_n_step", 8000, { big: "צעדים" })]) }];
// זרימה (7.7, עדן 27.12: "רצף שיכול לכלול אפילו דברים שלא רק אגרופים"). מה שחסר בכל ההקלטות עד היום: תנועת גוף וידיים בלי מכה (נקראה אפרקט), אותה קומבינציה בשלושה קצבים
// (פחות מ-0.35 שנ' בין מכות: 61% בלבד), הגנה בין מכות, וזווית שמשתנה תוך כדי. החלק האחרון הוא מבחן ולא נכנס לאימון (qa/tcn_data.mjs)
const cmb = (id, ks, n, show) => [{ say: "g_cmb_" + id, hold: 1 }, { combo: ks, id, n, show }];
const PACE = [["123", ["jab", "cross", "lhook"], "ג'ב קרוס הוק"], ["563", ["lupper", "rupper", "lhook"], "אפרקט אפרקט הוק"]], SPEED = [["s", 2, "לאט"], ["n", 3, "רגיל"], ["f", 5, "הכי מהר"]];
const facing = (is, f) => is.flatMap((i, j) => [{ face: FACE[i][1], say: FACE[i][0] }, ...f(j)]);
const flow = () => [
  { k: "jab", name: "flow_move", title: "זזים בלי מכות", intro: "g_in_flow", steps: facing([0, 1], (j) => [doing("g_n_duck", 7000, { big: "למטה ולמעלה" }), doing("g_n_slip", 7000, { big: "התחמקויות" }), doing("g_fl_roll", 7000, { big: "גלגול" }), doing("g_fl_load", 8000, { big: "נטענים, לא זורקים" }), ...(j ? [] : [doing("g_n_feint", 8000, { big: "הטעיות" }), doing("g_fl_parry", 8000, { big: "חסימות" }), doing("g_fl_reset", 7000, { big: "ידיים למטה ולגארד" })])]) },
  { k: "jab", name: "flow_pace", title: "שלושה קצבים", intro: "g_in_pace", steps: facing([0, 2], () => PACE.flatMap(([id, ks, name]) => SPEED.flatMap(([s, n, how]) => cmb(id + s, ks, n, `${name} · ${how}`)))) },
  { k: "jab", name: "flow_def", title: "הגנה בין מכות", intro: "g_in_def", steps: facing([1, 3], () => [...cmb("12d2", ["jab", "cross", "cross"], 3, "ג'ב קרוס · התחמקות · קרוס"), ...cmb("3r3", ["lhook", "lhook"], 3, "הוק · גלגול · הוק"), ...cmb("f12", ["jab", "cross"], 3, "הטעיה · ג'ב קרוס")]) },
  { k: "jab", name: "flow_walk", title: "תוך כדי תנועה", intro: "g_in_walk", steps: cmb("walk", ["jab", "cross", "lhook"], 10, "ג'ב קרוס הוק · במעגל") },
  { k: "jab", name: "flow_exam", title: "שדו חופשי", intro: "g_in_exam", steps: [doing("g_fl_free", 60000, { big: "חופשי, רק ידיים" })] }];
// בדיקה (7.4): ברך וטיפ מתחלפים, כל רגל, 3 זוויות. צפצוף נמוך = זיהיתי משהו אחר, ועל המסך כתוב מה
const LMIX = [["rteep", "lknee", "lteep", "rknee", "rteep", "rknee", "lteep", "lknee"], ["lknee", "lteep", "rknee", "rteep", "lteep", "rteep", "lknee", "rknee"], ["rknee", "rteep", "lknee", "lteep", "rknee", "lteep", "rteep", "lknee"]];
const legMix = () => [{ k: "jab", name: "legs_mix", title: "ברך או טיפ", intro: "g_in_legs", legs: true, steps: FACE.slice(0, 3).flatMap(([say, yaw], i) => [{ face: yaw, say }, ...LMIX[i].map((k) => ({ rep: k, tag: "" }))]) }, mixed("12t", "teep_combo_a", "ג'ב קרוס טיפ", "g_in_tc", ["jab", "cross", "rteep"], 3)];
// ידיים למטה (8.1, רעיון של עדן 27.12): יש מי שנלחם כשהיד יוצאת מהמותן או חוזרת לשם. זה לא טעות, והמכה צריכה להיספר. מ-1,700 מכות מסומנות רק 24 ישרים והוקים יצאו מלמטה, והקרוס היחיד כזה בחופשי נקרא הוק
// בסוף: ידיים שעולות לגארד, תלויות או משוחררות, בלי מכה. בלי זה הרשת תלמד ש"יד שעולה מלמטה" היא מכה
const down = (name, title, intro, is, L) => ({ k: "jab", name, title, intro, steps: facing(is, () => L.flatMap(([id, ks, n, show]) => cmb(id, ks, n, show))) });
const downs = () => [
  down("down_start", "ידיים מהמותן", "g_in_down", [0, 1, 2], [["123h", ["jab", "cross", "lhook"], 4, "ג'ב קרוס הוק · מהמותן"]]),
  down("down_end", "מסיימים למטה", "g_in_de", [0, 1], [["12e", ["jab", "cross"], 3, "ג'ב קרוס · וידיים למטה"], ["32e", ["lhook", "cross"], 3, "הוק קרוס · וידיים למטה"]]),
  down("down_lead", "יד קדמית למטה", "g_in_dl", [0, 2], [["123l", ["jab", "cross", "lhook"], 3, "ג'ב קרוס הוק · יד קדמית נמוכה"], ["563h", ["lupper", "rupper", "lhook"], 3, "אפרקט אפרקט הוק · מהמותן"]]),
  { k: "jab", name: "down_none", title: "ידיים למטה, בלי מכות", intro: "g_in_dn", steps: facing([0, 1], () => [doing("g_n_raise", 9000, { big: "להוריד ולהרים לגארד" }), doing("g_n_hang", 8000, { big: "תזוזה, ידיים למטה" }), doing("g_n_loose", 7000, { big: "לשחרר ידיים וכתפיים" })]) }];
// מרפקים (8.3, עדן 28.12), באוויר. הסדר של עדן: קודם רק מרפקים, אחר כך מרפק ואז הוק אחד-אחד, ואז אותה קומבינציה פעם עם מרפק ופעם עם הוק או אפרקט במקומו
// הרשת עוד לא מכירה מרפק ותקרא לו הוק או אפרקט. לכן בתחנה כל מכה או תנועה של היד שביקשנו נספרת, והאמת היא מה שנאמר
const elbowSet = (name, title, intro, ks) => ({ k: "jab", name, title, intro, steps: facing([0, 1, 2], () => ks.flatMap((k) => [{ name: k }, burst(k, 4, "")])) });
const EMIX = [["relbow", "rhook", "lelbow", "lhook", "rupelbow", "rupper", "lupelbow", "lupper"], ["rhook", "relbow", "lhook", "lelbow", "rupper", "rupelbow", "lupper", "lupelbow"], ["lelbow", "rhook", "relbow", "lhook", "lupelbow", "rupper", "rupelbow", "lupper"]]; // הסדר מתהפך, כדי שהרשת לא תלמד "השני הוא תמיד הוק"
const cx = (n, ...L) => L.flatMap((ks) => [{ say: "cx:g_x3:" + ks.join(), hold: 1 }, { combo: ks, id: "cx:" + ks.join(), n }]);
const elbows = () => [
  elbowSet("elbow", "מרפק מהצד", "g_in_elbow", ["relbow", "lelbow"]), elbowSet("elbow_up", "מרפק עולה", "g_in_elup", ["rupelbow", "lupelbow"]),
  { k: "jab", name: "elbow_mix", title: "מרפק או הוק", intro: "g_in_elmix", steps: facing([0, 1, 2], (j) => EMIX[j].map((k) => ({ rep: k, tag: "" }))) },
  { k: "jab", name: "elbow_combo_a", title: "מרפק במקום הוק", intro: "g_in_elca", steps: facing([0, 1], () => cx(3, ["jab", "rhook"], ["jab", "relbow"], ["relbow", "lhook"], ["rhook", "lhook"])) },
  { k: "jab", name: "elbow_combo_b", title: "עוד קומבינציות", intro: "g_in_elcb", steps: facing([0, 2], () => cx(3, ["jab", "cross", "lelbow"], ["jab", "cross", "lhook"], ["jab", "rupper"], ["jab", "rupelbow"])) },
  { k: "jab", name: "elbow_none", title: "דומה, אבל לא מרפק", intro: "g_in_eln", steps: facing([0, 1], () => [doing("g_n_cover", 9000, { big: "לכסות את הראש" }), doing("g_n_face", 6000, { big: "לגעת בפנים" }), doing("g_n_feint", 7000, { big: "הטעיות" })]) }];
// ראש או בטן (P487, עדן 20.12), באוויר: ג'ב וקרוס, אותה מכה בשני גבהים, משלוש זוויות. הסדר מתהפך בכל זווית
// הרשת לא התאמנה על ג'ב לבטן, אז גם כאן תנועה שלמה של היד נספרת (any), והאמת היא מה שנאמר. tag: head / body
const BD = [["jab", "head"], ["jab", "body"], ["cross", "head"], ["cross", "body"]], BDSAY = { "jab,head": "g_bd_jh", "jab,body": "g_bd_jb", "cross,head": "g_bd_ch", "cross,body": "g_bd_cb" };
const bodies = () => [{ k: "jab", name: "body", title: "ראש או בטן", intro: "g_in_body", steps: facing([0, 1, 2], (j) => (j % 2 ? [...BD].reverse() : BD).flatMap((x) => [{ say: BDSAY[x] }, { ...burst(...[x[0], 4, x[1]]), any: true }])) }];
// אפרקטים מכמה זוויות (P486 צעד 5): חסרו דוגמאות מהצד. 4 זוויות, כל יד פעמיים, בשני סבבים. בלי קליפים חדשים. any: גם אפרקט שהרשת לא מזהה מהצד נספר, כי בשבילו באים לכאן
const uppers = () => [0, 1].map((r) => ({ k: "rupper", name: "upper_side" + (r ? "2" : ""), title: "אפרקטים, סבב " + (r + 1), intro: "g_in_angle", steps: facing(r ? [3, 1, 2, 0] : [0, 1, 2, 3], () => ["rupper", "lupper"].flatMap((k) => [{ name: k }, { ...burst(k, 2, ""), any: true }])) }));
// מסלול אורח (עדן 31.12.2026: "שלוש חזרות מכל דבר, אתה מאשר לו, ואז הוא עושה. לאט, אבל לא לאט מדי"). מסבירים בקצרה, מחכים לשלוש נכונות, מאשרים רק אם באמת נתפסו, ובסוף מכות מעורבות בלי הסבר
const GUEST = [["gs_jab", "jab"], ["gs_cross", "cross"], ["g_cmb_gs12", ["jab", "cross"], "gs12"], ["gs_hook", "lhook"], ["g_cmb_gs123", ["jab", "cross", "lhook"], "gs123"], ["gs_knee", "rknee"], ["g_cmb_gs12k", ["jab", "cross", "rknee"], "gs12k"]];
const praise = (i) => ({ say: (run) => { const c = run.log.findLast((x) => x.burst || x.combo); return (c?.combo ? c.reps.filter((x) => x.ok).length >= 2 : c?.ok) ? "gs_ok" + (i % 3 + 1) : "gs_on"; } });
const guestPath = () => [{ k: "jab", name: "guest", title: "מסלול אורח", intro: "gs_in", legs: true, teach: true, easy: true, steps: [...GUEST.flatMap(([say, k, id], i) => [{ say, hold: 1 }, id ? { combo: k, id, n: 3 } : burst(k, 3, ""), praise(i)]), { say: "gs_test" }, ...["jab", "lhook", "cross", "rknee", "jab", "cross", "lhook", "rknee"].map((k) => ({ rep: k, tag: "" }))] }];

// מה על המסך במסלול האורח: המכה שמתרגלים עכשיו (או זו שמסבירים עליה) וכמה מתוך שלוש. מיד אחרי הצלחה: "יפה"
export function teachView(run) {
  const c = run.cur, L = run.p.steps, at = Math.max(0, run.i), last = run.log.at(-1); if (!c && /^gs_ok/.test(last?.say)) return { good: true, id: at };
  const s = c ? L[at] : L.slice(at).find((x) => x.combo || x.burst || x.rep), T = L.filter((x) => x.rep), end = !s && T.length;
  if (end) return { ks: [T.at(-1).rep], n: T.length, of: T.length, id: at }; const ks = s.combo || [s.burst || s.rep];
  return s.rep ? { ks, n: T.indexOf(s), of: T.length, id: at } : { ks, n: c ? (c.reps || c.hits).length : 0, of: s.n, id: at };
}
export function program(sides, test = "punches", st = "orth") {
  if (test === "guest") return guestPath();
  if (test === "uppers") return uppers();
  if (test === "body") return bodies();
  if (test === "elbow") return elbows();
  if (test === "legs") return legMix();
  if (test === "low") return lows();
  if (test === "flow") return flow();
  if (test === "down") return downs();
  if (test === "kneemix") return kneeMix();
  if (test === "teep") return teeps();
  if (test === "jteep") return jteeps();
  if (test === "knee") return knees();
  if (test === "combo") return combos();
  if (test === "free") return [freePart()];
  if (test === "angles") return angles(sides);
  if (test === "fast") return fast(sides, st);
  if (test === "none") return none();
  if (test === "chin") return chinTest(); // רק בקישור ישיר. במסך: חלק מ"בלי מכות"
  if (test === "go") return goes(sides);
  const parts = sides.flatMap((s) => PARTS[s]).map((p) => ({ ...p, steps: [...p.steps] }));
  if (parts.length) parts.at(-1).steps.push({ chin: 3500 });
  return parts;
}

// מריץ חלק אחד. say(clip, interrupt) מחזיר כמה מ"ש הקליפ נמשך
// hits = מכות שהמונים של האפליקציה זיהו עכשיו: [{ arm: 15|16, t: שיא, k }]. הצפצוף אומר "תפסתי", אז הוא בא מהם. בלי hits (סימולציה): כל תנועה של היד.
// 25.12: סף של 0.8 שנ' מהקריאה (5.6) בוטל: 18 מכות אמיתיות נזרקו מוקדם יותר, והוא התעלם מהן
const SHORT = { g_f_front: "g_fs_front", g_f_left: "g_fs_left", g_f_right: "g_fs_right", g_f_side: "g_fs_side" }; // זווית שכבר הוסברה
export class GuideRun {
  constructor(part, armOf, { say, cue, seen, hush, told, ask = null }) { this.hush = hush || (() => {}); this.told = told || new Map(); /* מה כבר הוסבר באימון הזה */ this.how = null; this.ask = ask; this.p = part; this.armOf = armOf; this.say = say; this.cue = cue; this.seen = seen; this.i = -1; this.log = []; this.moves = []; this.w = {}; this.cur = null; this.at = 0; this.waitSince = 0; this.done = false; this.total = part.steps.reduce((n, s) => n + (s.burst || s.combo ? s.n : s.rep || s.go ? 1 : 0), 0); this.lastK = null; this.lastHit = 0; this.early = []; this.rt = []; this.goAt = 0; this.ok = 0; this.n = 0; }
  begin(now, wait = 1200) { this.at = now + wait; }
  // ההסברים (עדן 31.12): מלא בפעם הראשונה, אחר כך מינימלי, ושוב מלא רק כשמשהו השתנה או כשהמתאמן עומד ולא עושה כלום
  lead(keys) { this.p = { ...this.p, steps: [...keys.map((k) => ({ say: k, intro: true })), ...this.p.steps] }; }
  tell1(key, kind = key) { const again = this.told.get(kind) === key; this.told.set(kind, key); return again; } // true = זה בדיוק מה שכבר נאמר
  // כבר עושה את מה שעומדים להסביר: מדלגים על ההסבר, והמכות נספרות. קומבינציה: שתי מכות ראשונות לפי הסדר, כדי שג'ב נוסף לא ייחשב להתחלה שלה
  ahead(world, now) {
    if (!this.p.easy || !this.eager || !this.early.length) return false; const S = this.p.steps, skip = []; let j = this.i + 1; const yaw = yawOf(world);
    for (; S[j] && (S[j].name || S[j].face != null || S[j].say); j++) { if (S[j].must || (S[j].face != null && Math.abs(yaw - S[j].face) >= 22)) return false; skip.push(S[j]); }
    const s = S[j], ks = s?.combo || ((s?.burst || (this.p.path && s?.rep)) && [s.burst || s.rep]); if (!ks || (!skip.length && now >= this.at)) return false; const E = this.early.filter((h) => h.t > this.eager).sort((a, b) => a.t - b.t);
    const a = E.findIndex((h, i) => this.fits(h, ks[0]) && (ks.length < 2 || (E[i + 1] && this.fits(E[i + 1], ks[1])))); if (a < 0) return false;
    for (const x of skip) { if (x.face != null) this.log.push({ face: x.face, t: now, end: now, yaw: Math.round(yaw), ok: true, skipped: true }); else if (typeof x.say === "string") { if (!x.intro) this.how = x.say; this.log.push({ say: x.say, t: now, skipped: true }); } }
    if (s.rep) this.lastK = s.rep; this.early = E.slice(a); this.eager = E[a].t - 1; this.i = j - 1; this.at = now; this.hush(); return true;
  }
  help(c, now) { if (c.helped || !this.how || c.hits?.length || c.reps?.length || c.g?.length || c.moved || now - c.last < 4500) return false; c.helped = true; c.last = now + this.say(this.how, true); return true; } // עומד ולא זורק = לא הבין. מסבירים שוב, במלואו
  get step() { return this.p.steps[this.i]; }
  // השלב שעל המסך: מה שזורקים עכשיו, ובין השלבים מה שבא. כל התחנות מציגות ומשמיעות לפי זה (השפה האחידה, 2.1.2027)
  get view() {
    const S = this.p.steps, c = this.cur, ask = (s) => s.combo || (s.burst || s.rep || s.go ? [s.burst || s.rep || s.go] : null);
    if (c?.combo?.length) return { ks: c.combo, n: c.reps.length, of: c.n, c, g: c.g }; if (c?.burst) return { ks: [c.k], n: c.hits.length, of: c.n, c }; if (c?.k) return { ks: [c.k], n: this.n, of: this.total, c, go: !!c.go };
    const was = !c && this.log.at(-1); if (was?.burst) return { ks: [was.k], n: was.hits.length, of: was.n, c }; if (was?.combo?.length) return { ks: was.combo, n: was.reps.length, of: was.n, c, g: was.combo.map((k) => ({ k })) }; // נגמר הרגע: המספר הסופי נשאר עד שאומרים מה הבא
    if (c?.do) return { ks: [], big: c.big, c }; const L = S.slice(Math.max(0, this.i + 1)), nx = L.find((s) => ask(s) || s.do), x = nx || S.findLast((s) => ask(s)); if (!x) return { ks: [], c }; if (x.do) return { ks: [], big: x.big, c }; const last = !nx && this.log.findLast((q) => q.burst || q.combo);
    return { ks: ask(x), n: x.rep || x.go ? this.n : last ? (last.hits || last.reps).length : 0, of: x.rep || x.go ? this.total : x.n, c };
  }
  // אילו מכות ישמיעו עכשיו חבטה: מה שביקשנו ועוד לא נקלט. גם בזמן ההסבר, כשמכה נכונה כבר נספרת
  get wants() {
    const c = this.cur; if (c?.combo) { const left = [...c.combo]; for (const h of c.g || []) { const i = left.indexOf(h.k); if (i >= 0) left.splice(i, 1); } return left; }
    if (c?.k) return [c.k]; if (c?.chin || c?.do) return []; const q = this.p.steps.slice(Math.max(0, this.i + 1)).find((s) => !(s.say || s.name) || s.face != null), nx = q?.face != null ? null : q; if (!nx) return []; if (nx.rep) return nx.rep === this.lastK || (this.p.path && this.eager) ? [nx.rep] : []; return this.eager && (this.p.easy || this.p.path) ? nx.combo || (nx.burst ? [nx.burst] : []) : [];
  }
  // guard = שתי הידיים ליד הפנים · chin = האפליקציה התריעה עכשיו על סנטר גבוה
  update(world, now, guard, chin, seen = () => true, low = false, hits = null, im = null) { if (im) (this.proof ||= new Proof()).push(world, im.lm, now, im.W, im.H); // im = הנקודות בתמונה // low = יד גלויה למטה. רק אז מבקשים להרים ידיים
    const s = this.step, moves = {};
    for (const k of new Set(this.p.steps.flatMap((x) => x.combo || [x.rep || x.burst || x.go]).filter(Boolean))) { const a = this.armOf(k), id = a[2]; if (!(id in moves)) { const w = (this.w[id] ||= new MoveWatch(a)); if (seen(id)) { if (w.lost && now - w.lost > 300) w.seg = null; w.lost = 0; moves[id] = w.update(world, now); } else { w.lost ||= now; moves[id] = null; } } } // יד מוסתרת: לא מנחשים
    for (const [id, m] of Object.entries(moves)) if (m) this.moves.push([+id, m.start, m.peak, m.end]); // כל תנועה נרשמת, גם מכה שיצאה לפני הקריאה: אחרת היא תיראה כספירת שווא
    if (this.cur) {
      const c = this.cur;
      if (c.do) { if (now >= c.until) { this.cur = null; this.at = now + 900; } return; } // לא סופרים כאן, ולכן אין צליל של הצלחה או כישלון
      if (c.face != null) { // ממשיכים כשהגוף עומד בזווית שנייה שלמה. אחרי 15 שניות ממשיכים בכל מקרה, והזווית בפועל נשמרת
        const yaw = this.yaw = yawOf(world), over = c.face && yaw * Math.sign(c.face) > Math.abs(c.face) && Math.abs(yaw) < 100 && now > c.from + 3500, near = Math.abs(yaw - c.face) < 22 || over; /* הסתובב יותר מדי: אחרי 3.5 שנ' ממשיכים, והזווית בפועל נרשמת. 26.12 הוא חיכה 15 שנ' ב-75 מעלות */ c.since = near ? c.since || now : 0;
        if (c.since && hits?.length) this.early.push(...hits); if (!c.since) this.early = []; // זורק נכון ובזווית הנכונה עוד לפני שסיימתי לדבר: נספר
        const done = (skipped) => { c.yaw = Math.round(yaw); c.ok = !!c.since; c.end = now; this.cur = null; if (skipped) c.skipped = true; };
        if (c.since && this.ahead(world, now)) return done(true);
        if ((c.since && now - c.since > 700 && now > c.from - 1200) || now - c.t > 15000) { done(); const n = this.p.steps[this.i + 1]; if (n?.burst || n?.combo) this.at = now + this.say(this.tell1("g_f_ok") ? "g_go" : "g_f_ok", true) * 0.6; else this.at = now + 200; } /* "צא" רק אם עכשיו באמת זורקים */
        else if (now > (c.nag || c.from) + (c.nag ? 5000 : 3500)) { this.say(c.short && !c.nag ? c.full : yaw < c.face ? "g_f_more_left" : "g_f_more_right", true); c.nag = now; } // לא הסתובב: קודם ההסבר המלא, ואז לאיזה כיוון
        return;
      }
      if (c.chin) { if (chin) c.warned = now; if (now < c.until) return; this.at = now + this.say("g_chin_ok", true) + 300; this.cur = null; return; }
      if (c.combo) return this.combo(c, now, hits ? hits : Object.entries(moves).filter(([, m]) => m && m.start > c.t).map(([id, m]) => ({ arm: +id, t: m.peak, k: null })));
      const id = this.armOf(c.k)[2], w = this.w[id], mv = moves[id]; if (c.pre && hits) { const p = c.pre; c.pre = null; this.early = [...this.early, ...hits]; hits = [{ ...p }]; this.lastHit = Math.min(this.lastHit, p.t - 201); c.from = p.t - 1; }
      const h = hits ? hits.filter((x) => x.arm === id && x.t > this.lastHit + 200 && x.t > (c.from ?? c.t - (c.burst ? 600 : 100))).map((x) => ({ start: null, peak: x.t, end: null, got: x.k })) : mv && mv.start > c.t ? [mv] : [];
      if (hits && (isElbow(c.k) || c.any)) { // כל מכה של היד הזו היא המרפק. ואם הרשת לא ראתה כלום, תנועה שלמה של היד מספיקה: מחכים 0.45 שנ' שהרשת תספיק לדווח, ולא סופרים אותה פעמיים
        if (mv && mv.peak > c.t) this.soon = { ...mv, at: now }; const m = this.soon;
        for (const x of h) x.got = c.k; if (h.length) this.soon = null; else if (m && now - m.at > 450) { this.soon = null; if (m.peak > this.lastHit + (this.proof ? PROOF.gap : 450) && m.peak > c.t) if (!this.proof || this.proof.ok(id, m.peak, c.k, this.lastHit)) h.push({ start: m.start, peak: m.peak, end: m.end, got: c.k, byMove: true }); else (c.shake ||= []).push(m.peak); }
      }
      if (mv && mv.start > c.t + 400 && mv.size > 0.6 && !(this.proof && hits && (isElbow(c.k) || c.any) && !this.proof.ok(id, mv.peak, c.k, this.lastHit))) c.moved = now; // היד זזה, גם אם המונה לא זיהה מכה
      if (this.p.path && !c.burst) return this.pathRep(c, h, w, now);
      if (c.burst) {
        for (const x of h) { if (c.hits.length >= c.n) break; if (x.got && x.got !== c.k) { (c.other ||= []).push(x); if (this.p.teach) { this.lastHit = x.peak; this.seen(false, true, { ks: [c.k], got: x.got }); } continue; } // מכה אחרת: לא מצפצפים, ונרשם
          c.hits.push(x); this.lastHit = x.peak; this.ok++; this.n++; c.last = now; this.seen(true, c.hits.length >= c.n); }
        if (c.quick && c.hits.length && c.hits.length < c.n && now - c.last > 2200) { c.ok = false; c.end = now; this.n += c.n - c.hits.length; this.seen(false, true, { ks: [c.k], n: c.hits.length, of: c.n }); return this.next(now, 900); } // רצף מהיר שנגמר
        if (c.hits.length >= c.n) { c.ok = true; c.end = now; this.next(now, 900); }
        else if (w.lost && now - w.lost > 1500 && now - c.last > 5000) { c.ok = null; c.hidden = true; c.end = now; this.n += c.n - c.hits.length; this.seen(false, true, { ks: [c.k], hid: true }); this.next(now, 500); } // היד מוסתרת: לא מאשימים וממשיכים
        else if (this.help(c, now)) return;
        else if (now - c.last > (c.nags ? 9000 : 7000)) { if (c.nags) { c.ok = false; c.end = now; this.n += c.n - c.hits.length; this.seen(false, true, { ks: [c.k], n: c.hits.length, of: c.n }); this.next(now, 700); } else { c.nags = 1; c.last = now; this.say("g_more", true); } }
        return;
      }
      if (h.length && c.go && h[0].peak < c.t + 150) { this.lastHit = h[0].peak; c.early = true; c.ok = false; c.peak = h[0].peak; this.n++; this.seen(false, true, { ks: [c.k], soon: true }); return this.next(now, 300); } // יצא לפני "צא"
      if (h.length && h[0].got && h[0].got !== c.k) { Object.assign(c, h[0], { ok: false }); this.lastHit = c.peak; this.n++; this.seen(false, true, { ks: [c.k], got: c.got }); return this.next(now, isLeg(c.k) ? 1400 : 350); /* ברגליים: זמן לקרוא על המסך מה זיהיתי */ } // נזרקה או זוהתה מכה אחרת: צפצוף נמוך, וממשיכים
      if (h.length) { Object.assign(c, h[0], { ok: true }); this.lastHit = h[0].peak; if (c.go) this.rt.push(c.peak - c.t); this.ok++; this.n++; this.seen(true, true); return this.next(now, 350); }
      const late = now - c.t, limit = c.go ? 2500 : isLeg(c.k) ? 7000 : 5000;
      if (w.lost && now - w.lost > 1500 && late > 4000) { c.ok = null; c.hidden = true; this.n++; this.seen(false, true, { ks: [c.k], hid: true }); return this.next(now, 500); } // היד מוסתרת מהמצלמה: לא יודעים אם נזרקה, ולא מעירים
      if (c.moved && now - c.moved > 1200 && !w.seg) { c.ok = false; this.n++; this.seen(false, true, { ks: [c.k] }); return this.next(now, 300); } // זרק ולא תפסתי: צפצוף נמוך וממשיכים, בלי לעכב אותו
      if (late > limit && !w.seg) {
        c.ok = false; this.seen(false, true, { ks: [c.k] });
        if (c.go || c.try > 1) { this.n++; return this.next(now, 300); }
        const d = this.say("g_again", true); this.next(now, d + 100); this.i--; this.retry = true; this.lastK = null;
      }
      return;
    }
    if (hits?.length) this.early.push(...hits); // 6.7: מי שמתחיל קומבינציה כשהקול עוד מסיים לדבר: המכות נשמרות
    if (now < this.at && !this.ahead(world, now)) return;
    const nx = this.p.steps[this.i + 1];
    if (!nx || this.p.enough?.()) { this.done = true; return; } // enough: במסלול עוצרים ברגע שיש מספיק
    const pre = nx.rep && nx.rep === this.lastK ? this.early.filter((h) => h.t > this.lastHit + 200 && h.t > (this.eager || 0) && this.armOf(nx.rep)[2] === h.arm) : []; if (nx.rep) this.early = pre; // מכה שחוזרת על עצמה: מי שזורק מהר לא מאבד מכות בין בקשה לבקשה
    if ((nx.rep || nx.go) && !pre.length) { // לפני קריאה: היד סיימה לזוז. ממתינים שנייה לכל היותר, ורק כשרואים יד למטה מחכים עוד
      this.waitSince ||= now;
      const w = this.w[this.armOf(nx.rep || nx.go)[2]], waited = now - this.waitSince;
      if (!(guard && (w.lost || w.still(now) > 150)) && waited < (low ? 8000 : 1000)) { if (low && waited > 3500 && !this.nagged) { this.nagged = true; this.say("hands_up", true); } return; }
      this.nagged = false; this.waitSince = 0;
    }
    this.i++;
    if (nx.say && nx.face == null) { let key = typeof nx.say === "function" ? nx.say(this) : nx.say; if (nx.intro && this.tell1(key, key === "g_intro" ? key : "intro")) { this.log.push({ say: key, t: now, skipped: true }); this.eager ||= now; return; } // אותה פתיחה כמו בפעם הקודמת
      if (!nx.intro && typeof nx.say === "string") this.how = key; if (/^cx:fx_only:/.test(key) && this.tell1("fx_only")) key = key.replace("fx_only:", ""); const d = this.say(key, true); if (nx.sets) this.lastK = nx.sets; this.early = []; this.eager = now; this.log.push({ say: key, t: now }); this.at = now + d + (nx.hold || (this.p.steps[this.i + 1]?.burst ? 0 : 500)); return; } // לפני רצף אין המתנה: אפשר להתחיל מיד
    if (nx.do) { const d = this.say(nx.do, true); this.cur = { do: nx.do, big: nx.big, key: nx.k, n: nx.n, t: now, from: now + d, until: now + d + nx.hold }; this.log.push(this.cur); return; }
    if (nx.face != null) { const short = this.tell1(nx.say) && SHORT[nx.say], d = this.say(short || nx.say, true); this.early = []; this.eager = now; this.cur = { face: nx.face, full: nx.say, short: !!short, t: now, from: now + d }; this.log.push(this.cur); return; }
    if (nx.chin) { const d = this.say("g_chin", true); this.cur = { chin: true, t: now, until: now + d + nx.chin }; this.log.push(this.cur); return; }
    if (nx.name) { this.lastK = nx.name; this.log.push({ say: "name:" + nx.name, t: now }); this.at = now + this.cue(nx.name, "") + 600; return; }
    if (nx.burst) { this.cur = { k: nx.burst, tag: nx.tag, any: nx.any, quick: nx.quick, burst: true, n: nx.n, hits: [], t: now, last: now, ok: null }; this.lastK = nx.burst; this.log.push(this.cur); const e = this.early.filter((h) => this.eager && h.t > this.eager && this.fits(h, nx.burst)); this.early = []; this.eager = 0; for (const h of e.slice(0, nx.n)) { this.cur.hits.push({ start: null, peak: h.t, end: null, got: h.k }); this.lastHit = h.t; this.ok++; this.n++; this.seen(true, this.cur.hits.length >= nx.n); } return; }
    if (nx.combo && this.tell) { this.tell = false; this.i--; this.at = now + this.say("g_cmb_" + nx.id, true); return; } // אחרי הפסקה מזכירים מה זורקים
    if (nx.combo) { this.cur = { combo: nx.combo, id: nx.id, show: nx.show, n: this.left ?? nx.n, reps: [], g: [], t: now, last: now }; this.left = null; this.log.push(this.cur); const e = this.eager ? this.early.filter((h) => h.t > this.eager) : this.early; this.early = []; this.eager = 0; this.combo(this.cur, now, e, true); return; }
    if (nx.go) { this.goAt ||= now + 1200 + Math.random() * 2000; if (now < this.goAt) { this.i--; return; } this.goAt = 0; this.cur = { k: nx.go, go: true, tag: "", try: 1, t: now, ok: null }; this.log.push(this.cur); this.say("g_go", true); return; } // זמן אקראי, כדי שלא ינחש
    this.cur = { k: nx.rep, tag: nx.tag, try: this.retry ? 2 : 1, t: now, ok: null, ...(pre.length && { pre: pre[0] }) }; this.early = pre.slice(1); this.eager = 0; this.retry = false;
    this.log.push(this.cur); if (nx.rep !== this.lastK) this.cue(nx.rep, nx.tag); this.lastK = nx.rep;
  }
  // קומבינציה = קבוצת מכות עם שקט אחריה. סופרים גם כשלא כל המכות זוהו נכון (צפצוף אמצעי), כי האמת היא מה שביקשנו: בדיוק מהטעויות האלה לומדים
  combo(c, now, hits, early) {
    const L = c.combo.length, due = () => isLeg(c.combo[L - 1]) && !c.g.some((h) => isLeg(h.k)), full = () => c.g.length >= L && !due(); // 6.3: אגרוף מוחזק נספר לפעמים פעמיים ותופס את המקום של הבעיטה. בלי הבעיטה הקומבינציה לא נגמרה (28.12: 3 טיפים אמיתיים יצאו 0 מ-3)
    for (const h of [...hits].sort((a, b) => a.t - b.t)) { if (!early && h.t < c.t - 1500) continue; // הזיהוי מגיע 0.3 שנ' אחרי המכה, ומכה מוקדמת שייכת לאותה קומבינציה
      if (c.g.length && h.t - c.g.at(-1).t > (full() ? 800 : isLeg(h.k) ? 2000 : 1400)) this.closeCombo(c, now); c.g.push({ k: h.k, t: h.t, arm: h.arm }); c.g.sort((a, b) => a.t - b.t); } // ברך מזוהה מהר יותר מאגרוף, ויכולה להגיע לפניו
    if (c.g.length && now - c.g.at(-1).t > (full() ? 900 : isLeg(c.combo[c.g.length]) || (c.g.length >= L && due()) ? 2700 : 1750)) this.closeCombo(c, now); /* 7.5: טיפ יוצא לאט יותר ומזוהה מאוחר יותר. 27.12 שני טיפים הגיעו אחרי שהקומבינציה נסגרה */ // הזיהוי מגיע כ-0.33 שנ׳ אחרי השיא
    if (c.reps.length >= c.n || (c.reps.length && !c.g.length && this.p.enough?.())) { c.ok = true; c.end = now; return this.next(now, 700); }
    if (this.help(c, now)) return;
    if (!c.g.length && now - c.last > (c.nags ? 10000 : 8000)) { if (this.p.path) { c.last = now; c.nags = (c.nags || 0) + 1; this.seen(false, true, { ks: c.combo }); const ms = this.ask({ combo: c.combo, from: now - 7500, none: true }, now); if (c.nags > 2) { c.ok = null; c.end = now; this.next(now, 500 + ms); } return; } if (c.nags) { c.ok = false; c.end = now; this.n += c.n - c.reps.length; this.seen(false, true, { ks: c.combo }); this.next(now, 700); } else { c.nags = 1; c.last = now; this.say("g_more", true); } }
  }
  // במסלול כל מכה היא בקשה אחת עם תשובה אחת. מה לא נקלט ולמה מחליט why.js (ask), והוא מחזיר כמה מ"ש הוא מדבר
  pathRep(c, h, w, now) {
    if (h.length) { const good = !h[0].got || h[0].got === c.k; Object.assign(c, h[0], { ok: good }); c.end = now; this.lastHit = c.peak; this.n++; if (good) this.ok++; const ms = this.ask(c, now), same = this.p.steps[this.i + 1]?.rep === c.k && !this.p.enough?.(); this.seen(good, !good || !same, { ks: [c.k], got: c.got }); return this.next(now, (isLeg(c.k) && !good ? 1000 : good && same ? 60 : 350) + ms); } // אותה מכה שוב ושוב: חבטה על כל אחת, והצלחה בסוף הרצף. כמו בכל תחנה
    const leg = isLeg(c.k), late = now - c.t, hid = w.lost && now - w.lost > 1500 && late > 4000; /* היד נעלמה, אולי באמצע מכה: לא מחכים לה לנצח */ if (!hid && (w.seg || !((c.moved && now - c.moved > (leg ? 1800 : 1200)) || late > (leg ? 8000 : 6000) * (this.p.ease || 1)))) return; if (hid) w.seg = null;
    c.ok = null; c.end = now; this.n++; this.seen(false, true, { ks: [c.k], hid }); this.next(now, 500 + this.ask(c, now));
  }
  fits(h, k) { return h.k === k || (isElbow(k) && h.arm === this.armOf(k)[2]); } // עד שהרשת תכיר מרפק: היד הנכונה מספיקה
  closeCombo(c, now) {
    const g = c.g, L = c.combo.length, part = () => { if (g.length && g.at(-1).t >= c.t && g.some((h) => h.k && c.combo.some((k) => this.fits(h, k)))) this.seen(false, true, { ks: c.combo, hits: g }); }; /* נשמעו חבטות והקומבינציה לא הושלמה: אומרים מה חסר, ולא שותקים. לא נספר כחזרה */ c.g = []; if (g.length && g.length < L && g[0].k && (g.at(-1).t < c.t || !g.some((h) => c.combo.some((k) => this.fits(h, k))))) return; // חלקי, וגם: תנועה שלא שייכת לקומבינציה (הגנה, ניגוב פנים) או שנגמרה לפני הזמן. קומבינציה שלמה נספרת תמיד, גם כשכל הסוגים זוהו לא נכון
    if (g.length < (this.p.path ? 1 : Math.max(1, L - 1)) && !(L > 3 && g.length > 1) || c.reps.length >= c.n) return void (c.reps.length < c.n && part()); // מכה בודדת באוויר. לא מאפסים את השעון, כדי שלא ניתקע כשיד אחת מוסתרת
    let i = 0; for (const h of g) if (this.fits(h, c.combo[i])) i++;
    const ok = i === L; c.last = now; c.reps.push({ ok, hits: g }); this.n++; if (ok) this.ok++; this.seen(ok, true, { ks: c.combo, hits: g }); this.ask?.({ combo: c.combo, rep: c.reps.at(-1), from: Math.max(c.t, g[0].t - 600) }, now); /* קומבינציה שלא כולה זוהתה: אותו צליל "לא" כמו בכל התחנות */
  }
  // אחרי הפסקה: מה שנקטע באמצע מתחיל מחדש ולא נספר. ברצף, מה שנתפס נשאר. אומרים שוב את שם המכה, כי עבר זמן
  resume(now) {
    this.early = [];
    const c = this.cur, face = this.p.steps.slice(0, this.i + 1).findLast((x) => x.face != null); this.w = {}; this.waitSince = this.goAt = 0; this.at = now + 700; this.lastHit = now;
    if (c?.burst) { c.last = now + this.cue(c.k, c.tag); (c.back ||= []).push(now); return; }
    this.lastK = null; this.cur = null;
    if (c?.combo) { this.tell = true; c.end = now; this.left = c.n - c.reps.length; this.i--; } // מה שנזרק נשאר, וממשיכים את השאר
    else if (c?.again) c.cut = true; // נקטע כשביקשנו שוב את הזווית: מבקשים אותה שוב
    else if (c) { c.cut = true; c.end = now; this.i--; this.retry = c.try > 1; }
    if (face && (c?.face == null || c.again)) { this.cur = { face: face.face, again: true, t: now, from: now + this.say(face.say, true) }; this.log.push(this.cur); return; } // הלך לטלפון וחזר: קודם חוזרים לזווית, אחרת המכות נרשמות בזווית לא נכונה
    const nx = this.p.steps[this.i + 1], k = nx?.go || nx?.burst; if (k) this.at = now + this.cue(k, nx.tag || "") + (nx.go ? 600 : 100);
  }
  next(now, gap) { this.cur = null; this.at = now + gap; this.waitSince = 0; }
  meta(t0) { const r = (x) => (x == null ? null : Math.round(x - t0)); return { part: this.p.name, mix: !!this.p.mix, done: this.done, moves: this.moves.map(([id, ...t]) => [id, ...t.map(r)]), rt: this.rt.map((x) => Math.round(x)), calls: this.log.map((c) => ({ ...(c.combo ? { combo: c.combo, id: c.id, n: c.n, t: r(c.t), end: r(c.end), ok: c.ok, reps: c.reps.map((x) => ({ ok: x.ok, hits: x.hits.map((h) => [h.k, r(h.t), h.arm]) })) } : c.burst ? { burst: c.k, tag: c.tag, n: c.n, t: r(c.t), end: r(c.end), ok: c.ok, hidden: c.hidden, hits: c.hits.map((x) => r(x.peak)), byMove: c.hits.filter((x) => x.byMove).length || undefined, shake: c.shake?.map(r), other: c.other?.map((x) => [x.got, r(x.peak)]) } : c.say ? { say: c.say, t: r(c.t) } : c.do ? { do: c.do, key: c.key, n: c.n, t: r(c.t), from: r(c.from), until: r(c.until) } : c.face != null ? { face: c.face, yaw: c.yaw, ok: c.ok, t: r(c.t), end: r(c.end) } : c.chin ? { chin: true, t: r(c.t), until: r(c.until), warned: r(c.warned) } : { k: c.k, tag: c.tag, try: c.try, t: r(c.t), ok: c.ok, hidden: c.hidden, go: c.go, early: c.early, cut: c.cut, got: c.got, start: r(c.start), peak: r(c.peak), end: r(c.end) }), cut: c.cut })) }; }
}
// הטקסטים. אותם מפתחות ב-audio/clips.json (הקול), וכאן לגיבוי בקול המערכת
export const TEXT = { ...FREE_TEXT,
  g_fs_front: "ישר מולי", g_fs_left: "כתף שמאל קדימה", g_fs_right: "כתף ימין קדימה", g_fs_side: "כמעט בצד",
  gs_in: "נעים להכיר. רגל אחת קדימה, ידיים ליד הפנים. שלוש חזרות מכל מכה. פעמון אומר שהצלחת", gs_jab: "ג'ב. היד הקדמית ישר קדימה, ומיד חוזרת לפנים. שלוש פעמים", gs_cross: "קרוס. היד האחורית ישר קדימה, והירך מסתובבת איתה. שלוש פעמים", g_cmb_gs12: "ועכשיו ביחד. ג'ב, קרוס. שלוש פעמים", gs_hook: "הוק ביד הקדמית. המרפק עולה לגובה הכתף, והיד באה מהצד. שלוש פעמים", g_cmb_gs123: "שלוש מכות ברצף. ג'ב, קרוס, הוק. שלוש פעמים", gs_knee: "ברך. הרגל האחורית עולה ישר קדימה, והירך נדחפת לפנים. שלוש פעמים", g_cmb_gs12k: "ג'ב, קרוס, ברך. שלוש פעמים", gs_ok1: "יפה, תפסתי את כולן", gs_ok2: "מעולה, בדיוק ככה", gs_ok3: "מצוין. ממשיכים", gs_on: "זה יבוא עם הזמן. ממשיכים", gs_test: "עכשיו בלי הסברים. אני אומר מכה, וזורקים רק אותה",
  g_in_body: "ראש או בטן, באוויר. אני אומר ג'ב או קרוס, ולאן, ואתה זורק ארבע פעמים, בקצב שלך. לבטן יורדים עם הברכיים, כמו באימון. אחרי כל מכה חוזרים לגארד", g_bd_jh: "ג'ב לראש", g_bd_jb: "ג'ב לבטן", g_bd_ch: "קרוס לראש", g_bd_cb: "קרוס לבטן",
  g_in_elbow: "מרפקים, באוויר. מרפק מהצד, באותו מסלול כמו הוק. אני אומר איזו יד, ואתה זורק ארבע פעמים, בקצב שלך. אחרי כל מרפק חוזרים לגארד", g_in_elup: "עכשיו מרפק עולה, מלמטה למעלה, כמו אפרקט. ארבע פעמים בכל יד", g_in_elmix: "עכשיו מכה אחת בכל פעם, לא בקומבינציה. פעם מרפק, ופעם הוק או אפרקט. תקשיב איזו אני אומר, ואחרי כל אחת תחזור לגארד", g_in_elca: "קומבינציות. אותה קומבינציה, פעם עם הוק ופעם עם מרפק. אחרי כל קומבינציה תחזור לגארד לשנייה", g_in_elcb: "עוד קומבינציות. גם כאן, פעם עם מרפק ופעם בלי", g_in_eln: "חלק אחרון, בלי לזרוק אף מכה. תנועות שדומות למרפק, כדי שאדע להבדיל", g_n_cover: "תכסה את הראש עם שתי הידיים, כמו מול מכה, ותחזור לגארד. כמה פעמים, פעם ימין ופעם שמאל", g_x3: "שלוש פעמים",
  g_intro: "אני אומר מה לזרוק. חבטה, קלטתי את המכה. פעמון, הצלחת. זמזום, לא",
  g_part1: "חלק ראשון", g_part2: "חלק שני", g_part3: "חלק שלישי", g_part4: "חלק רביעי", g_part5: "חלק חמישי", g_part6: "חלק שישי ואחרון",
  g_in_hook_right: "הוקים ביד ימין", g_in_hook_left: "הוקים ביד שמאל", g_in_upper_right: "אפרקטים ביד ימין", g_in_upper_left: "אפרקטים ביד שמאל",
  g_in_mix: "שלוש מכות מתחלפות",
  g_low: "שש חזרות לגובה הסנטר", g_high: "עכשיו שש חזרות גבוה יותר, לגובה הרקה", g_slow: "שש חזרות לאט", g_fast: "עכשיו שש חזרות בקצב רגיל, מהיר",
  g_mix: "כל פעם אני אומר מכה אחרת. תקשיב, ותזרוק רק אותה",
  g_hold: "יפה. תישאר בגארד, הפסקה קצרה", g_again: "לא ראיתי. עוד פעם",
  g_rest: "סיימנו את החלק הזה. תוריד ידיים ותנוח. כשאתה מוכן, תרים גארד",
  g_chin: "עכשיו לא זורקים. תרים את הסנטר למעלה, ותחזיק", g_chin_ok: "מצוין. תוריד את הסנטר",
  g_in_angle: "בכל זווית זורקים כל מכה פעמיים", g_f_front: "ישר מול המצלמה, כמו הדמות", g_f_left: "להסתובב במקום, כמו הדמות. כתף שמאל קדימה", g_f_right: "להסתובב במקום, כמו הדמות. כתף ימין קדימה", g_f_side: "להסתובב עוד, כמעט בצד, כמו הדמות. כתף שמאל קדימה",
  g_f_more_left: "עוד קצת. תקרב את הכתף השמאלית למצלמה", g_f_more_right: "עוד קצת. תקרב את הכתף הימנית למצלמה", g_f_ok: "זו הזווית. צא!",
  g_in_fast: "רצף מהיר. אני אומר מכה, ואתה זורק אותה חמש פעמים ברצף, בלי לעצור",
  g_d_jab: "חמישה ג'בים, מהר", g_d_cross: "חמישה קרוסים, מהר", g_d_hook_right: "חמישה הוקים ימין, מהר", g_d_hook_left: "חמישה הוקים שמאל, מהר", g_d_upper_right: "חמישה אפרקטים ימין, מהר", g_d_upper_left: "חמישה אפרקטים שמאל, מהר",
  g_in_go: "תזמון. אני אומר איזו מכה, ואתה זורק אותה רק כשאני אומר צא", g_go: "צא!", g_more: "עוד לא תפסתי את כולן. תמשיך",
  g_in_chin: "עכשיו לומדים את הסנטר שלך. לא זורקים, רק מזיזים את הראש ומחזיקים",
  g_ch_ok: "גארד רגיל. תסתכל עליי כמו על יריב", g_ch_bit: "תרים את הסנטר קצת", g_ch_up: "תרים את הסנטר גבוה, האף לתקרה", g_ch_down: "תצמיד את הסנטר לחזה", g_ch_side: "תסתכל על היריב, ותזיז את הראש מצד לצד",
  g_in_none: "עכשיו לא זורקים אף מכה. אני אומר מה לעשות, ובודק שאני לא סופר סתם",
  g_n_move: "תזוז בגארד, קדימה, אחורה ולצדדים", g_n_feint: "תעשה הטעיות קטנות עם הכתפיים והידיים, בלי לזרוק", g_n_face: "תיגע בפנים, תסדר את הכפפות, ותחזור לגארד", g_n_slip: "תתחמק עם הראש, מצד לצד, ותרד למטה", g_n_kick: "שלוש או ארבע בעיטות נמוכות, באוויר", g_n_walk: "תלך לכיוון הטלפון, ותחזור למקום",
  g_in_cmb: "קומבינציות. אני אומר פעם אחת, ואתה זורק בקצב שלך", g_next_cmb: "הקומבינציה הבאה",
  g_cmb_12: "ג'ב, קרוס. חמש פעמים", g_cmb_123: "ג'ב, קרוס, הוק. חמש פעמים", g_cmb_1234: "ג'ב, קרוס, הוק, אפרקט ביד האחורית. חמש פעמים",
  g_in_kr: "ברכיים עם הרגל האחורית. ברך ישרה קדימה, וחזרה לעמידה. חמש מכל זווית", g_in_kl: "ברכיים עם הרגל הקדמית. ברך ישרה קדימה, וחזרה לעמידה. חמש מכל זווית", g_kn5: "חמש ברכיים, בקצב שלך",
  g_in_kc: "ברך בתוך קומבינציה", g_cmb_12k: "ג'ב, קרוס, ברך אחורית. חמש פעמים",
  g_in_kn: "חלק אחרון, בלי ברכיים. אני אומר מה לעשות, ולומד מה לא לספור", g_n_check: "תרים רגל להגנה, כמו מול בעיטה. פעם אחת ימין, פעם אחת שמאל", g_n_step: "צעדים בגארד, ותחליף רגל קדמית", g_n_duck: "תרד למטה בברכיים, ותעלה",
  g_in_teep: "טיפ תאילנדי. אני אומר איזו רגל, ואתה זורק ארבע פעמים, בקצב שלך. אחרי כל טיפ חוזרים לעמידה", g_in_jteep: "טיפ יפני. אני אומר איזו רגל, ואתה זורק ארבע פעמים, בקצב שלך. אחרי כל טיפ חוזרים לעמידה", g_x4: "כל רגל ארבע פעמים",
  g_in_tc: "טיפ בתוך קומבינציה", g_cmb_12t: "ג'ב, קרוס, טיפ ברגל האחורית. שלוש פעמים", g_cmb_t23: "טיפ ברגל הקדמית, קרוס, הוק. שלוש פעמים", g_in_km: "ברך בין אגרופים", g_cmb_65k3: "אפרקט אחורי, אפרקט קדמי, ברך אחורית, הוק. ארבע פעמים", g_cmb_123k: "ג'ב, קרוס, הוק, ברך אחורית. ארבע פעמים", g_cmb_2j2: "קרוס, ברך קדמית, קרוס. ארבע פעמים",
  g_in_tn: "חלק אחרון. תנועות שדומות לטיפ, כדי שאדע להבדיל", g_n_tfake: "תרים את הברך כאילו אתה נותן טיפ, ותחזיר בלי לבעוט", g_n_lunge: "צעד גדול קדימה, וצעד גדול אחורה",
  g_in_low: "לואו קיק, באוויר. אני אומר איזו רגל, ואתה בועט ארבע פעמים, לגובה הירך, בקצב שלך. אחרי כל בעיטה חוזרים לעמידה", g_in_lc: "לואו קיק בתוך קומבינציה", g_cmb_12l: "ג'ב, קרוס, לואו קיק ברגל האחורית. שלוש פעמים", g_cmb_3l: "הוק ביד הקדמית, לואו קיק ברגל האחורית. שלוש פעמים", g_in_ln: "חלק אחרון. תנועות שדומות ללואו קיק, כדי שאדע להבדיל",
  g_in_down: "ידיים למטה, באוויר. הפעם כל קומבינציה מתחילה כששתי הידיים בגובה המותן, וגם חוזרת לשם. בלי גארד, זה בכוונה", g_cmb_123h: "ג'ב, קרוס, הוק. הידיים יוצאות מהמותן וחוזרות למותן", g_in_de: "עכשיו מתחילים מהגארד, ומסיימים עם הידיים למטה", g_cmb_12e: "ג'ב, קרוס, ומורידים ידיים", g_cmb_32e: "הוק, קרוס, ומורידים ידיים", g_in_dl: "עכשיו רק היד הקדמית למטה, והאחורית ליד הסנטר", g_cmb_123l: "ג'ב, קרוס, הוק. היד הקדמית מתחילה מהמותן", g_cmb_563h: "אפרקט, אפרקט, הוק. שתי הידיים יוצאות מהמותן", g_in_dn: "חלק אחרון. ידיים למטה, בלי לזרוק אף מכה, ואני לומד מה לא לספור", g_n_raise: "תוריד את הידיים למותן, ותרים אותן חזרה לגארד. שוב ושוב, פעם לאט ופעם מהר", g_n_hang: "תזוז בעמידה כשהידיים למטה", g_n_loose: "תשחרר ידיים וכתפיים, כמו בין סיבובים",
  g_in_flow: "זרימה. קודם זזים בלי לזרוק אף מכה, ואני לומד מה לא לספור", g_fl_roll: "גלגול מתחת להוק, מצד לצד, עם הידיים בגארד", g_fl_load: "תיטען כאילו אתה עומד לזרוק מכה, ותחזור לגארד בלי לזרוק", g_fl_parry: "חסימות והסטות עם הידיים, כאילו מישהו זורק עליך", g_fl_reset: "תוריד את הידיים, תנער אותן, ותחזור לגארד. כמה פעמים",
  g_in_pace: "עכשיו אותה קומבינציה בשלושה קצבים: לאט, רגיל, והכי מהר שלך. אחרי כל אחת חוזרים לגארד לשנייה", g_cmb_123s: "ג'ב, קרוס, הוק, לאט. פעמיים", g_cmb_123n: "ג'ב, קרוס, הוק, בקצב רגיל. שלוש פעמים", g_cmb_123f: "ג'ב, קרוס, הוק, הכי מהר שלך. חמש פעמים",
  g_cmb_563s: "אפרקט קדמי, אפרקט אחורי, הוק, לאט. פעמיים", g_cmb_563n: "אפרקט קדמי, אפרקט אחורי, הוק, בקצב רגיל. שלוש פעמים", g_cmb_563f: "אפרקט קדמי, אפרקט אחורי, הוק, הכי מהר שלך. חמש פעמים",
  g_in_def: "הגנה בין מכות. עושים את הכל ברצף אחד", g_cmb_12d2: "ג'ב, קרוס, התחמקות עם הראש, ועוד קרוס. שלוש פעמים", g_cmb_3r3: "הוק ביד הקדמית, גלגול, ועוד הוק באותה יד. שלוש פעמים", g_cmb_f12: "הטעיה, ואז ג'ב, קרוס. שלוש פעמים",
  g_in_walk: "עכשיו זזים כל הזמן, במעגל, ולא נשארים בזווית אחת", g_cmb_walk: "כל כמה צעדים, ג'ב, קרוס, הוק. עשר פעמים", g_in_exam: "חלק אחרון, המבחן שלי", g_fl_free: "דקה של שדו חופשי, רק ידיים. מכות, התחמקויות ותנועה, איך שבא לך",
  g_in_legs: "ברך או טיפ. כל פעם אני אומר מה לזרוק, ואיזו רגל. פעמון, זיהיתי נכון. זמזום, זיהיתי משהו אחר",
  g_in_tm: "עכשיו מתחלפים. תקשיב טוב, כל פעם אני אומר טיפ תאילנדי או טיפ יפני, ואיזו רגל", g_c_teep_right_thai: "טיפ תאילנדי, ימין", g_c_teep_left_thai: "טיפ תאילנדי, שמאל",
  p_paused: "עצרנו רגע. הכל שמור", p_back: "חוזרים. תעמוד במקום, ותרים גארד",
  g_end: "זהו, סיימנו הכל. עבודה טובה. אל תסגור את המסך עד שהקבצים עולים",
  g_c_hook_right_low: "הוק ימין, לסנטר", g_c_hook_right_high: "הוק ימין, גבוה", g_c_hook_left_low: "הוק שמאל, לסנטר", g_c_hook_left_high: "הוק שמאל, גבוה",
  g_c_upper_right_slow: "אפרקט ימין, לאט", g_c_upper_right_fast: "אפרקט ימין, מהר", g_c_upper_left_slow: "אפרקט שמאל, לאט", g_c_upper_left_fast: "אפרקט שמאל, מהר",
};
