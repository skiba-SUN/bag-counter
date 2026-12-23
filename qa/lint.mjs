// בודק טעות שקרתה פעמיים (23.12): הערה // באמצע שורה, ואחריה עוד קוד באותה שורה שנבלע בתוך ההערה.
// מחפש שורות שבהן אחרי // יש שוב קוד מובהק (סוגריים מסולסלים, נקודה-פסיק ואז מילה, השמה למאפיין).
import fs from "fs";
let bad = 0;
for (const f of ["index.html", "counters.js"]) {
  fs.readFileSync(new URL("../" + f, import.meta.url), "utf8").split("\n").forEach((l, i) => {
    const j = l.indexOf("// "); if (j < 0 || /https?:\/\//.test(l.slice(Math.max(0, j - 6), j + 3))) return;
    const c = l.slice(j + 3);
    if (/\b[a-zA-Z_]\w*\s*:\s*[^,:\u0590-\u05FF]{1,25},\s*[a-zA-Z_]\w*\s*:|[a-zA-Z_]\w*\.[a-zA-Z_]\w*\([^)]*\)+;|\b(const|let|return)\s+[a-zA-Z_]|\b(for|if) \(/.test(c)) { bad++; console.log(`${f}:${i + 1}: ${c.slice(0, 120)}`); }
  });
}
console.log(bad ? `⛔ ${bad} שורות שבהן ייתכן שקוד נבלע בהערה` : "✅ אין קוד בתוך הערות");
process.exit(bad ? 1 : 0);
