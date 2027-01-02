// הגלריה (עדן 28.12.2026): כל האימונים, ואיפה כל אחד נמצא: רק בטלפון, בטלפון ובדרייב, או בדרייב.
// צפייה = הקובץ המקורי בדרייב, בלי העתקים. מהטלפון נמחק רק קובץ שהדרייב אישר, באותו שם ובאותו גודל בדיוק.
import { LS } from "./env.js";
const RE = /^([a-z0-9_-]+?)(_data)?_(\d{1,2})-(\d{1,2})_(\d{1,2})(\d\d)(\d\d)?(?:_p(\d))?(?: \(\d+\))?\.(mp4|webm|gz\.json|json)$/i;
export function parse(name, at) { // שם קובץ → האימון שלו. בשם אין שנה, אז היא לפי תאריך השמירה
  const m = RE.exec(name); if (!m || /^(labels|note)$/.test(m[1])) return null;
  // בלי שניות (21-22.12) השעה יכולה להיות ספרה אחת: 1014 = 10:14
  const d = new Date(at), t = new Date(d.getFullYear(), m[3] - 1, m[4], m[5], m[6], m[7] || 0); if (t - d > 864e5 * 2) t.setFullYear(d.getFullYear() - 1); // צולם בדצמבר ועלה בינואר
  return { key: `${m[1]}_${m[3]}-${m[4]}_${m[5]}${m[6]}${m[7] || ""}`, set: m[1], t: +t, video: /mp4|webm/i.test(m[9]), part: +(m[8] || 1) };
}
const sig = (f) => f.name + "|" + f.size, sigs = (L) => new Set(L.map(sig));
export function merge(phone, drive) { // [{ id, name, size, at }] משני המקומות → אימונים, מהחדש לישן
  const W = new Map(), up = sigs(drive), add = (f, where) => { const p = parse(f.name, f.at); if (!p) return; const w = W.get(p.key) || { key: p.key, set: p.set, t: p.t, phone: [], drive: [] }; W.set(p.key, w); w[where].push({ ...f, video: p.video, part: p.part }); };
  for (const f of phone) add(f, "phone"); for (const f of drive) add(f, "drive");
  for (const w of W.values()) { for (const k of ["phone", "drive"]) w[k].sort((a, b) => b.video - a.video || a.part - b.part); w.where = !w.phone.length ? "drive" : w.phone.every((f) => up.has(sig(f))) ? "both" : "phone"; }
  return [...W.values()].sort((a, b) => b.t - a.t);
}
export const freeable = (phone, drive) => { const up = sigs(drive); return phone.filter((f) => up.has(sig(f))); };

const NAMES = { coach: "מאמן", body: "ראש או בטן", upper_side: "אפרקטים מהצד", upper_side2: "אפרקטים מהצד", duo_call: "זוגות: הטלפון קורא", duo_free: "זוגות: חופשי", guest: "מסלול אורח", free: "קומבינציות חופשיות", fix: "סשן שיפורים", none: "בלי מכות", chin: "סנטר", go_lead: "צא!", go_rear: "צא!", fast_lead: "רצף מהיר", fast_rear: "רצף מהיר", low_like: "דומה ללואו", teep_like: "דומה לטיפ", teep_mix: "טיפים מתחלפים", low: "לואו קיק", teep: "טיפ", jteep: "טיפ יפני", legs_mix: "ברך או טיפ", flow_exam: "שדו חופשי", combo12: "ג'ב קרוס", combo123: "ג'ב קרוס הוק", combo1234: "ג'ב קרוס הוק אפרקט", knee_none: "בלי ברכיים", down_none: "ידיים למטה, בלי מכות", elbow: "מרפק מהצד", elbow_up: "מרפק עולה", elbow_mix: "מרפק או הוק", elbow_none: "בלי מרפקים" };
const GROUP = [[/^flow/, "זרימה"], [/^down/, "ידיים למטה"], [/^elbow/, "מרפק בקומבינציה"], [/^angle/, "זוויות"], [/^knee/, "אגרופים וברך"], [/^teep/, "אגרופים וטיפ"], [/^low/, "אגרופים ולואו"], [/^mix/, "מכות מתחלפות"]];
export function titleOf(set, strikeName) {
  if (/^plan\d*$/.test(set)) return "אימון משלי"; const s = set.replace(/^guided\d*_/, "");
  return NAMES[s] || (/^(jab|cross|[lr](hook|upper|knee|teep|low))$/.test(s) ? strikeName(s) : GROUP.find(([r]) => r.test(s))?.[1] || "סט");
}
const MB = (n) => (n >= 1e9 ? (n / 1e9).toFixed(1) + "GB" : Math.max(1, Math.round(n / 1e6)) + "MB"), sum = (L) => L.reduce((n, f) => n + f.size, 0), p2 = (n) => String(n).padStart(2, "0");
const WHERE = { phone: "רק בטלפון", both: "בטלפון ובדרייב", drive: "בדרייב" }, CACHE = "baggallery";
const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };

export function gallery(box, { BOX, api, token, strikeName, signIn, back, changed }) {
  let drive = [], phone = [], state = "", note = "", sure = false, busy = false, shown = 30, filter = "all", url = null, turn = 0, memo = null; // memo = המיזוג האחרון: סינון ו"עוד" לא מחשבים אלפי קבצים מחדש
  const workouts = () => (memo?.phone === phone && memo.drive === drive ? memo : (memo = { phone, drive, all: merge(phone, drive) })).all;
  const stopVideo = () => { if (url) URL.revokeObjectURL(url); url = null; };
  const readPhone = async () => { return (await Promise.all((await BOX.waiting()).map(async (m) => ({ id: m.id, name: m.name, at: m.at, size: m.size ?? (await BOX.fileOf(m))?.size })))).filter((f) => f.size); };
  async function load(msg = "") {
    const me = ++turn, t = token(); sure = false; note = msg; try { const c = JSON.parse(LS.getItem(CACHE)); drive = c && c.t === t?.slice(0, 8) ? c.files : []; } catch { drive = []; }
    state = t ? "load" : "sign"; const ask = t && api({ action: "gallery", token: t }); ask?.catch(() => {}); /* במקביל לקריאה מהטלפון */ try { phone = await readPhone(); } catch (e) { console.warn("gallery", e); phone = []; note = "לא הצלחתי לקרוא מה שמור בטלפון. לסגור את האפליקציה ולפתוח שוב."; }
    if (me !== turn) return; paint(); if (!t) return;
    try { const r = await ask; if (me !== turn) return; drive = r.files.map(([id, name, size, at]) => ({ id, name, size, at })); state = "ok"; try { LS.setItem(CACHE, JSON.stringify({ t: t.slice(0, 8), files: drive })); } catch {} }
    catch (e) { if (me !== turn) return; console.warn("gallery", e); state = /להירשם מחדש/.test(e.message) ? "sign" : "off"; }
    paint();
  }
  async function free() {
    if (busy) return; if (!sure) { sure = true; return paint(); }
    busy = true; let n = 0, bytes = 0; // מה שהדרייב אישר עכשיו, לא מה שזכור מהפעם הקודמת
    try { for (const f of freeable(await readPhone(), drive)) { await BOX.drop(f.id); n++; bytes += f.size; } note = `✓ התפנו ${MB(bytes)}. הסרטונים נשארו בדרייב`; }
    catch (e) { console.warn("gallery", e); note = n ? `נמחקו ${n} קבצים, והשאר לא. לנסות שוב.` : "המחיקה לא הצליחה. לנסות שוב."; }
    busy = sure = false; try { phone = await readPhone(); } catch {} changed(); paint();
  }
  async function play(row, m) {
    const open = row.querySelector(`video[data-id="${m.id}"]`); box.querySelectorAll("video").forEach((v) => v.remove()); stopVideo(); if (open) return;
    const f = await BOX.fileOf(m).catch(() => null); if (!f) return load("הסרטון כבר לא בטלפון. בדקתי שוב איפה הוא.");
    const v = el("video"); v.dataset.id = m.id; v.controls = v.playsInline = true; v.src = url = URL.createObjectURL(f); row.append(v); v.play().catch(() => {});
  }
  function item(w) {
    const row = el("div", "gi"), d = new Date(w.t), info = el("div", "gt"), parts = [...new Set([...w.drive, ...w.phone].filter((f) => f.video).map((f) => f.part))].sort(); row.dataset.where = w.where;
    info.append(el("b", "", titleOf(w.set, strikeName)), el("small", "", `${p2(d.getHours())}:${p2(d.getMinutes())}`), el("span", "gw", WHERE[w.where])); row.append(info);
    for (const p of parts) { const is = (f) => f.video && f.part === p, onDrive = w.drive.find(is), text = parts.length > 1 ? `חלק ${p}` : "לצפות"; // שיחה באמצע סט מחלקת אותו לכמה סרטונים
      if (!onDrive) { const m = w.phone.find(is), b = el("button", "gp", text); b.onclick = () => play(row, m); row.append(b); continue; }
      const a = el("a", "gp", text); a.href = `https://drive.google.com/file/d/${encodeURIComponent(onDrive.id)}/view`; a.target = "_blank"; a.rel = "noopener"; row.append(a); }
    if (!parts.length) row.append(el("small", "gn", "בלי סרטון"));
    return row;
  }
  function paint() {
    stopVideo(); if (!phone.length) filter = "all"; const y = scrollY, all = workouts(), can = state === "ok" ? freeable(phone, drive) : [], list = filter === "phone" ? all.filter((w) => w.phone.length) : all, F = document.createDocumentFragment();
    F.append(el("h1", "", "הגלריה"));
    const top = el("div", "card"); F.append(top); top.append(el("p", "gs", phone.length ? `בטלפון: ${MB(sum(phone))}` : "הטלפון נקי. אין בו סרטונים של האפליקציה"));
    if (can.length) { const b = el("button", "go", sure ? `כן, למחוק ${MB(sum(can))} מהטלפון` : `לפנות ${MB(sum(can))} בטלפון`); b.id = "gFree"; b.onclick = free; top.append(b, el("p", "note", "נמחק רק מה שכבר בדרייב.")); }
    if (phone.length > can.length && state === "ok") top.append(el("p", "note", `${MB(sum(phone) - sum(can))} עוד לא עלו לדרייב, ולכן הם נשארים בטלפון.`));
    top.append(el("p", "note", "סרטון נמחק מהטלפון לבד אחרי שהוא עולה. סרטון ששמרת לבד לתמונות או לקבצים לא מופיע כאן."));
    const say = el("p", "note"); say.setAttribute("role", "status"); say.textContent = note || (state === "load" ? "בודק מה יש בדרייב…" : state === "off" ? "אין תשובה מהדרייב. זו הרשימה מהפעם הקודמת, ואי אפשר למחוק עכשיו." : ""); if (say.textContent) top.append(say);
    if (state === "off") { const b = el("button", "ghost", "לנסות שוב"); b.onclick = () => load(); top.append(b); }
    if (state === "sign") { const b = el("button", "ghost", "להתחבר"); b.id = "gSign"; b.onclick = signIn; top.append(el("p", "note", "כדי לראות את האימונים שבדרייב צריך להתחבר פעם אחת בטלפון הזה, עם אותם מייל וטלפון שכבר רשומים."), b); }
    if (phone.length) { const s = el("div", "seg"); for (const [k, t] of [["all", "הכול"], ["phone", "מה שבטלפון"]]) { const b = el("button", filter === k ? "on" : "", t); b.setAttribute("aria-pressed", filter === k); b.onclick = () => { filter = k; shown = 30; paint(); }; s.append(b); } F.append(s); }
    let day = ""; for (const w of list.slice(0, shown)) { const d = new Date(w.t), k = d.toLocaleDateString("he-IL", { weekday: "long", day: "numeric", month: "numeric" }); if (k !== day) F.append(el("h2", "gd", day = k)); F.append(item(w)); }
    if (!list.length && state !== "load") F.append(el("p", "note", "אין כאן אימונים עדיין."));
    if (list.length > shown) { const b = el("button", "ghost", `עוד אימונים (${list.length - shown})`); b.onclick = () => { shown += 30; paint(); }; F.append(b); }
    const b = el("button", "ghost", "חזרה"); b.id = "gBack"; b.onclick = () => { turn++; stopVideo(); box.replaceChildren(); back(); }; F.append(b); box.replaceChildren(F); scrollTo(0, y);
  }
  return { open: () => { filter = "all"; shown = 30; return load(); } };
}
