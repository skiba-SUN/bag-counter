// איפה מתאמנים (עדן 31.12.2026: "חלק של שדובוקס וחלק של שק, כי זה לא נראה אותו דבר", וגם זוגות ופדים). רק במאסטר.
// לכל מקום זיכרון משלו להגדרות. זוגות = אפליקציה נפרדת (duo/), ולכן הוא קישור ולא מצב
export const PLACES = [["air", "צללים", "באוויר"], ["bag", "שק", "מכות על השק"], ["pads", "פדים", "מישהו מחזיק לי"], ["pair", "זוגות", "שניים מול טלפון אחד"]];
export const placeName = (p) => PLACES.find(([id]) => id === p)?.[1] || "";
export const solid = (p) => p === "bag" || p === "pads"; // היד נעצרת במטרה: הזרוע נראית כפופה וקצרה, והרשת (שאומנה באוויר) בטוחה פחות
const KEEP = ["mode", "strike", "target", "pace", "coachHand", "guideHand", "guideTest", "maxCombo", "knees", "teeps", "low", "plan"], FIRST = { mode: "coach", coachHand: "שמאל", guideHand: "שמאל", guideTest: "combo" }; // על מטרה קשה מתחילים מיד אחת. משנים בלחיצה, והבחירה נשמרת
export const AIR_ONLY = ["free", "elbow", "down", "flow", "low", "legs", "teep", "jteep", "kneemix", "knee", "none", "chin"]; // תחנות שמלמדות את הזיהוי מתנועה באוויר
export function toPlace(S, to) { // שומר את ההגדרות של המקום שיוצאים ממנו, ומחזיר את אלה של המקום החדש
  if (S.place === to) return; const at = (S.places ||= {}); at[S.place] = Object.fromEntries(KEEP.map((k) => [k, S[k]]));
  Object.assign(S, at[to] || (solid(to) ? FIRST : {})); S.place = to;
}
