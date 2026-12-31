// ההעלאה לדרייב, משותפת למאסטר, לבודקים ולזוגות. השרת: server/Code.gs. הקובץ נשלח בחלקים ישירות לדרייב, ואם הדפדפן חוסם, דרך השרת
import * as BOX from "./outbox.js"; import { K } from "./env.js";
const UP_URL = "https://script.google.com/macros/s/AKfycbydxccwV5kUuw2zaRubOLpCqc86nd5IhhxNV_DzdK21zimDM3MCMsoiXA-gWI9mZl-S/exec";
const CH = 2 * 1024 * 1024, /* חלק קטן: סגירה באמצע מאבדת עד 2MB */ CH_PX = 3 * 1024 * 1024;
export async function upApi(body) {
  const r = await fetch(UP_URL, { method: "POST", body: JSON.stringify(body), signal: AbortSignal.timeout?.(180000) }); // text/plain: בלי בקשת הרשאה מקדימה
  const j = await r.json(); if (j.error) throw Object.assign(new Error(j.error), { refused: true }); return j;
}
function xhrPut(uri, blob, range, onSent) {
  return new Promise((ok, no) => { const x = new XMLHttpRequest(); x.open("PUT", uri); x.setRequestHeader("Content-Range", range);
    let t; const alive = () => { clearTimeout(t); t = setTimeout(() => x.abort(), 60000); }; alive(); // דקה בלי תזוזה = החיבור מת (מעבר מ-Wi-Fi לסלולר), ומנסים שוב
    x.upload.onprogress = (e) => { alive(); onSent(e.loaded); }; x.onloadend = () => clearTimeout(t); x.onabort = () => no(new Error("stalled"));
    x.onload = () => ok({ status: x.status, text: x.responseText, range: x.getResponseHeader("Range") }); x.onerror = () => no(new Error("network")); x.send(blob); });
}
const b64of = (blob) => new Promise((ok, no) => { const r = new FileReader(); r.onload = () => ok(String(r.result).split(",")[1]); r.onerror = no; r.readAsDataURL(blob); });
// חלון אחד בלבד מעלה קובץ שמור (המאסטר והזוגות יכולים להיות פתוחים ביחד). בלי המתנה: חלון קפוא ברקע לא יעצור אותנו, וננסה שוב
export async function uploadFile(file, x, onProg, who) {
  if (!x.saved || !navigator.locks) return put(file, x, onProg, who);
  return navigator.locks.request(K("up:" + x.id), { ifAvailable: true }, async (lock) => {
    if (!lock) throw new Error("עולה עכשיו מחלון אחר");
    if (!(await BOX.has(x.id).catch(() => true))) return "sent"; // החלון השני כבר סיים
    const id = await put(file, x, onProg, who); await BOX.drop(x.id).catch(() => {}); return id;
  });
}
async function put(file, x, onProg, who = {}) { // who: מי מעלה. ריק = לתיקייה הראשית
  const total = file.size; let uri = x.uri || (x.saved && (await BOX.uriOf(x.id).catch(() => null))), off = 0, direct = true, fails = 0; const status = () => upApi({ action: "status", uri, total });
  if (uri) try { const s = await status(); if (s.done) return s.id; off = s.next; onProg(off / total); } // ממשיכים מאיפה שנעצר. גם מונע קובץ כפול אם רק האישור אבד
  catch (e) { if (!/\(4(04|10)\)/.test(e.message)) throw e; uri = null; } // הכתובת של הדרייב פגה (שבוע): מתחילים מחדש
  if (!uri) { ({ uri } = await upApi({ action: "start", name: file.name, mime: file.type, size: total, origin: location.origin, ...who })); x.uri = uri; if (x.saved) await BOX.setUri(x.id, uri).catch(() => {}); }
  while (off < total) {
    if (direct) {
      const end = Math.min(off + CH, total);
      try {
        const r = await xhrPut(uri, file.slice(off, end), `bytes ${off}-${end - 1}/${total}`, (n) => onProg(Math.min(1, (off + n) / total)));
        if (r.status === 308) { off = r.range ? +r.range.split("-")[1] + 1 : end; fails = 0; onProg(off / total); continue; } // הדרייב אומר כמה באמת נשמר
        if (r.status >= 200 && r.status < 300) return JSON.parse(r.text).id;
        throw new Error("status " + r.status);
      } catch (e) { // ניתוק או חסימה: שואלים איפה עצרנו. פעמיים ברצף = ממשיכים דרך השרת
        if (++fails >= 2) direct = false;
        await new Promise((ok) => setTimeout(ok, 2500)); // ייתכן שהקובץ הגיע ורק התשובה אבדה. בלי ההמתנה הוא נשלח שוב ונשמר פעמיים (25.12)
        const s = await status(); if (s.done) return s.id; off = s.next;
      }
    } else {
      const end = Math.min(off + CH_PX, total);
      const r = await upApi({ action: "chunk", uri, b64: await b64of(file.slice(off, end)), start: off, total });
      if (!r.more) return r.id;
      off = r.next ?? end; onProg(off / total);
    }
  }
  const s = await status(); // נגמרו הבייטים ואין מזהה: לא מכריזים "עלה" בלי אישור מהדרייב
  if (s.done) return s.id;
  throw new Error("הקובץ לא עלה במלואו");
}
