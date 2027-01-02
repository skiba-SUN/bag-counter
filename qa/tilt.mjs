// אזהרת נטייה לפני סט (P480). node qa/tilt.mjs · בלי דפדפן: הכלל עצמו, והקטע מתוך index.html שמפעיל אותו
import fs from "fs"; import assert from "assert";
globalThis.localStorage ??= { getItem: () => null, setItem() {}, removeItem() {} }; globalThis.location ??= { pathname: "/v4/", hostname: "x", search: "" };
const { tiltHint } = await import("../extra.js"); let n = 0; const ok = (t, a, b) => { assert.deepEqual(a, b, t); n++; console.log("✅ " + t); }, key = (...a) => tiltHint(...a)?.[0] ?? null;
ok("כל הנטיות שהוקלטו בפועל (88 עד 102) בלי אזהרה", [88, 89, 98, 99, 101, 102].map((b) => key([b, 2], "user", true)), Array(6).fill(null));
ok("הגבולות עצמם בפנים", [85, 107].map((b) => key([b, 0], "user", true)), [null, null]);
ok("קדמית: נשען לאחור = למטה, נוטה קדימה = למעלה", [key([75, 0], "user", true), key([112, 0], "user", true)], ["tilt_down", "tilt_up"]);
ok("אחורית: הפוך", [key([105, 0], "environment", true), key([68, 0], "environment", true), key([80, 0], "environment", true)], ["tilt_down", "tilt_up", null]);
ok("לרוחב, בלי חיישן, או בלי ערך: שקט", [key([3, 88], "user", false), key(null, "user", true), key([null, null], "user", true)], [null, null, null]);
// הקטע החי: מריצים אותו פריים אחרי פריים עם שעון
const src = fs.readFileSync(new URL("../index.html", import.meta.url), "utf8"), a = src.indexOf("      if (!R.okSince) R.okSince = now;\n      if (!R.tiltWarn"), z = src.indexOf("      if (now - R.okSince > 1200) {", a); assert(a > 0 && z > a, "הקטע לא נמצא");
const run = (tilt, cam = "user") => { const R = { okSince: 0 }, said = [], stat = []; let start = null; const f = new Function("R", "now", "b", "tilt", "S", "innerHeight", "innerWidth", "speak", "setStatus", "tiltHint", src.slice(a, z));
  for (let now = 1000; now < 9000 && start == null; now += 33) { f(R, now, { ok: true }, tilt, { cam }, 844, 390, (k) => said.push(k), (t) => stat.at(-1) !== t && stat.push(t), tiltHint); if (now - R.okSince > 1200) start = now - 1000; } return { said, stat, start }; };
const good = run([95, 0]), bad = run([70, 0]);
ok("ישר: אין דיבור, ומתחילים אחרי 1.2 שניות כמו קודם", [good.said, good.start < 1300], [[], true]);
ok("נטוי: נאמר פעם אחת, מוצג על המסך, וממשיכים לבד", [bad.said, bad.stat.length, bad.start > 3500 && bad.start < 5000], [["tilt_down"], 3, true]);
console.log(n + " בדיקות עברו");
