// קבצים שמחכים לעלות, שמורים בטלפון עד שהדרייב אישר (עדן 27.12: 52 דקות מול מסך פתוח).
// הפרטים והקובץ עצמו במקומות נפרדים, כדי שעדכון קטן לא יכתוב מחדש סרטון של 40MB
// לכל גרסה תור משלה: אותה כתובת, אבל הבודקים מעלים לתיקייה האישית והמאסטר לתיקייה הראשית
import { MAIN_BOX } from "./env.js";
let dbP = null;
const open = () => (dbP ||= new Promise((ok, no) => {
  const q = indexedDB.open(MAIN_BOX ? "bag-outbox" : "bag-outbox-v4", 1);
  q.onupgradeneeded = () => { q.result.createObjectStore("meta", { keyPath: "id" }); q.result.createObjectStore("blob"); };
  q.onsuccess = () => { q.result.onclose = () => { dbP = null; }; ok(q.result); };
  q.onerror = () => { dbP = null; no(q.error); };
}));
async function tx(mode, fn, again = true) {
  const db = await open(); let t;
  try { t = db.transaction(["meta", "blob"], mode); } catch (e) { dbP = null; if (again) return tx(mode, fn, false); throw e; } // אחרי שיחה ספארי סוגר את החיבור לאחסון: פותחים מחדש
  return new Promise((ok, no) => { const r = fn(t.objectStore("meta"), t.objectStore("blob")); t.oncomplete = () => ok(r?.result); t.onerror = t.onabort = () => no(t.error || new Error("outbox")); });
}
export const keep = (id, file) => tx("readwrite", (m, b) => { m.put({ id, name: file.name, type: file.type, size: file.size, at: Date.now(), uri: null }); b.put(file, id); });
export const setUri = (id, uri) => tx("readwrite", (m) => { const q = m.get(id); q.onsuccess = () => { if (q.result) m.put({ ...q.result, uri }); }; });
export const uriOf = async (id) => (await tx("readonly", (m) => m.get(id)))?.uri;
export const has = async (id) => !!(await tx("readonly", (m) => m.get(id)));
export const drop = (id) => tx("readwrite", (m, b) => { m.delete(id); b.delete(id); });
export const waiting = async () => (await tx("readonly", (m) => m.getAll())).sort((a, b) => a.at - b.at);
export const fileOf = async (m) => { const b = await tx("readonly", (_, b) => b.get(m.id)); return b && new File([b], m.name, { type: m.type }); };
// קובצי הנתונים הם טקסט שחוזר על עצמו: נשאר בערך רבע. הסיומת נשארת json. כי השרת מקבל רק אותה. qa/pull.mjs פותח
export async function dataFile(name, obj) {
  const s = typeof obj === "string" ? obj : JSON.stringify(obj), type = "application/json";
  try { return new File([await new Response(new Blob([s]).stream().pipeThrough(new CompressionStream("gzip"))).blob()], `${name}.gz.json`, { type }); }
  catch { return new File([s], `${name}.json`, { type }); } // דפדפן ישן
}
// התור משותף למאסטר ולזוגות, וכל קובץ הולך לפי ההגדרה של האפליקציה שלו: "כלום" בזוגות, או העלאה כבויה במאסטר
export function allowed(name) { try { const get = (k) => JSON.parse(localStorage.getItem(k)) || {}; return !MAIN_BOX || (/^duo_/.test(name) ? get("duoset").rec !== "off" : get("bagmaster").upload !== false); } catch { return true; } }
