// שיאים בתוך הסט (עדן 27.12.2026): היציאה, החזרה והתגובה הכי מהירות, והכי איטיות. חישוב בלבד, בלי ציור.
// יציאה וחזרה נמדדות מול הזמן הרגיל של אותה מכה, אחרת הוק לא ינצח ג'ב אף פעם. החציון מ-16 הקלטות (27.12), במ"ש: [יציאה, חזרה]
export const TYPICAL = { jab: [177, 202], cross: [130, 215], lhook: [162, 225], rhook: [157, 260], lupper: [167, 237], rupper: [128, 183] };
const FROM = 3; // כמה מדידות צריך לפני שיש שיא. מכה ראשונה היא לא שיא
const GAP = { out: 0.05, ret: 0.05, react: 25 }; // הפרש קטן מזה הוא רעש של המדידה, לא שיא
export class Records {
  constructor() { this.reset(); }
  reset() { this.v = { out: [], ret: [], react: [] }; }
  // x = { k, out, ret, react } במ"ש, מה שנמדד. מחזיר { fast: ["out", ...], slow: [...] }
  add({ k, out, ret, react }) {
    const t = TYPICAL[k], r = { fast: [], slow: [] };
    for (const [m, v] of [["out", t && out > 0 ? out / t[0] : null], ["ret", t && ret > 0 ? ret / t[1] : null], ["react", react > 0 ? react : null]]) {
      if (v == null) continue; const q = this.v[m];
      if (q.length >= FROM) { if (v <= Math.min(...q) - GAP[m]) r.fast.push(m); else if (v >= Math.max(...q) + GAP[m]) r.slow.push(m); }
      q.push(v);
    }
    return r;
  }
}
const NAME = { out: "יציאה", ret: "חזרה", react: "תגובה" };
export function recordText({ fast, slow }, x) { // שורה אחת קצרה, נקראת במבט
  const s = (m) => (x[m] / 1000).toFixed(2);
  if (fast.length > 1) return fast.length === 3 ? "שיא משולש" : `שיא כפול: ${fast.map((m) => NAME[m]).join(", ")}`;
  if (fast.length) return `שיא ${NAME[fast[0]]} ${s(fast[0])}`;
  return slow.length ? `${slow.map((m) => NAME[m]).join(", ")} ${slow.length > 1 ? "איטיות" : "איטית " + s(slow[0])}` : "";
}
