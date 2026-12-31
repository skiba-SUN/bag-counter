// מעתיק קובצי נתונים מהדרייב לתיקיית הבדיקות, ופותח את הדחוסים (מ-7.9: ‎.gz.json). כל שאר הכלים קוראים json רגיל.
// node qa/pull.mjs <תיקיית הדרייב> <תיקיית נתונים> [ביטוי לסינון שמות]
import fs from "fs"; import path from "path"; import zlib from "zlib";
let bad = 0; const [from, to, re = "."] = process.argv.slice(2);
for (const f of fs.readdirSync(from).filter((f) => /_data_.*\.json$/.test(f) && new RegExp(re).test(f))) {
  const dir = /^duo_/.test(f) ? path.join(to, "duo") : to; /* שני אנשים בקובץ: מבנה אחר, לא לערבב עם הסטים */ fs.mkdirSync(dir, { recursive: true }); const out = path.join(dir, f.replace(/\.gz\.json$/, ".json")); if (fs.existsSync(out)) continue;
  try { const b = fs.readFileSync(path.join(from, f)), s = b[0] === 0x1f && b[1] === 0x8b ? zlib.gunzipSync(b) : b;
  JSON.parse(s); fs.writeFileSync(out, s); console.log("✅", path.basename(out), `${(b.length / 1e6).toFixed(1)}MB`); } catch (e) { bad++; console.log("❌", f, e.message); }
}
process.exit(bad ? 1 : 0);
