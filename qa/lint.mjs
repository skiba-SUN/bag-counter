// בודק טעות שקרתה פעמיים (23.12): הערה // באמצע שורה, ואחריה עוד קוד באותה שורה שנבלע בתוך ההערה.
// מחפש שורות שבהן אחרי // יש שוב קוד מובהק (סוגריים מסולסלים, נקודה-פסיק ואז מילה, השמה למאפיין).
import fs from "fs";
let bad = 0;
for (const f of ["index.html", "counters.js", "hud.js", "plan.js", "music.js", "extra.js", "snap.js", "card.js", "join.js", "fx.js", "floor.js", "sky.js", "body.js", "space.js", "act.js", "strikefx.js", "records.js", "knee.js", "free.js", "guide.js", "coach.js"]) {
  fs.readFileSync(new URL("../" + f, import.meta.url), "utf8").split("\n").forEach((l, i) => {
    const j = l.indexOf("// "); if (j < 0 || !l.slice(0, j).trim() || /https?:\/\//.test(l.slice(Math.max(0, j - 6), j + 3))) return;
    const c = l.slice(j + 3);
    if (/\b[a-zA-Z_]\w*\s*:\s*[^,:\u0590-\u05FF]{1,25},\s*[a-zA-Z_]\w*\s*:|[a-zA-Z_]\w*\.[a-zA-Z_]\w*\([^)]*\)+;|\b(const|let|return)\s+[a-zA-Z_]|\b(for|if) \(/.test(c)) { bad++; console.log(`${f}:${i + 1}: ${c.slice(0, 120)}`); }
  });
}
{ const ids = [...fs.readFileSync(new URL("../index.html", import.meta.url), "utf8").split("<script type=\"module\">")[0].matchAll(/ id="([^"]+)"/g)].map((m) => m[1]), dup = ids.filter((x, i) => ids.indexOf(x) !== i); if (dup.length) { bad++; console.log("⛔ מזהה שמופיע פעמיים בדף: " + dup.join(", ")); } } // 26.12: מיזוג השאיר שני כפתורי התחלה
console.log(bad ? `⛔ ${bad} שורות שבהן ייתכן שקוד נבלע בהערה` : "✅ אין קוד בתוך הערות");
if (bad) process.exitCode = 1; // לא process.exit: הוא עצר את הבדיקות שמתחת

// 24.12: הבדיקה למעלה מחמיצה שורות כמו "x = 1; }" שנבלעו. לכן גם בודקים שהקוד בכלל נטען
import { execFileSync } from "node:child_process"; import os from "node:os"; import path from "node:path"; import fsx from "node:fs"; import { fileURLToPath } from "node:url";
const root = path.join(path.dirname(fileURLToPath(import.meta.url)), ".."), tmp = path.join(os.tmpdir(), "bag_lint_index.mjs");
fsx.writeFileSync(tmp, /<script type="module">([\s\S]*?)<\/script>/.exec(fsx.readFileSync(path.join(root, "index.html"), "utf8"))[1]);
for (const f of [tmp, ...["counters.js", "coach.js", "outbox.js", "feedback.js", "chin.js", "tcn.js", "tcn_net.js", "knee.js", "leg_net.js", "low_net.js", "free.js", "guide.js", "strike.js", "strike_net.js"].map((x) => path.join(root, x))]) try { execFileSync(process.execPath, ["--check", "--input-type=module"], { input: fsx.readFileSync(f), stdio: ["pipe", "pipe", "pipe"] }); } catch (e) { console.log("❌ לא נטען:", path.basename(f), String(e.stderr).split("\n").slice(0, 5).join(" ")); process.exitCode = 1; }
if (!process.exitCode) console.log("✅ כל הקבצים נטענים");
// כל קובץ שנטען חייב להיות ברשימה של "לרענן" (28.12: coach.js חסר בה, ואז אחרי רענון אפשר לקבל אפליקציה חדשה עם קובץ ישן)
{ const root = path.dirname(path.dirname(fsx.realpathSync(process.argv[1]))), h = fsx.readFileSync(path.join(root, "index.html"), "utf8"), L = /files = \["index\.html"[^\]]*\]/.exec(h)?.[0] || "", seen = new Set(), walk = (f) => { for (const [, x] of fsx.readFileSync(path.join(root, f), "utf8").matchAll(/from "\.\/([\w]+\.js)"/g)) if (!seen.has(x)) { seen.add(x); walk(x); } }; walk("index.html"); const no = [...seen].filter((x) => !L.includes(`"${x}"`)); if (no.length || seen.size < 20) { console.log("❌ חסר ברשימת הרענון:", no.join(", ") || "הרשימה לא נקראה"); process.exitCode = 1; } else console.log(`✅ כל ${seen.size} הקבצים ברשימת הרענון`); }
