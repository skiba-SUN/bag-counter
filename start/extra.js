// אחרי סט: הערה כתובה או מוקלטת (עולה לתיקייה של המתאמן, קובץ note_), ושיאים. הכל רשות
import { LS } from "./env.js";
const BEST = "bagv4_best", PEND = "bagv4_notes";
const read = (k, d) => { try { return JSON.parse(LS.getItem(k)) ?? d; } catch { return d; } };
// שיאים: קצב רק מול אותו אימון שהושלם. מהירות רק מול אותה מכה, לפי חציון של 5 מכות ומעלה, ורק שיפור של 0.03 שנ' (זה דיוק המדידה)
export function bests({ title, hits, sec, of, done, rows, today, name }) {
  const B = read(BEST, {}), out = []; B.pace ||= {}; B.sp ||= {};
  if (of && done >= of && sec > 20 && !/^אימון, \d+ סטים$/.test(title)) {
    const p = Math.round((hits / sec) * 60), key = title + "/" + of, old = B.pace[key];
    if (old && p > old) out.push(`שיא קצב באימון הזה: <b>${p} מכות בדקה</b>. הקודם: ${old}`); else if (old && p < old) out.push(`${p} מכות בדקה. השיא באימון הזה: ${old}`);
    if (!old || p > old) B.pace[key] = p;
  }
  for (const r of rows) if (r.n >= 5 && r.out > 60) {
    const old = B.sp[r.k]; if (old && old - r.out >= 30) out.push(`שיא מהירות ב${name(r.k)}: <b>${(r.out / 1000).toFixed(2)} שנ׳</b>. הקודם: ${(old / 1000).toFixed(2)}`);
    if (!old || old - r.out >= 30) B.sp[r.k] = Math.round(r.out);
  }
  const d = new Date().toDateString(); if (B.day?.d !== d) B.prev = Math.max(B.prev || 0, B.day?.n || 0); // prev = היום החזק ביותר לפני היום
  if (B.prev && today > B.prev) out.push(`היום הכי חזק שלך: <b>${today} מכות</b>. הקודם: ${B.prev}`);
  B.day = { d, n: today };
  try { LS.setItem(BEST, JSON.stringify(B)); } catch (e) { console.warn("best", e); }
  return out.map((t) => t.replace(/&/g, "&amp;"));
}
const b64 = (blob) => new Promise((ok, no) => { const r = new FileReader(); r.onload = () => ok(String(r.result).split(",")[1]); r.onerror = no; r.readAsDataURL(blob); });
export function noteCard(box, { send, micOpen, micClose }) {
  const flying = new Set(); let rec = null, tick = 0, asks = 0, info = {}, sent = 0, gen = 0, busy = false;
  box.innerHTML = `<div class="q">איך היה?</div><textarea id="noteT" rows="3" maxlength="2000" aria-label="הערה על האימון" placeholder="מה אהבת, מה הפריע, ואיזו מכה לא נתפסה"></textarea><button class="ghost rc">להקליט הערה</button><button class="ghost sn" hidden>לשלוח מה שכתבתי</button><p class="note" role="status"></p>`;
  const q = (s) => box.querySelector(s), T = q("textarea"), say = (t) => (q(".note").textContent = t), ready = () => (q(".sn").hidden = !!rec || !T.value.trim()); T.oninput = ready; // הקלטה נשלחת לבד ברגע שעוצרים (עדן 31.12). הכפתור רק למי שכותב
  const clear = () => { T.value = ""; ready(); }, label = (t) => (q(".rc").textContent = t), IDLE = "להקליט הערה", off = (s) => s?.getTracks().forEach((t) => t.stop());
  // 2.1.2027: אחרי שתי הקלטות הכפתור של עדן מת לכל הסטים שאחריו, והמיקרופון נשאר דלוק. הניקוי כולו ישב בתוך onstop של המקליט, ובאייפון הוא לא תמיד מגיע (המצלמה נפתחת באמצע, שיחה). וגם: אם הבקשה למיקרופון לא נענתה, הכפתור נשאר נעול.
  // עכשיו כל הקלטה סוגרת את עצמה פעם אחת, עם או בלי onstop, והכפתור חוזר תמיד
  const stop = () => { const x = rec; if (!x) return; clearInterval(tick); try { if (x.r.state === "recording") x.r.stop(); } catch (e) { console.warn("note stop", e); } setTimeout(() => x.end(), 1500); };
  let asking = 0;
  q(".rc").onclick = async () => {
    if (rec) return stop(); if (asking) return; const id = gen, ask = (asking = ++asks); label("פותח מיקרופון…"); say("");
    let s0 = null; try { micOpen(); const p = navigator.mediaDevices.getUserMedia({ audio: true }); p.then((s) => asking !== ask && s !== s0 && off(s), () => {}); s0 = await Promise.race([p, new Promise((_, no) => setTimeout(() => no(new Error("timeout")), 20000))]); }
    catch (e) { if (asking === ask) { asking = 0; micClose(); console.warn("note mic", e); label(IDLE); say(e.message === "timeout" ? "המיקרופון לא נפתח. אולי אפליקציה אחרת משתמשת בו. אפשר ללחוץ שוב, או לכתוב." : "אין גישה למיקרופון. אפשר לכתוב במקום."); } return; }
    if (asking !== ask || id !== gen) { off(s0); if (asking === ask) { asking = 0; label(IDLE); micClose(); } return; } asking = 0;
    const parts = [], mime = ["audio/mp4", "audio/webm;codecs=opus"].find((m) => MediaRecorder.isTypeSupported(m)), t0 = Date.now(), mine = { ...info }; let r;
    try { r = new MediaRecorder(s0, mime ? { mimeType: mime, audioBitsPerSecond: 48000 } : {}); r.ondataavailable = (e) => e.data.size && parts.push(e.data); } catch (e) { console.warn("note rec", e); off(s0); micClose(); label(IDLE); return say("ההקלטה לא התחילה. אפשר ללחוץ שוב, או לכתוב."); }
    const x = (rec = { r, over: false, async end() { if (x.over) return; x.over = true; clearInterval(x.tick); off(s0); if (rec === x) rec = null; if (!rec && !asking) micClose(); const b0 = new Blob(parts, { type: r.mimeType || mime || "audio/mp4" }), here = id === gen; if (!rec && !asking) label(IDLE); if (Date.now() - t0 < 1000 || !b0.size) { if (here) { say(b0.size ? "ההקלטה קצרה מדי. אפשר לנסות שוב." : "לא נקלט קול. אפשר ללחוץ שוב, או לכתוב."); ready(); } return; } await post(mine, here ? T.value.trim() : "", b0, id); } }); // גם מי שיצא מהמסך באמצע: מה שהוקלט נשלח
    r.onstop = () => x.end(); r.onerror = (e) => { console.warn("note rec", e); stop(); }; s0.getTracks().forEach((t) => (t.onended = () => rec === x && stop())); // שיחה או אפליקציה אחרת לקחו את המיקרופון: מה שכבר הוקלט נשלח
    try { r.start(1000); } catch (e) { console.warn("note start", e); x.over = true; off(s0); rec = null; micClose(); label(IDLE); return say("ההקלטה לא התחילה. אפשר ללחוץ שוב, או לכתוב."); }
    ready(); const p = () => { const s = Math.round((Date.now() - t0) / 1000); label(`לסיים ולשלוח (${s} שנ׳)`); if (s >= 90) stop(); }; p(); tick = x.tick = setInterval(p, 500);
  };
  async function post(meta, text, audio, id) {
    const here = () => id === gen; if (here()) { say("שולח…"); q(".sn").hidden = true; }
    try {
      const n = { ...meta, ...(audio && { stamp: meta.stamp + "_" + (++sent) }), note: text, at: new Date().toISOString(), audio: audio ? { type: audio.type, b64: await b64(audio) } : null };
      let t = "✓ ההערה נשלחה, תודה."; let kept = true; try { LS.setItem(PEND, JSON.stringify([...read(PEND, []), n])); } catch { kept = false; } // קודם בטוח בטלפון
      busy = true; try { await Promise.race([fly(n), new Promise((_, no) => setTimeout(() => no(new Error("timeout")), 45000))]); } catch (e) { if (!kept) throw e; console.warn("note", e); t = "אין חיבור כרגע. ההערה שמורה, ותישלח לבד."; } finally { busy = false; }
      if (here()) { clear(); say(t); }
    } catch (e) { console.warn("note", e); if (here()) { say("ההערה לא נשלחה. לנסות שוב."); ready(); } }
  }
  const fly = (n) => { flying.add(n.at); return send(n).then(() => unpend(n)).finally(() => flying.delete(n.at)); }; // העלאה איטית ממשיכה גם אחרי שהפסקנו לחכות. כל עוד היא באוויר לא שולחים שוב
  const unpend = (n) => { const rest = read(PEND, []).filter((x) => x.at !== n.at); if (rest.length) LS.setItem(PEND, JSON.stringify(rest)); else LS.removeItem(PEND); };
  q(".sn").onclick = () => post({ ...info, stamp: info.stamp + "_" + (++sent) }, T.value.trim(), null, gen);
  return {
    open(i) { gen++; stop(); asking = 0; info = i; clear(); if (!rec) label(IDLE); say(""); }, leave() { gen++; asking = 0; stop(); }, stop,
    async flush() { if (busy) return; busy = true; try { for (const n of read(PEND, [])) if (!flying.has(n.at)) await fly(n); } catch {} busy = false; }, // נמחקת רק אחרי שנשלחה
  };
}

// כל ההערות של הבודקים במקום אחד (רק לעדן: השרת בודק). הקלטה נטענת רק בלחיצה
export async function notesPage(page, api, token, back) {
  const el = (t, c, x) => { const e = document.createElement(t); if (c) e.className = c; if (x != null) e.textContent = x; return e; };
  page.innerHTML = '<header class="brand"><img src="img/mark.png" alt="סקיבה ארטס"><img src="img/word.png" alt=""></header><h1>ההערות של הבודקים</h1><p class="note" role="status">טוען…</p><div class="nl"></div><button class="ghost bk">חזרה</button>';
  page.querySelector(".bk").onclick = back; const st = page.querySelector(".note"), box = page.querySelector(".nl");
  let r; try { r = await api({ action: "notes", token }); } catch (e) { console.warn("notes", e); st.textContent = /הרשאה|להירשם/.test(e.message) ? e.message : "ההערות לא נטענו. לבדוק שיש אינטרנט ולנסות שוב."; return; }
  st.textContent = !r.total ? "עוד אין הערות. הן יופיעו כאן אחרי שבודק ישלח אחת בסוף אימון." : r.total > r.notes.length ? `מוצגות ${r.notes.length} האחרונות מתוך ${r.total}` : `${r.total} הערות, מהחדשה לישנה`;
  for (const n of r.notes) {
    const c = el("div", "card"), d = new Date(n.t); c.append(el("b", "", n.who), el("small", "", `${d.getDate()}.${d.getMonth() + 1}, ${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}. ${[n.set, n.phone === "android" ? "אנדרואיד" : n.phone === "iphone" ? "אייפון" : ""].filter(Boolean).join(", ")}`));
    if (n.note) c.append(el("p", "", n.note));
    if (n.audio) { const b = el("button", "ghost", "לשמוע את ההקלטה"); b.onclick = async () => { b.disabled = true; b.textContent = "טוען…"; try { const a = await api({ action: "noteAudio", token, id: n.id }), u = document.createElement("audio"); u.controls = true; u.src = URL.createObjectURL(new Blob([Uint8Array.from(atob(a.b64), (x) => x.charCodeAt(0))], { type: a.type })); b.replaceWith(u); u.play().catch(() => {}); } catch (e) { console.warn("note audio", e); b.disabled = false; b.textContent = "לא נטען. לנסות שוב"; } }; c.append(b); }
    if (/^https:\/\/drive\.google\.com\//.test(n.folder)) { const a = el("a", "link", "הסרטונים של " + n.who); a.href = n.folder; a.target = "_blank"; a.rel = "noopener"; c.append(a); }
    box.append(c);
  }
}

// P480: טלפון שנטוי הרבה מוריד את הזיהוי (הדמיה 30.12: 15 מעלות יותר = 71% עד 83%). רק אזהרה, הספירה לא משתנה.
// beta של הטלפון: 90 = ישר. כל ההקלטות עד היום במצלמה הקדמית, בין 88 ל-102. במצלמה האחורית אותה נטייה מופנית הפוך, לכן 180-beta.
// לרוחב או בלי הרשאה לחיישן: אין אזהרה. מחזיר [קליפ, טקסט] או null
export const TILT_OK = [85, 107];
export function tiltHint(tilt, cam, portrait) {
  if (!portrait || tilt?.[0] == null) return null;
  const b = cam === "user" ? tilt[0] : 180 - tilt[0];
  return b < TILT_OK[0] ? ["tilt_down", "תטה את הטלפון קצת למטה"] : b > TILT_OK[1] ? ["tilt_up", "תטה את הטלפון קצת למעלה"] : null;
}
