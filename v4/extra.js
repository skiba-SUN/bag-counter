// אחרי סט: הערה כתובה או מוקלטת (עולה לתיקייה של המתאמן, קובץ note_), ושיאים. הכל רשות
const BEST = "bagv4_best", PEND = "bagv4_notes";
const read = (k, d) => { try { return JSON.parse(localStorage.getItem(k)) ?? d; } catch { return d; } };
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
  try { localStorage.setItem(BEST, JSON.stringify(B)); } catch (e) { console.warn("best", e); }
  return out.map((t) => t.replace(/&/g, "&amp;"));
}
const b64 = (blob) => new Promise((ok, no) => { const r = new FileReader(); r.onload = () => ok(String(r.result).split(",")[1]); r.onerror = no; r.readAsDataURL(blob); });
export function noteCard(box, { send, micOpen, micClose }) {
  let rec = null, st = null, blob = null, tick = 0, info = {}, url = null, gen = 0;
  box.innerHTML = `<div class="q">איך היה?</div><textarea id="noteT" rows="3" maxlength="2000" aria-label="הערה על האימון" placeholder="מה אהבת, מה הפריע, ואיזו מכה לא נתפסה"></textarea><button class="ghost rc">להקליט הערה</button><audio controls hidden></audio><button class="ghost sn" disabled>לשלוח את ההערה</button><p class="note" role="status"></p>`;
  const q = (s) => box.querySelector(s), T = q("textarea"), say = (t) => (q(".note").textContent = t), ready = () => (q(".sn").disabled = !!rec || !(T.value.trim() || blob)); T.oninput = ready;
  const stop = () => { clearInterval(tick); if (rec?.state === "recording") rec.stop(); };
  const clear = () => { T.value = ""; blob = null; q("audio").hidden = true; q(".rc").textContent = "להקליט הערה"; ready(); };
  q(".rc").onclick = async () => {
    if (rec) return stop(); const id = gen, b = q(".rc"); b.disabled = true;
    try { micOpen(); st = await navigator.mediaDevices.getUserMedia({ audio: true }); } catch (e) { micClose(); console.warn("note mic", e); return say("אין גישה למיקרופון. אפשר לכתוב במקום."); } finally { b.disabled = false; }
    if (id !== gen) { st.getTracks().forEach((t) => t.stop()); return micClose(); }
    const s0 = st, parts = [], mime = ["audio/mp4", "audio/webm;codecs=opus"].find((m) => MediaRecorder.isTypeSupported(m)), t0 = Date.now(), r = (rec = new MediaRecorder(s0, mime ? { mimeType: mime, audioBitsPerSecond: 48000 } : {}));
    r.ondataavailable = (e) => e.data.size && parts.push(e.data);
    r.onstop = () => { s0.getTracks().forEach((t) => t.stop()); if (rec === r) rec = null; micClose(); if (id !== gen) return; blob = new Blob(parts, { type: r.mimeType }); if (url) URL.revokeObjectURL(url); q("audio").src = url = URL.createObjectURL(blob); q("audio").hidden = false; b.textContent = "להקליט מחדש"; say(""); ready(); };
    r.start(); ready(); const p = () => { const s = Math.round((Date.now() - t0) / 1000); b.textContent = `לעצור את ההקלטה (${s} שנ׳)`; if (s >= 90) stop(); }; p(); tick = setInterval(p, 500);
  };
  q(".sn").onclick = async () => {
    const id = gen; q(".sn").disabled = true; say("שולח…");
    try {
      const n = { ...info, note: T.value.trim(), at: new Date().toISOString(), audio: blob ? { type: blob.type, b64: await b64(blob) } : null };
      let t = "ההערה נשלחה, תודה.";
      try { await send(n); } catch (e) { console.warn("note", e); localStorage.setItem(PEND, JSON.stringify([...read(PEND, []), n])); t = "אין חיבור כרגע. ההערה נשמרה, ותישלח בפתיחה הבאה."; }
      if (id === gen) { clear(); say(t); }
    } catch (e) { console.warn("note", e); if (id === gen) { say("ההערה לא נשלחה. לנסות שוב."); ready(); } }
  };
  return {
    open(i) { gen++; stop(); info = i; clear(); say(""); }, leave() { gen++; stop(); },
    async flush() { const L = read(PEND, []); if (!L.length) return; for (const n of L) { try { await send(n); } catch { return; } const rest = read(PEND, []).filter((x) => x.at !== n.at); if (rest.length) localStorage.setItem(PEND, JSON.stringify(rest)); else localStorage.removeItem(PEND); } } // נמחקת רק אחרי שנשלחה,
  };
}
