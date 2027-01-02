// איפה מתאמנים (עדן 31.12.2026: "חלק של שדובוקס וחלק של שק, כי זה לא נראה אותו דבר", וגם זוגות ופדים). רק במאסטר.
// לכל מקום זיכרון משלו להגדרות. זוגות = אפליקציה נפרדת (duo/), ולכן הוא קישור ולא מצב
export const PLACES = [["air", "צללים", "באוויר"], ["bag", "שק", "מכות על השק", 'מצלמה בצד השק, ב-45 מעלות, וכל הגוף בפריים. "רק שמאל" הוא על האגרופים, והרגליים משני הצדדים.'], ["pads", "פדים", "מישהו מחזיק לי", "עוד אין לי הקלטות של פדים, אז כאן אני כנראה פחות מדויק. מי שמחזיק עומד בצד, ולא בינך לבין הטלפון."], ["pair", "זוגות", "שניים מול טלפון אחד"]];
export const placeName = (p) => PLACES.find(([id]) => id === p)?.[1] || "";
export const solid = (p) => p === "bag" || p === "pads"; // היד נעצרת במטרה: הזרוע נראית כפופה וקצרה, והרשת (שאומנה באוויר) בטוחה פחות
export const KEEP = ["mode", "strike", "target", "pace", "coachHand", "guideHand", "guideTest", "maxCombo", "knees", "teeps", "low", "plan"], FIRST = { mode: "coach", coachHand: "שמאל", guideHand: "שמאל", guideTest: "combo" }; // על מטרה קשה מתחילים מיד אחת. משנים בלחיצה, והבחירה נשמרת
export function toPlace(S, to) { // שומר את ההגדרות של המקום שיוצאים ממנו, ומחזיר את אלה של המקום החדש
  if (S.place === to) return; const at = (S.places ||= {}); at[S.place] = Object.fromEntries(KEEP.map((k) => [k, S[k]]));
  Object.assign(S, at[to] || (S.who === "guest" ? BOTH : solid(to) ? FIRST : {})); S.place = to;
}
// מי מתאמן (עדן 31.12.2026: "אני נותן למישהו אחר לעשות את המשחק"). הזיהוי זהה לכולם. לאורח עמידה והגדרות משלו, ושום דבר לא נכנס לנתונים של עדן
const BOTH = { coachHand: "both", guideHand: "both", mode: "guide", guideTest: "guest" } /* מתחילים במסלול האורח */, STAY = 3 * 3600e3; // אורח נשאר עד 3 שעות: אם שכחו להחזיר, האימון הבא של עדן כן נשמר
export const guest = (S) => S.who === "guest";
export function toWho(S, who, now = Date.now()) {
  if ((S.who || "me") === who) return;
  if (who === "guest") { const { mine, ...all } = S; S.mine = structuredClone(all); Object.assign(S, BOTH, { stance: "orth", places: {}, focus: [], pace: "easy", who, whoAt: now }); return; }
  const m = S.mine || {}, place = S.place; for (const k of Object.keys(S)) delete S[k]; Object.assign(S, m, { who: "me" }); toPlace(S, place); // חוזרים להגדרות של עדן, באותו מקום
}
export const backToMe = (S, now = Date.now()) => guest(S) && !(now - S.whoAt < STAY) && (toWho(S, "me"), true);
