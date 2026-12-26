// מנוע אחד לשתי האפליקציות (עדן 26.12: "אם שיפרנו מנוע בדיקה... שהוא משתנה גם באפליקציה שאנחנו שולחים לבדיקה").
// הבנייה = ענף knn (/v3/), הבודקים = ענף ui (/v4/). שיפור במנוע נעשה ב-knn, ומגיע ל-ui במיזוג. שיפור שנעשה ב-ui חוזר ל-knn.
// node qa/engine.mjs    · חובה לפני כל פרסום של אחת מהן. יוצא 1 אם יש שיפור במנוע שהשנייה עוד לא קיבלה
import { execFileSync } from "child_process"; import path from "path"; import { fileURLToPath } from "url";
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), ".."), git = (...a) => execFileSync("git", ["-C", ROOT, ...a]).toString().trim();
const ENGINE = ["tcn.js", "tcn_net.js", "knee.js", "leg_net.js", "counters.js", "strike.js", "strike_net.js", "feedback.js", "chin.js", "guide.js", "free.js"], NAME = { knn: "הבנייה", ui: "הבודקים" };
const blob = (b, f) => git("ls-tree", b, "--", f); // קובץ שקיים רק באחת: ריק
let bad = 0;
for (const [from, to] of [["knn", "ui"], ["ui", "knn"]]) {
  const c = git("log", "--no-merges", "--format=%h %s", `${to}..${from}`, "--", ...ENGINE); // מיזוג סוגר את הפער גם אם בכוונה נשארה רשת אחרת
  if (c) { bad++; console.log(`❌ אפליקציית ${NAME[to]} עוד לא קיבלה מ${NAME[from]}:\n  ${c.split("\n").join("\n  ")}`); }
}
const diff = ENGINE.filter((f) => blob("knn", f) !== blob("ui", f));
console.log(diff.length ? `קבצים שונים כרגע: ${diff.join(", ")}` : "כל קובצי המנוע זהים"); if (!bad) console.log("✅ אין שיפור שמחכה למיזוג"); process.exit(bad ? 1 : 0);
