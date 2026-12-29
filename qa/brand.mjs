// צבעי המותג בלבד (עדן 25.12.2026: "מאיפה נכנס פתאום ירוק וצהוב"). node qa/brand.mjs, חובה לפני כל פרסום של v4
// מותר: תכלת #4AAAE1, אדום #E0342B, לבן-שבור #ECE8E0, ואפורים. כל צבע רווי אחר נכשל
import fs from "node:fs";
const OK = ["4aaae1", "e0342b", "ece8e0", "04121c", "8d1d17", "17496a", "0b1c28"], bad = [];
const sat = (h) => { const [r, g, b] = [0, 2, 4].map((i) => parseInt(h.slice(i, i + 2), 16)); return Math.max(r, g, b) - Math.min(r, g, b); };
for (const f of process.argv.length > 2 ? process.argv.slice(2) : ["index.html", "join.js", "hud.js", "card.js", "plan.js", "music.js", "extra.js", "snap.js", "fx.js", "sky.js", "floor.js", "act.js", "strikefx.js", "records.js", "body.js", "music/index.html", "music/find.html"]) fs.readFileSync(new URL("../" + f, import.meta.url), "utf8").split("\n").forEach((l, i) => {
  for (const m of l.matchAll(/#([0-9a-fA-F]{3,8})\b/g)) { let h = m[1].toLowerCase(); if (![3, 4, 6, 8].includes(h.length) || /&$/.test(l.slice(0, m.index))) continue; if (h.length < 6) h = [...h].map((c) => c + c).join(""); h = h.slice(0, 6); if (!OK.includes(h) && sat(h) > 24) bad.push(`${f}:${i + 1} #${m[1]}`); }
  for (const m of l.matchAll(/rgba?\((\d+),\s*(\d+),\s*(\d+)/g)) { const h = [1, 2, 3].map((k) => (+m[k]).toString(16).padStart(2, "0")).join(""); if (!OK.includes(h) && sat(h) > 24) bad.push(`${f}:${i + 1} ${m[0]}`); }
});
console.log(bad.length ? "❌ צבעים שלא מהפלטה:\n" + bad.join("\n") : "✅ רק צבעי המותג"); process.exit(bad.length ? 1 : 0);
