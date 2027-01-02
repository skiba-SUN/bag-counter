// השפה האחידה (עדן 2.1.2027: "אנחנו צריכים שפה אחידה לכל המשחקים ולכל התחנות"). אותם צלילים ואותם סימונים בכל תחנה, משחק ומסלול. תחנה חדשה משתמשת רק במה שכאן, ו-qa/lang.mjs עובר על כולן
// חבטה = קלטתי מכה, אחת לכל מכה, בשיא שלה · "הצלחת" = עשית את כל מה שביקשתי · "לא" = לא נקלט או לא זה, ועל המסך כתוב מה
// שלושה זוגות, ועדן בוחר. בכל זוג שני הצלילים שונים באופי ולא רק בגובה (1.0: אותו צפצוף, פעם גבוה ופעם נמוך)
// תו: [צורת גל, תדר, לאיזה תדר, מתי, כמה זמן, עוצמה]
export const MARKS = {
  bell: { name: "פעמון וזמזום", ok: [["sine", 1319, 1319, 0, 0.7, 0.3], ["sine", 2637, 2637, 0, 0.35, 0.12], ["sine", 1976, 1976, 0.13, 0.9, 0.3], ["sine", 3951, 3951, 0.13, 0.4, 0.1]], no: [["sawtooth", 233, 228, 0, 0.16, 0.26], ["square", 247, 241, 0, 0.16, 0.12], ["sawtooth", 196, 185, 0.22, 0.34, 0.28], ["square", 208, 196, 0.22, 0.34, 0.13]] },
  coin: { name: "ניצחון ונפילה", ok: [["triangle", 1047, 1047, 0, 0.1, 0.4], ["triangle", 1319, 1319, 0.09, 0.1, 0.4], ["triangle", 1568, 1568, 0.18, 0.1, 0.4], ["triangle", 2093, 2093, 0.27, 0.45, 0.4]], no: [["sawtooth", 420, 95, 0, 0.55, 0.28]] },
  drop: { name: "טיפה ודפיקה", ok: [["sine", 900, 2400, 0, 0.11, 0.5], ["sine", 1200, 3000, 0.15, 0.13, 0.5]], no: [["square", 311, 300, 0, 0.08, 0.24], ["square", 311, 300, 0.14, 0.08, 0.24], ["square", 233, 220, 0.28, 0.24, 0.24]] },
};
export function playMark(ac, kind, ok) { // מחזיר כמה מ"ש הצליל
  const L = (MARKS[kind] || MARKS.bell)[ok ? "ok" : "no"], t0 = ac.currentTime; let end = 0;
  for (const [type, f0, f1, at, d, v] of L) { const o = ac.createOscillator(), g = ac.createGain(), t = t0 + at; o.type = type; o.frequency.setValueAtTime(f0, t); if (f1 !== f0) o.frequency.exponentialRampToValueAtTime(f1, t + d); g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(v, t + 0.008); g.gain.exponentialRampToValueAtTime(0.001, t + d); o.connect(g); g.connect(ac.destination); o.start(t); o.stop(t + d + 0.02); end = Math.max(end, at + d); }
  return end * 1000;
}
// מה כתוב כשלא הצליח: מה לא נקלט, או מה ראיתי במקום. x = { ks: מה ביקשנו, got: מה זוהה במכה בודדת, hits: מה זוהה בקומבינציה, n/of: כמה נקלטו, soon: לפני הזמן, hid: היד מוסתרת }
export function missText(x = {}, N = (k) => k) {
  const { ks = [], got, hits } = x; if (x.text) return x.text; if (x.soon) return "מוקדם מדי. מחכים ל״צא״"; if (x.hid) return `לא ראיתי את היד: ${N(ks[0])}`; if (x.of) return `קלטתי ${x.n} מתוך ${x.of}`;
  if (got && got !== ks[0]) return `ראיתי ${N(got)}, ולא ${N(ks[0])}`; if (ks.length < 2 || !hits?.length) return ks.length > 1 ? "לא קלטתי את הרצף" : ks.length ? `לא קלטתי: ${N(ks[0])}` : "לא קלטתי";
  const left = hits.map((h) => h.k), miss = ks.filter((k) => { const i = left.indexOf(k); if (i < 0) return true; left.splice(i, 1); return false; }); return miss.length > 2 ? `לא קלטתי ${miss.length} מתוך ${ks.length}` : miss.length ? "לא קלטתי: " + miss.map((k) => N(k)).join(", ") : "הסדר היה אחר";
}
