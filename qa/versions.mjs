// זיכרון גרסאות (עדן 26.12: "שיישאר זיכרון על גרסאות קודמות, שנבין איך קורה שגרסה קודמת טובה יותר, ומה לקחת מכל אחת").
// כל גרסה רצה על אותן מכות מסומנות (qa/truth.json), והתוצאה של כל מכה נשמרת ב-qa/versions.json.
// node qa/versions.mjs <תיקיית נתונים>                     · בדיקה לפני פרסום: מה שבתיקייה מול הגרסה באוויר. יוצא 1 אם יש יותר פספוסים, מיותרות או טעויות סוג
// node qa/versions.mjs <תיקייה> --add 7.3 <commit> "מה השתנה" · אחרי פרסום: לרשום את הגרסה
// node qa/versions.mjs <תיקייה> --rebuild                   · אחרי סימון סטים חדשים: להריץ מחדש את כל הגרסאות
// ⚠ מיותרות נספרות רק בסטים שסומנו במלואם (_combo). בסטים הישנים של מכה אחת (21-22.12) חסרים סימונים: 26.12 נבדקו בפריימים 32 "מיותרות", ורובן מכות או תנועות יד אמיתיות
// node qa/versions.mjs --report                             · הטבלה, ומה גרסאות קודמות תפסו והנוכחית לא
import fs from "fs"; import os from "os"; import path from "path"; import crypto from "crypto"; import { execFileSync, execFile } from "child_process"; import { pathToFileURL, fileURLToPath } from "url";
import { rawFrames } from "../feedback.js"; import { findSet } from "./lib.mjs";
const ME = fileURLToPath(import.meta.url), ROOT = path.resolve(path.dirname(ME), ".."), BOOK = path.join(ROOT, "qa/versions.json"), TRUTH = path.join(ROOT, "qa/truth.json");
const KIND = { jab: "straight", cross: "straight", lhook: "hook", rhook: "hook", lupper: "upper", rupper: "upper" }, LEAD = ["jab", "lhook", "lupper"], HE = { straight: "ישר", hook: "הוק", upper: "אפרקט" };
const git = (...a) => execFileSync("git", ["-C", ROOT, ...a], { maxBuffer: 1e8 }), args = process.argv.slice(2);

// הקוד או הרשת של גרסה מההיסטוריה. "." = מה שבתיקייה עכשיו
function file(ref, name) {
  if (ref === ".") return path.join(ROOT, name);
  const d = path.join(os.tmpdir(), "bag-versions", ref); fs.mkdirSync(d, { recursive: true }); const put = (n, get) => { const to = path.join(d, n); if (!fs.existsSync(to)) { const tmp = `${to}.${process.pid}`; fs.writeFileSync(tmp, get()); try { fs.renameSync(tmp, to); } catch (e) { if (!fs.existsSync(to)) throw e; } } return to; }; // כמה תהליכים במקביל: לא דורסים קובץ שאחר קורא. commit לא משתנה, אז מספיק פעם אחת
  put("package.json", () => '{"type":"module"}'); return put(name, () => git("show", `${ref}:${name}`));
}
const recorded = (set) => { const [, mo, d, h] = set.match(/_(\d+)-(\d+)_(\d+)\.json$/), p = h.length > 4 ? h.padStart(6, "0") : h.padStart(4, "0") + "00"; return Date.parse(`${+mo === 12 ? 2026 : 2027}-${mo.padStart(2, "0")}-${d.padStart(2, "0")}T${p.slice(0, 2)}:${p.slice(2, 4)}:${p.slice(4)}+07:00`); };
// מתי הרשת הזו נכנסה לראשונה: הקלטה מאוחרת יותר לא יכלה להיות באימון שלה
const netBorn = (ref) => { const b = git("rev-parse", `${ref}:tcn_net.js`).toString().trim(), c = git("log", "--reverse", "--format=%H %ct", ref, "--", "tcn_net.js").toString().trim().split("\n").map((l) => l.split(" ")); return +c.find(([h]) => git("rev-parse", `${h}:tcn_net.js`).toString().trim() === b)[1] * 1000; };

// כל המכות המסומנות: [{ id, set, arm, t, kind, scene, south }], וחלונות שלא נספרים
function truth(dir) {
  const T = JSON.parse(fs.readFileSync(TRUTH, "utf8")), out = [];
  const add = (set, arms, hits, ignore, scene, full) => { const m = JSON.parse(fs.readFileSync(findSet(dir, set), "utf8")); out.push({ set, scene, orth: m.settings.stance === "orth", arms, hits, ignore, full, raw: m.raw }); };
  for (const set in T) { const t = T[set]; if (set[0] === "_" || set.includes("check:")) continue; const h = t.hits.map((s) => [s, t.arm, t.kind]); for (const k of ["hook", "upper"]) if (k !== t.kind) for (const s of T[`${k}check:${set}`]?.hits || []) h.push([s, t.arm, k]); add(set, [t.arm], h, t.ignore, "מכה אחת", false); }
  for (const set in T._combo) add(set, ["lead", "rear"], T._combo[set].hits.map(([s, k]) => [s, LEAD.includes(k) ? "lead" : "rear", KIND[k]]), T._combo[set].ignore, /knee|plan1/.test(set) || set.includes("12-26_94919") ? "עם ברכיים" : /free/.test(set) ? "חופשי" : "קומבינציה", true);
  return out;
}
async function one(dir, js, net) {
  const { MotionNet } = await import(pathToFileURL(file(js, "tcn.js"))), { TCN } = await import(pathToFileURL(file(net, "tcn_net.js"))), hits = {}, fp = [];
  for (const S of truth(dir)) { const F = rawFrames(S.raw, "OE"); for (const who of S.arms) {
    const N = new MotionNet(TCN, S.orth === (who === "lead") ? 15 : 16), H = []; for (const x of F) H.push(...N.push(x.w, x.lm, x.t)); const used = new Set();
    // בסטים הישנים הזמן סומן פחות מדויק (עד 0.4 שנ' הצידה), אז הטווח שם רחב יותר. זוגות לפי הקרוב ביותר קודם, כדי שמכה מיותרת לא תיקח את המקום של האמיתית
    const tr = S.hits.filter((h) => h[1] === who), P = tr.flatMap(([s], i) => H.map((h, j) => [Math.abs(h.t - s * 1000), i, j])).filter((p) => p[0] < (S.full ? 350 : 500)).sort((a, b) => a[0] - b[0]), got = {};
    for (const [, i, j] of P) if (!(i in got) && !used.has(j)) { got[i] = j; used.add(j); }
    tr.forEach(([s, , k], i) => { const h = H[got[i]]; hits[`${S.set}|${who}|${s}|${k}`] = !h ? "miss" : h.kind === k ? "ok" : h.kind; });
    H.forEach((h, j) => { if (S.full && !used.has(j) && !S.ignore.some(([a, b]) => h.t > a * 1000 && h.t < b * 1000)) fp.push(`${S.set}|${who}|${(h.t / 1000).toFixed(1)}|${h.kind}`); });
  } }
  return { hits, fp };
}
const run = (dir, js, net) => new Promise((ok, no) => execFile(process.execPath, [ME, dir, "--one", js, net], { maxBuffer: 1e8 }, (e, o, er) => (e ? no(new Error(`${js}/${net}: ${er}`)) : ok(JSON.parse(o)))));
const pool = async (jobs, n = Math.max(1, Math.min(4, os.cpus().length >> 1))) => { const out = []; let i = 0; await Promise.all(Array.from({ length: n }, async () => { while (i < jobs.length) { const k = i++; out[k] = await jobs[k](); } })); return out; };

const sceneOf = (id) => BK.sets[id.split("|")[0]], tally = (r, keep = () => true) => { const v = Object.entries(r.hits).filter(([id]) => keep(id)), f = r.fp.filter(keep); return { n: v.length, miss: v.filter((x) => x[1] === "miss").length, type: v.filter((x) => !["ok", "miss"].includes(x[1])).length, fp: f.length }; };
const good = (s) => (s.n ? `${s.n - s.miss - s.type}/${s.n}` : "-"), nice = (id) => { const [set, who, s, k] = id.split("|"); return `${set.replace("_data", "").replace(".json", "")} שנ' ${s} ${HE[k]} ${who === "lead" ? "קדמית" : "אחורית"}`; };
const unzip = (v) => ({ hits: Object.fromEntries(BK.ids.map((id) => [id, v.bad[id] || "ok"])), fp: v.fp }), zip = (r) => ({ bad: Object.fromEntries(Object.entries(r.hits).filter(([, x]) => x !== "ok")), fp: r.fp });
// סטי המאמן (_coach) משמשים לאימון בלבד ולא נמדדים כאן, אז הוספה שלהם לא דורשת --rebuild
const hash = () => crypto.createHash("sha1").update(fs.readFileSync(TRUTH, "utf8").replace(/\r/g, "").replace(/,\n "_coach": \{[\s\S]*?\n \}(?=\n)/, "")).digest("hex").slice(0, 10);
const BK = fs.existsSync(BOOK) ? JSON.parse(fs.readFileSync(BOOK, "utf8")) : { versions: [] };
const save = () => fs.writeFileSync(BOOK, JSON.stringify(BK, null, 1) + "\n"), live = () => BK.versions.filter((v) => v.line === "v3").at(-1);
// mix = הרשת שלה עם הכללים של הגרסה באוויר: מפריד בין "הרשת הייתה טובה יותר" ל"הכללים היו טובים יותר"
const measure = async (dir, vs) => { const L = live().ref, J = [...new Set(vs.flatMap((v) => [`${v.ref} ${v.ref}`, `${L} ${v.ref}`]))], R = await pool(J.map((j) => async () => { const r = await run(dir, ...j.split(" ")); console.log("✔", j); return r; })), of = (j) => R[J.indexOf(j)]; if (vs.length === BK.versions.length) index(dir, R[0]); for (const v of vs) Object.assign(v, zip(of(`${v.ref} ${v.ref}`)), { mix: zip(of(`${L} ${v.ref}`)), born: netBorn(v.ref) }); };
const index = (dir, r) => { const T = truth(dir); BK.ids = Object.keys(r.hits); BK.sets = Object.fromEntries(T.map((s) => [s.set, { scene: s.scene, stance: s.orth ? "ימנית" : "שמאלית" }])); BK.truth = hash(); };

function report() {
  const L = live(), now = unzip(L); console.log(`${BK.ids.length} מכות מסומנות. נכון = נתפסה ובסוג הנכון · מיותרות = נספרה מכה שלא הייתה · לא ראתה = הקלטות שצולמו אחרי שהרשת אומנה (המבחן ההוגן)\n`);
  for (const v of BK.versions) { const r = unzip(v), s = tally(r), u = tally(r, (id) => recorded(id.split("|")[0]) > v.born), m = tally(unzip(v.mix)); console.log(`${v.v.padEnd(7)} נכון ${good(s)} · פספוס ${s.miss} · סוג ${s.type} · מיותרות ${s.fp} | לא ראתה: ${good(u)}, מיותרות ${u.n ? u.fp : "-"} | הרשת שלה + הכללים של ${L.v}: ${good(m)}, מיותרות ${m.fp} | ${v.note}`); }
  const cut = (t, f, vals) => { console.log(`\n${t}: נכון (מיותרות)`); for (const v of BK.versions) console.log("  " + v.v.padEnd(7) + vals.map((x) => { const s = tally(unzip(v), (id) => f(id) === x); return `${HE[x] || x} ${good(s)} (${s.fp})`; }).join(" · ")); };
  cut("לפי סוג", (id) => id.split("|")[3], ["straight", "hook", "upper"]); cut("לפי תרגיל", (id) => sceneOf(id).scene, ["מכה אחת", "קומבינציה", "חופשי", "עם ברכיים"]); cut("לפי עמידה", (id) => sceneOf(id).stance, ["ימנית", "שמאלית"]);
  console.log(`\nמה ${L.v} מפספסת או טועה בסוג, ומי תפסה:`);
  for (const [id, x] of Object.entries(now.hits)) if (x !== "ok") { const by = BK.versions.filter((v) => v !== L && !v.bad[id]); console.log(`  ${nice(id)} (${x === "miss" ? "פספוס" : "נקראה " + HE[x]}) ← ${by.map((v) => v.v + (v.mix.bad[id] ? " בזכות הכללים שלה" : " בזכות הרשת שלה")).join(", ") || "אף גרסה"}`); }
  for (const f of L.fp) console.log(`  מיותרת: ${nice(f)}`);
}

if (args[1] === "--one") console.log(JSON.stringify(await one(args[0], args[2], args[3])));
else if (args[0] === "--report") report();
else if (args[1] === "--rebuild") { await measure(args[0], BK.versions); save(); report(); }
else if (args[1] === "--add") { const v = { v: args[2], line: "v3", ref: git("rev-parse", "--short", args[3]).toString().trim(), note: args[4] || "" }; if (BK.truth !== hash()) throw new Error("נוספו סימונים: קודם --rebuild"); BK.versions.push(v); await measure(args[0], BK.versions); /* כולן: ה-mix נמדד מול הגרסה החדשה */ save(); report(); }
else {
  if (!args[0]) throw new Error("חסרה תיקיית הנתונים"); if (BK.truth !== hash()) { console.log("❌ נוספו סימונים מאז המדידה האחרונה: קודם --rebuild, אחרת משווים על מכות שונות"); process.exit(1); }
  const L = live(), r = await run(args[0], ".", "."), a = tally(unzip(L)), b = tally(r), worse = [["פספוסים", "miss"], ["טעויות סוג", "type"], ["מיותרות", "fp"]].filter(([, k]) => b[k] > a[k]);
  for (const [n, k] of [["פספוסים", "miss"], ["טעויות סוג", "type"], ["מיותרות", "fp"]]) console.log(`${b[k] > a[k] ? "❌" : "✅"} ${n}: ${b[k]} (ב-${L.v}: ${a[k]})`);
  for (const [id, x] of Object.entries(r.hits)) { const was = L.bad[id] || "ok"; if (was === "ok" && x !== "ok") console.log("  התקלקל:", nice(id), x === "miss" ? "פספוס" : "נקראה " + HE[x]); else if (was !== "ok" && x === "ok") console.log("  תוקן:", nice(id)); }
  const key = (f) => f.split("|"), same = (f, g) => { const [a, b, c] = key(f), [d, e, h] = key(g); return a === d && b === e && Math.abs(c - h) < 0.35; }; for (const f of r.fp) if (!L.fp.some((g) => same(f, g))) console.log("  מיותרת חדשה:", nice(f));
  console.log(worse.length ? `❌ גרועה מ-${L.v} ב${worse.map((w) => w[0]).join(", ")}: לא מפרסמים בלי החלטה של עדן` : `✅ לא גרועה מ-${L.v}`); process.exit(worse.length ? 1 : 0);
}
