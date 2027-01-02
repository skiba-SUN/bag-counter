// המשימה שלך (עדן 2.1.2027: "שכשאתה עושה עדכון ויש דברים שאני צריך להשלים, שהם יקפצו לי... ובלחיצת כפתור במסך הבית אני עושה אותם"). רק במאסטר, ולא לאורח.
// לפני כל פרסום עוברים על הרשימה: מה עוד צריך הקלטה נכנס, מה שכבר הוקלט יוצא. הסדר כאן = הסדר על המסך. id לא משתנה, כי לפיו הטלפון זוכר מה נגמר.
// set = ההגדרות של הסט, רק בזמן שהוא רץ. tip = תנאי שחייבים לקרוא לפני: סט רגיל של אותה תחנה לא סוגר משימה כזו, רק סט שהתחיל מכאן
export const TODO = [
  { id: "body-9.7", test: "body", place: "air", name: "ראש או בטן", why: "ללמד אותי להבדיל בין הגבהים", min: 3 },
  { id: "lean-9.7", test: "combo", place: "air", name: "קומבינציות, טלפון נשען", tip: "להשעין את הטלפון קצת אחורה", min: 5 },
  { id: "uppers-9.7", test: "uppers", place: "air", name: "אפרקטים מהצד", why: "מהצד אני עוד מפספס אותם", min: 3 },
  { id: "elbow-9.1", test: "elbow", place: "air", name: "מרפקים", why: "באוויר ובעדינות. עוד לא ראיתי מרפק", min: 10 },
  { id: "bag-left-9.7", test: "punches", place: "bag", set: { guideHand: "שמאל" }, name: "שק, רק יד שמאל", tip: "המצלמה בצד השק, ב-45 מעלות", min: 4 },
];
const DONE = "bagtodo", read = () => { try { return JSON.parse(localStorage.getItem(DONE)) || {}; } catch { return {}; } };
export const open = (list = TODO, done = read()) => list.filter((t) => !done[t.id]);
export const pickTask = (at, L = open()) => L.find((t) => t.id === at) || L[0] || null;
export const nextTask = (at, L = open()) => L[(L.findIndex((t) => t.id === at) + 1) % L.length] || null;
// הסט נגמר עד הסוף. cur = המשימה שממנה התחיל (או כלום). מחזיר את מה שנסגר
export function finish(S, cur, now = Date.now()) {
  const t = cur || open().find((t) => !t.tip && t.test === S.guideTest && t.place === S.place && Object.entries(t.set || {}).every(([k, v]) => S[k] === v)); if (!t) return null;
  localStorage.setItem(DONE, JSON.stringify({ ...read(), [t.id]: now })); return t;
}
// ההגדרות של עדן נשמרות בצד וחוזרות אחרי הסט, גם אם הדף נסגר באמצע
export function enter(S, t, toPlace) { leave(S); const { before, mine, ...all } = S; S.before = structuredClone(all); toPlace(S, t.place); Object.assign(S, t.set, { mode: "guide", guideTest: t.test }); }
const BACK = ["mode", "guideTest", "guideHand", "place", "places", "strike"];
export function leave(S) { if (!S.before) return false; for (const k of BACK) if (k in S.before) S[k] = S.before[k]; else delete S[k]; delete S.before; return true; }
