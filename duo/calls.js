// הקבועים של זוגות, בלי תלות במנוע, כדי שגם duo/build.mjs יקרא אותם
// הפרש קטן מזה = תיקו. זמני: נמדד על סרטון מורכב משני סטים של אדם אחד (27.12). מכוונים מחדש אחרי הקלטה של שני אנשים אמיתיים
export const TIE = 100;
export const CALLS = {
  jab: { name: "ג'ב", clip: "call_jab", kind: "straight", arm: (st) => (st === "orth" ? 15 : 16) },
  cross: { name: "קרוס", clip: "call_cross", kind: "straight", arm: (st) => (st === "orth" ? 16 : 15) },
  hookL: { name: "הוק שמאל", clip: "call_hook_left", kind: "hook", arm: () => 15 },
  hookR: { name: "הוק ימין", clip: "call_hook_right", kind: "hook", arm: () => 16 },
};
export const CLIPS = ["start", "done", ...Object.values(CALLS).map((c) => c.clip)];
// מי זה מי, במקום אחד. half: איזה חצי של התמונה הגולמית (0 שמאל, 1 ימין). הכחול עומד משמאל כשמסתכלים אל הטלפון, ולכן הוא בחצי הימני של התמונה
export const PLAYERS = [{ name: "כחול", col: "#4AAAE1", cls: "b", half: 1 }, { name: "אדום", col: "#E0342B", cls: "r", half: 0 }];
