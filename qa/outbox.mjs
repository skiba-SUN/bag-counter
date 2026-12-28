// ההעלאה (7.9): נשמר בטלפון, אפשר לסגור באמצע, ממשיך מאותו מקום, בלי כפולים, והקובץ זהה.
// PW=<תיקיית playwright-core> node qa/outbox.mjs   · שרת מדומה שמתנהג כמו ההעלאה של הדרייב. WebKit = המנוע של ספארי באייפון
import http from "http"; import fs from "fs"; import os from "os"; import path from "path"; import zlib from "zlib"; import crypto from "crypto"; import { createRequire } from "module"; import { fileURLToPath } from "url";
const { webkit, chromium } = createRequire(import.meta.url)(process.env.PW || "playwright-core"), ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), "..");
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
let S; const reset = () => { S = { sess: {}, n: 0, delay: 0, down: false, puts: [] }; }; reset();
const TYPE = { ".js": "text/javascript", ".json": "application/json", ".html": "text/html; charset=utf-8" };
const body = (q) => new Promise((ok) => { const a = []; q.on("data", (c) => a.push(c)); q.on("end", () => ok(Buffer.concat(a))); q.on("close", () => ok(null)); });
const srv = http.createServer(async (q, r) => {
  const u = new URL(q.url, "http://x").pathname, out = (c, o, h = {}) => { r.writeHead(c, h); r.end(o ? JSON.stringify(o) : ""); };
  if (q.method === "GET") {
    const f = path.join(ROOT, u); if (!fs.existsSync(f) || fs.statSync(f).isDirectory()) return out(404);
    let b = fs.readFileSync(f); if (u === "/index.html") b = String(b).replace(/const UP_URL = "[^"]+"/, 'const UP_URL = "/api"');
    r.writeHead(200, { "Content-Type": TYPE[path.extname(f)] || "application/octet-stream" }); return r.end(b);
  }
  const b = await body(q); if (!b) return; if (S.down) return r.destroy();
  if (q.method === "POST") {
    const m = JSON.parse(b); if (S.full) return out(200, { error: "הגענו למגבלה היומית" });
    if (m.action === "start") { const k = `/put/${++S.n}`; S.sess[k] = { name: m.name, size: m.size, data: Buffer.alloc(0) }; return out(200, { uri: k }); }
    const x = S.sess[m.uri]; if (x.gone) return out(200, { error: "ההעלאה פגה (404)" });
    if (m.action === "chunk") { x.data = Buffer.concat([x.data, Buffer.from(m.b64, "base64")]); return out(200, x.data.length === x.size ? { more: false, id: "x" } : { more: true, next: x.data.length }); }
    return out(200, x.data.length === x.size ? { done: true, id: "x" } : { done: false, next: x.data.length });
  }
  await sleep(S.delay); const x = S.sess[u]; if (!x) return out(503);
  const a = +/bytes (\d+)-/.exec(q.headers["content-range"])[1]; S.puts.push([u, a]); if (a === x.data.length) x.data = Buffer.concat([x.data, b]);
  x.data.length === x.size ? out(200, { id: "x" }) : out(308, null, { Range: `bytes=0-${x.data.length - 1}` });
});
await new Promise((ok) => srv.listen(0, "127.0.0.1", ok)); const URL_ = `http://127.0.0.1:${srv.address().port}/index.html?master=1`; /* מאסטר: בלי מסך ההרשמה, שמכסה את הבית ואת הכפתור */
let bad = 0; const ok = (c, t) => { if (!c) bad++; console.log(c ? "✅" : "❌", t); };
const make = async ([mb, seed]) => { const u = new Uint32Array(mb * 262144); for (let i = 0, v = seed; i < u.length; i++) { v = (Math.imul(v, 1664525) + 1013904223) >>> 0; u[i] = v; }
  const v = new File([u], `t${seed}.mp4`, { type: "video/mp4" }), j = await (await import("./outbox.js")).dataFile(`t${seed}_data`, { raw: Array.from({ length: 20000 }, (_, i) => [i, "G", 0.123]) });
  window.__left = null; window.__bag.upload([j, v], true).then((x) => { window.__left = x.length; });
  let h = 0; for (let i = 0; i < u.length; i++) h = (Math.imul(h, 31) + u[i]) | 0; return h; };
const hash = (d) => { const u = new Uint32Array(new Uint8Array(d).buffer); let h = 0; for (let i = 0; i < u.length; i++) h = (Math.imul(h, 31) + u[i]) | 0; return h; };
const until = async (f, sec = 40) => { for (const t = Date.now(); Date.now() - t < sec * 1000; await sleep(200)) if (await f()) return true; return false; };
const all = () => Object.values(S.sess), full = (x) => x.data.length === x.size, done = () => all().length === 2 && all().every(full), mp4 = (x) => /mp4$/.test(x.name), mid = () => S.puts.filter(([, a]) => a).length;
for (const [name, B, kw] of [["WebKit", webkit, {}], ["Chrome", chromium, { channel: "chrome" }]]) {
  console.log("— " + name); reset(); const dir = fs.mkdtempSync(path.join(os.tmpdir(), "outbox_")), errs = [], opt = { viewport: { width: 390, height: 844 }, ...kw };
  let ctx = await B.launchPersistentContext(dir, opt), g;
  const page = async () => { const p = await ctx.newPage(); p.on("pageerror", (e) => errs.push(String(e))); await p.goto(URL_); await p.waitForFunction(() => window.__bag); return p; };
  const say = () => g.innerText("#homeUp"), left = () => g.evaluate(async () => (await (await import("./outbox.js")).waiting()).length);
  S.delay = 500; g = await page(); let h = await g.evaluate(make, [12, 7]); // 1. סוגרים את כל הדפדפן באמצע סרטון
  ok(await until(() => mid() >= 2), "ההעלאה התחילה"); ok(/אפשר לסגור/.test(await say()), "כתוב שאפשר לסגור: " + (await say()).replace("\n", " | "));
  await g.screenshot({ path: path.join(os.tmpdir(), `outbox_${name}.png`) });
  await ctx.close(); await sleep(1200); const at = Math.max(...all().map((x) => x.data.length)), cut = S.puts.length; ok(!done(), `נסגר אחרי ${(at / 1e6).toFixed(0)}MB מ-12`);
  S.delay = 0; ctx = await B.launchPersistentContext(dir, opt); g = await page();
  ok(await until(done), "אחרי פתיחה מחדש הכל עלה לבד"); ok(Math.min(...S.puts.slice(cut).filter(([u]) => mp4(S.sess[u])).map(([, a]) => a)) >= at, "המשיך מאותו מקום"); ok(all().length === 2, "בלי כפולים");
  const v = all().find(mp4), j = all().find((x) => !mp4(x)); ok(hash(v.data) === h, "הסרטון זהה"); ok(/\.gz\.json$/.test(j.name) && JSON.parse(zlib.gunzipSync(j.data)).raw.length === 20000, "קובץ הנתונים דחוס ונפתח");
  ok(await until(async () => !(await left()), 5), "הטלפון התפנה אחרי שעלה");
  reset(); S.down = true; await g.evaluate(make, [3, 8]); // 2. אין רשת, ואז חוזרת
  ok(await until(async () => /שמורים בטלפון/.test(await say())), "בלי רשת: " + (await say())); ok((await g.evaluate(() => window.__left)) === 0, "לא מציע לשמור ידנית מה ששמור");
  S.down = false; await g.evaluate(() => { dispatchEvent(new Event("online")); }); ok(await until(done), "האינטרנט חזר והכל עלה"); await until(async () => !(await left()), 5);
  reset(); S.full = true; await g.evaluate(make, [2, 13]); ok(await until(async () => /הדרייב לא קיבל.*מגבלה היומית/.test(await say())) && (await g.evaluate(() => window.__left)) === 2, "הדרייב סירב: כתוב למה, ואפשר לשמור ידנית"); S.full = false; await g.evaluate(() => { window.__bag.drain(); }); ok(await until(done), "והמגבלה עברה: עלה"); await until(async () => !(await left()), 5);
  reset(); S.delay = 500; h = await g.evaluate(make, [8, 9]); await until(() => mid() >= 1); await g.close(); await sleep(1200); // 3. כתובת ההעלאה פגה בזמן שהאפליקציה סגורה
  for (const x of all()) x.gone = !full(x); S.delay = 0; g = await page(); const fresh = () => all().find((x) => !x.gone && mp4(x) && full(x));
  ok((await until(async () => fresh() && !(await left()))) && hash(fresh().data) === h, "הכתובת פגה: התחיל מחדש ועלה שלם");
  reset(); S.delay = 500; await g.evaluate(() => { IDBObjectStore.prototype.put = () => { throw new DOMException("full", "QuotaExceededError"); }; }); await g.evaluate(make, [3, 10]); await sleep(500); // 4. אין מקום בטלפון: כמו פעם
  ok(/לא לסגור/.test(await say()), "אין מקום: כתוב לא לסגור"); S.delay = 0; ok(await until(done), "ועדיין עולה");
  reset(); S.down = true; await g.evaluate(make, [2, 11]); ok(await until(() => g.isVisible("#homeSave")), "אין מקום וגם לא עלה: כפתור לשמור ידנית"); await g.close(); // 5. קובץ שקיים רק בזיכרון
  reset(); await ctx.addInitScript(() => { IDBFactory.prototype.open = () => ({}); }); g = await page(); // 6. האחסון לא עונה בכלל
  await g.evaluate(make, [2, 12]); ok(await until(done), "אחסון תקוע לא עוצר את ההעלאה"); ok(!errs.length, "בלי שגיאות " + errs.join("; "));
  await ctx.close(); try { fs.rmSync(dir, { recursive: true, force: true }); } catch {}
}
srv.closeAllConnections(); srv.close(); console.log(bad ? `❌ ${bad} נכשלו` : "✅ ההעלאה מחזיקה"); process.exit(bad ? 1 : 0);
