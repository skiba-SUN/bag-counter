// זוגות: כל משחק מגיע לדרייב (31.12: עדן שיחק והנתונים נשארו בטלפון). משחק שלם בכרום עם מצלמה מדומה, מול שרת מדומה.
// PW=<playwright-core> [Y4M=<סרטון>] node qa/duo_up.mjs
import http from "http"; import fs from "fs"; import os from "os"; import path from "path"; import zlib from "zlib"; import { execFileSync } from "child_process"; import { createRequire } from "module"; import { fileURLToPath } from "url";
const { webkit, chromium } = createRequire(import.meta.url)(process.env.PW || "playwright-core"), ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), ".."), SITE = fs.mkdtempSync(path.join(os.tmpdir(), "duoup_"));
execFileSync(process.execPath, [path.join(ROOT, "duo/build.mjs"), path.join(SITE, "duo")]);
let S = {}, n = 0, down = false; const TYPE = { ".js": "text/javascript", ".html": "text/html; charset=utf-8" };
const srv = http.createServer((q, r) => {
  const u = new URL(q.url, "http://x").pathname, out = (c, o, h = {}) => { r.writeHead(c, h); r.end(o ? JSON.stringify(o) : ""); };
  if (q.method === "GET") { const f = path.join(SITE, u.endsWith("/") ? u + "index.html" : u); if (!fs.existsSync(f)) return out(404); let b = fs.readFileSync(f); if (/send\.js$/.test(u)) b = String(b).replace(/const UP_URL = "[^"]+"/, 'const UP_URL = "/api"'); r.writeHead(200, { "Content-Type": TYPE[path.extname(f)] || "application/octet-stream" }); return r.end(b); }
  const a = []; q.on("data", (c) => a.push(c)); q.on("end", () => { const b = Buffer.concat(a); if (down) return r.destroy();
    if (q.method === "POST") { const m = JSON.parse(b); if (m.action === "start") { const k = `/put/${++n}`; S[k] = { ...m, data: Buffer.alloc(0) }; return out(200, { uri: k }); } const x = S[m.uri]; return out(200, x.data.length === x.size ? { done: true, id: "x" } : { done: false, next: x.data.length }); }
    const x = S[u]; x.data = Buffer.concat([x.data, b]); x.data.length === x.size ? out(200, { id: "x" }) : out(308, null, { Range: `bytes=0-${x.data.length - 1}` }); });
});
await new Promise((ok) => srv.listen(0, "127.0.0.1", ok)); const URL_ = `http://127.0.0.1:${srv.address().port}/duo/?secs=6`;
let bad = 0; const ok = (c, t) => { if (!c) bad++; console.log(c ? "✅" : "❌", t); }, sleep = (ms) => new Promise((f) => setTimeout(f, ms)), until = async (f, s = 30) => { for (const t = Date.now(); Date.now() - t < s * 1000; await sleep(200)) if (await f()) return true; return false; };
const full = () => Object.values(S).filter((x) => x.data.length === x.size), left = (g) => g.evaluate(async () => (await (await import("./outbox.js")).waiting()).length);
const parse = (await import("../gallery.js")).parse;
{
  const B = await chromium.launch({ channel: "chrome", args: ["--use-fake-ui-for-media-stream", "--use-fake-device-for-media-stream", ...(process.env.Y4M ? ["--use-file-for-fake-video-capture=" + process.env.Y4M] : [])] }), ctx = await B.newContext({ viewport: { width: 844, height: 390 } }), errs = []; await ctx.addInitScript(() => { if (!localStorage.duoset) localStorage.duoset = JSON.stringify({ game: "free" }); });
  const g = await ctx.newPage(); g.on("pageerror", (e) => errs.push(String(e))); await g.goto(URL_);
  const on = () => g.getAttribute('[data-k="rec"].on', "data-v"); ok((await on()) === "data", "טלפון בלי המאסטר: רק תנועות, בלי סרטון"); await g.evaluate(() => localStorage.setItem("bagmaster", "{}")); await g.reload(); ok((await on()) === "vid", "טלפון עם המאסטר: סרטון ותנועות");
  const play = async () => { await g.click("#start"); await g.waitForSelector("#now:visible", { timeout: 60000 }); await g.click("#now"); await g.waitForSelector("#res:visible", { timeout: 30000 }); };
  await play(); ok(await until(() => full().length === 2), "הסרטון והנתונים עלו: " + full().map((x) => `${x.name} ${(x.size / 1e6).toFixed(2)}MB`).join(", "));
  ok(await until(async () => /הכל הגיע/.test(await g.innerText("#upRes"))), "כתוב: " + (await g.innerText("#upRes"))); ok(!(await g.isVisible("#share")), "אין צורך לשלוח ידנית"); ok(await until(async () => !(await left(g)), 5), "הטלפון התפנה");
  const j = full().find((x) => /json/.test(x.mime)), v = full().find((x) => /video/.test(x.mime)), d = j && JSON.parse(zlib.gunzipSync(j.data)); ok(d?.raw.length === 2 && d.ver && d.recFrom != null, `הנתונים נפתחים: ${d?.ver}, ${d?.raw.map((x) => x.length)} תמונות`); ok(!j?.app && !v?.app, "לתיקייה הראשית, לא לבודקים");
  const a = parse(j.name, Date.now()), b = parse(v.name, Date.now()); ok(a && b && a.key.replace("_data", "") === b.key, "הגלריה מחברת את השניים לאימון אחד"); if (v) fs.writeFileSync(path.join(os.tmpdir(), "duo_up" + path.extname(v.name)), v.data);
  await g.screenshot({ path: path.join(os.tmpdir(), "duo_res.png") });
  S = {}; down = true; await g.click("#again"); await g.waitForSelector("#now:visible", { timeout: 60000 }); await g.click("#now"); await g.waitForSelector("#res:visible", { timeout: 30000 });
  ok(await until(async () => /שמור בטלפון/.test(await g.innerText("#upRes"))), "בלי אינטרנט: " + (await g.innerText("#upRes"))); ok((await left(g)) === 2, "שני הקבצים שמורים בטלפון");
  await g.reload(); down = false; await g.evaluate(() => dispatchEvent(new Event("online"))); ok(await until(async () => full().length === 2 && !(await left(g)), 45), "אחרי סגירה ופתיחה הכל עלה לבד");
  S = {}; await g.click('[data-k="rec"][data-v="off"]'); await play(); await sleep(1500); ok(!Object.keys(S).length && (await g.isVisible("#share")), "כלום: שום דבר לא עולה, ויש כפתור שליחה");
  ok(!errs.length, "בלי שגיאות " + errs.join(" | ")); await B.close();
}
{ // המנוע של ספארי: הדף נטען, נכנס לרוחב, ותור מהמאסטר ממשיך מכאן
  S = {}; const B = await webkit.launchPersistentContext(fs.mkdtempSync(path.join(os.tmpdir(), "duowk_"))) /* חלון זמני בספארי לא שומר קבצים */, errs = []; for (const [w, h] of [[390, 844], [844, 390]]) { const g = await B.newPage(); await g.setViewportSize({ width: w, height: h }); g.on("pageerror", (e) => errs.push(String(e))); await g.goto(URL_); await g.waitForSelector("[data-k=rec].on"); ok(await g.evaluate(() => document.documentElement.scrollWidth <= innerWidth), `ספארי ${w}x${h}: שום דבר לא נחתך`); await g.screenshot({ path: path.join(os.tmpdir(), `duo_home_${w}.png`), fullPage: true });
    if (w === 390) { await g.evaluate(async () => { await (await import("./outbox.js")).keep("t1", new File([new Uint8Array(3e6)], "coach_12-31_100000.mp4", { type: "video/mp4" })); dispatchEvent(new Event("online")); }); ok(await until(() => full().length === 1), "ספארי: קובץ שחיכה במאסטר עולה גם מכאן");
      S = {}; await g.evaluate(async () => { localStorage.setItem("bagmaster", '{"upload":false}'); await (await import("./outbox.js")).keep("t2", new File([new Uint8Array(1e5)], "coach_12-31_100001.mp4", { type: "video/mp4" })); dispatchEvent(new Event("online")); }); await sleep(2000); ok(!Object.keys(S).length, "העלאה כבויה במאסטר: גם מכאן לא עולה");
      await g.evaluate(() => { localStorage.setItem("bagmaster", "{}"); localStorage.setItem("bagv4_user", '{"minor":true,"parentOk":false}'); }); await g.reload(); await g.click('[data-k="rec"][data-v="vid"]'); ok((await g.getAttribute('[data-k="rec"].on', "data-v")) === "off", "קטין בלי אישור הורה: נשאר כלום"); await g.evaluate(() => localStorage.clear()); } }
  ok(!errs.length, "ספארי בלי שגיאות " + errs.join(" | ")); await B.close();
}
srv.close(); fs.rmSync(SITE, { recursive: true, force: true }); console.log(bad ? `⛔ ${bad} נכשלו` : "✅ זוגות: כל משחק מגיע"); process.exit(bad ? 1 : 0);
