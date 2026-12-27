// מרכיב את התיקייה שמתפרסמת ב-/duo/: הדף, קובצי המנוע כמו שהם, והקולות שבשימוש. node duo/build.mjs <תיקיית יעד>
import fs from "fs"; import path from "path"; import { fileURLToPath } from "url"; import { CLIPS } from "./calls.js";
const HERE = path.dirname(fileURLToPath(import.meta.url)), ROOT = path.join(HERE, ".."), out = process.argv[2]; if (!out || path.basename(path.resolve(out)) !== "duo") { console.error("היעד חייב להיות תיקייה בשם duo"); process.exit(1); }
const cp = (from, to) => { fs.mkdirSync(path.dirname(path.join(out, to)), { recursive: true }); fs.copyFileSync(from, path.join(out, to)); };
const done = new Set(), take = (f) => { // הדף וכל קובץ שהוא מייבא, גם אם המנוע יוסיף קובץ חדש
  if (done.has(f)) return; done.add(f); const from = [HERE, ROOT].map((d) => path.join(d, f)).find((x) => fs.existsSync(x)); if (!from) throw new Error("חסר קובץ: " + f); cp(from, f);
  for (const m of fs.readFileSync(from, "utf8").matchAll(/from "\.\/([\w.]+)"/g)) take(m[1]);
};
take("index.html"); for (const f of ["img/assistant.woff", "img/icon.png", ...CLIPS.map((k) => `audio/${k}.mp3`)]) cp(path.join(ROOT, f), f);
console.log("✅ נבנה:", out, "·", fs.readdirSync(out, { recursive: true }).length, "קבצים");
