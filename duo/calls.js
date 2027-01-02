// הקבועים של זוגות, בלי תלות במנוע, כדי שגם duo/build.mjs יקרא אותם
// לפי מה מנצחים. תמיד הזמן הקצר מנצח. parts: משווים כל אחד מהם לחוד, ומי שלקח יותר מנצח. tie: הפרש קטן ממנו (אלפיות) = תיקו. זמני: נמדד על הקלטות של אדם אחד (27.12, ב-README). needs: השדה במכה שמחכים לו, wait: כמה מחכים אחרי הקריאה, lag: נמדד מהקריאה וכולל את עיכוב הרמקול. מכוונים מחדש אחרי שני אנשים אמיתיים
export const CRIT = {
  react: { name: "תגובה", tie: 100, needs: "out", wait: 3000, miss: "הזמן לא נמדד", lag: true, how: "מי שהיד שלו יצאה ראשונה אחרי הקריאה", from: "מסוף הקריאה עד שהיד באמצע הדרך. מינוס: היד יצאה לפני שהקריאה נגמרה" },
  out: { name: "יציאה", tie: 80, needs: "back", wait: 3600, miss: "הזמן לא נמדד", how: "מי שהיד שלו הגיעה הכי מהר מהגארד למטרה, גם אם התחיל אחרון", from: "מהרגע שהיד עזבה את הגארד עד שהגיעה למטרה" },
  ret: { name: "חזרה", tie: 80, needs: "back", wait: 3600, miss: "לא נקלטה חזרה לגארד", how: "מי שהחזיר את היד הכי מהר מהמטרה לגארד", from: "מהרגע שהיד עזבה את המטרה עד שחזרה לגארד" },
  best: { name: "הטוב מ-3", parts: ["react", "out", "ret"], needs: "back", wait: 3600, miss: "לא נמדד מספיק", lag: true, how: "מי שניצח ביותר מבין השלושה: תגובה, יציאה וחזרה", from: "בכל מכה: במה כל אחד ניצח, והתוצאה ביניכם" },
};
export const CALLS = {
  jab: { name: "ג'ב", clip: "call_jab", kind: "straight", arm: (st) => (st === "orth" ? 15 : 16), fig: () => "jab" },
  cross: { name: "קרוס", clip: "call_cross", kind: "straight", arm: (st) => (st === "orth" ? 16 : 15), fig: () => "cross" },
  hookL: { name: "הוק שמאל", clip: "call_hook_left", kind: "hook", arm: () => 15, fig: (st) => (st === "orth" ? "lhook" : "rhook") },
  hookR: { name: "הוק ימין", clip: "call_hook_right", kind: "hook", arm: () => 16, fig: (st) => (st === "orth" ? "rhook" : "lhook") },
};
export const CLIPS = ["start", "done", "m_more", ...Object.values(CALLS).map((c) => c.clip)];
// מי זה מי, במקום אחד. half: איזה חצי של התמונה הגולמית (0 שמאל, 1 ימין). הכחול עומד משמאל כשמסתכלים אל הטלפון, ולכן הוא בחצי הימני של התמונה
export const PLAYERS = [{ name: "כחול", col: "#4AAAE1", cls: "b", half: 1 }, { name: "אדום", col: "#E0342B", cls: "r", half: 0 }];
