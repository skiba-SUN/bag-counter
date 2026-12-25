// מסך פתיחה, הרשמה ותקנון (עדן 25.12.2026). כל מי שנרשם מקבל תיקייה אישית בדרייב, לצפייה ולהורדה בלבד.
// הפרטים האישיים נשלחים לשרת (server/Code.gs) ונשמרים בקובץ פרטי. בטלפון נשארים רק שם פרטי, מפתח וקישור לתיקייה.
export const TERMS = "2026-12-25"; // משנים את הנוסח? מחליפים תאריך כאן ובשרת, וכולם מאשרים מחדש
const KEY = "bagv4_user", ua = navigator.userAgent;
export const realPhone = /Android/i.test(ua) ? "android" : /iPhone|iPod|iPad/i.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1) ? "iphone" : null;
const Q = new URLSearchParams(location.search), NAME = { iphone: "אייפון", android: "אנדרואיד" };
export const phone = ["iphone", "android"].includes(Q.get("phone")) ? Q.get("phone") : realPhone || "iphone";
const linkFor = (p) => { const q = new URLSearchParams(location.search); q.set("phone", p); return location.pathname + "?" + q; };
export const user = () => { try { return JSON.parse(localStorage.getItem(KEY)); } catch { return null; } };
const setUser = (u) => localStorage.setItem(KEY, JSON.stringify(u));
const esc = (s) => String(s ?? "").replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);

export const TERMS_HTML = `
<h3>מה זה</h3><p>סופר מכות היא אפליקציית ניסיון של סקיבה ארטס (עדן סקיבה). היא סופרת מכות דרך מצלמת הטלפון. זו גרסה בבדיקה, ולכן היא יכולה לטעות בספירה, בזיהוי ובמשוב.</p>
<h3>מה נשמר</h3><ul><li>סרטון של כל סט שמצולם באפליקציה.</li><li>נתוני התנועה של הסט: מיקום הגוף, ספירה, מהירות וצילומים של הראש.</li><li>סוג הטלפון והדפדפן, ותקלות שקרו.</li><li>הערות שנשלחות דרך האפליקציה, בכתב או בהקלטה.</li><li>הפרטים מההרשמה: שם, גיל, משקל, מייל וטלפון.</li></ul>
<h3>איפה זה נשמר, ומי רואה</h3><p>הקבצים עולים בסוף כל סט לתיקייה אישית ב-Google Drive של סקיבה ארטס. רק את או אתה והצוות של סקיבה ארטס רואים את הסרטונים שלך. מתאמנים אחרים לא רואים אותם. לצורך הבדיקה והשיפור אנחנו נעזרים גם בתוכנות ובבינה מלאכותית. הפרטים מההרשמה נשמרים ברשימה נפרדת, שרק הצוות רואה.</p>
<h3>מה אפשר לעשות בתיקייה</h3><p>לראות ולהוריד הכול. אי אפשר לשנות, להוסיף או למחוק קבצים לבד. רוצים למחוק? מבקשים מאיתנו, ואנחנו מוחקים בתוך 30 יום. הגישה נשלחת למייל מההרשמה, ולכן חשוב שהוא יהיה נכון.</p>
<h3>למה אנחנו משתמשים בזה</h3><p>כדי להראות את האימונים, לתקן תקלות, ללמד את האפליקציה לזהות מכות טוב יותר, וליצור קשר לגבי הניסיון. גיל ומשקל עוזרים להבין איך הזיהוי עובד על אנשים שונים. לא נפרסם סרטון או תמונה ולא נשתמש בהם בשיווק בלי אישור נפרד, ולא נמכור את המידע.</p>
<h3>מחיקה ותיקון</h3><p>אפשר לבקש בכל רגע לראות, לתקן או למחוק את המידע, בכפתור "לבקש מחיקה" שבמסך הראשי או בהודעה לעדן. נמחק בתוך 30 יום. אפשר גם להפסיק להשתמש באפליקציה מתי שרוצים. ההרשמה היא מרצון, ובלעדיה אי אפשר להשתמש בגרסת הניסיון.</p>
<h3>מצלמה ומיקרופון</h3><p>המצלמה פועלת רק בזמן אימון. אם פקודות הקול דלוקות, מה שנאמר ליד הטלפון עשוי להישלח לאפל או לגוגל כדי לזהות את הפקודה. אפשר לכבות את זה בהגדרות. מצלמים רק את עצמכם, או אנשים שהסכימו להצטלם.</p>
<h3>בריאות ובטיחות</h3><p>האפליקציה היא לא מאמן ולא ייעוץ רפואי. מתאמנים לפי היכולת ובמקום פנוי, ועוצרים אם יש כאב, סחרחורת או קוצר נשימה. עם פציעה או מצב רפואי, מתייעצים עם רופא לפני שמתחילים. האימון הוא באחריות מי שמתאמן.</p>
<h3>גיל</h3><p>גרסת הניסיון פתוחה מגיל 18.</p>
<h3>שינויים</h3><p>אם התקנון ישתנה, נבקש אישור חדש לפני האימון הבא. הנוסח הזה מ-25.12.2026.</p>`;

const F = [ // סדר השדות בטופס
  ["first", "שם פרטי", 'type="text" autocomplete="given-name" maxlength="30"', (v) => v.trim().length >= 2 || "חסר שם פרטי"],
  ["last", "שם משפחה", 'type="text" autocomplete="family-name" maxlength="30"', (v) => v.trim().length >= 2 || "חסר שם משפחה"],
  ["age", "גיל", 'type="text" inputmode="numeric" maxlength="2" autocomplete="off"', (v) => !/^\d+$/.test(v) ? "חסר גיל" : +v >= 18 || "גרסת הניסיון פתוחה מגיל 18"],
  ["weight", 'משקל (ק"ג)', 'type="text" inputmode="decimal" maxlength="5" autocomplete="off"', (v) => (+v >= 30 && +v <= 250) || 'חסר משקל בק"ג'],
  ["email", "מייל", 'type="email" autocomplete="email" maxlength="100" dir="ltr" autocapitalize="none" spellcheck="false" placeholder="name@gmail.com"', (v) => !v.trim() ? "חסר מייל" : /^[^\s@"',;<>]+@[^\s@"',;<>]+\.[a-z]{2,}$/i.test(v.trim()) || "המייל לא נראה נכון", "לכאן נשלחת הגישה לסרטונים. התיקייה בדרייב של גוגל, ולכן ג'ימייל הכי פשוט. עם מייל אחר גוגל עשויה לבקש לפתוח חשבון."],
  ["phone", "טלפון", 'type="tel" autocomplete="tel" maxlength="20" dir="ltr" placeholder="050-0000000"', (v) => { const d = v.replace(/\D/g, ""); return !d ? "חסר טלפון" : (d.length >= 9 && d.length <= 15) || "הטלפון לא נראה נכון"; }],
];
const DRAFT = "bagv4_draft"; // מה שהוקלד לא נעלם אם הדף נטען מחדש
let api, done, root;
const paint = (h) => { root.innerHTML = h; scrollTo(0, 0); };
const on = (id, f) => { const e = document.getElementById(id); if (e) e.onclick = f; };
const send = (b) => Promise.race([api(b), new Promise((_, no) => setTimeout(() => no(new Error("timeout")), 45000))]);
const why = (e) => /fetch|network|timeout|load failed|json/i.test(e.message || "") ? "אין תשובה מהשרת. לבדוק שיש אינטרנט, וללחוץ שוב." : e.message;

export function join(section, upApi, onDone) { // מחזיר true אם אפשר להיכנס ישר
  root = section; api = upApi; done = onDone;
  if (realPhone && realPhone !== phone) { wrong(); return false; }
  const u = user();
  if (u?.token && u.terms === TERMS) return true;
  u?.token ? again(u) : open(); return false;
}
function wrong() {
  paint(`<h1>הקישור הזה הוא ל${NAME[phone]}</h1><p>הטלפון הזה הוא ${NAME[realPhone]}, ויש לו קישור משלו.</p><a class="go btn" href="${esc(linkFor(realPhone))}">לפתוח את הקישור ל${NAME[realPhone]}</a>`);
}
function open() {
  paint(`<div class="hero"><h1>סופר מכות</h1><p class="lead">מעמידים את הטלפון, זורקים מכות, ושומעים את הספירה. עדיף עם אוזניות.</p></div>
    <ul class="what"><li><b>סופר ומזהה</b> ג'ב, קרוס, הוק ואפרקט דרך המצלמה.</li><li><b>שומר סרטון</b> של כל סט אימון בתיקייה אישית, לצפייה ולהורדה.</li><li><b>גרסת ניסיון.</b> היא טועה לפעמים, ובשביל זה אנחנו צריכים אותך.</li></ul>
    <button class="go" id="toForm">להרשמה</button><p class="note center">לוקח דקה. עושים את זה פעם אחת.</p>`);
  on("toForm", form);
}
function form() {
  let d = {}; try { d = JSON.parse(sessionStorage.getItem(DRAFT)) || {}; } catch {}
  paint(`<h1>הרשמה</h1><form id="jf" novalidate>${F.map(([k, t, a, , hint]) => `<div class="fld f-${k}"><label for="j_${k}">${t}</label><input id="j_${k}" name="${k}" ${a} value="${esc(d[k])}" aria-describedby="e_${k}">${hint ? `<small>${hint}</small>` : ""}<p class="err" id="e_${k}" role="alert" hidden></p></div>${k === "weight" ? `<p class="note" style="margin:-6px 0 0">גיל ומשקל עוזרים לנו להבין איך הזיהוי עובד על אנשים שונים.</p>` : ""}`).join("")}
    <div class="sum"><b>בקצרה, לפני שמאשרים:</b><ul><li>כל סט מצולם, והסרטון עולה ל-Google Drive של סקיבה ארטס.</li><li>רק את או אתה והצוות שלנו רואים את הסרטונים שלך. מתאמנים אחרים לא.</li><li>אפשר לצפות ולהוריד, ואפשר לבקש מחיקה בכל רגע.</li></ul>
    <button class="link" type="button" id="jterms">לקרוא את התקנון המלא</button></div>
    <label class="agree"><input type="checkbox" id="j_ok"><span>קראתי את התקנון, ואני מסכים או מסכימה לו, כולל צילום האימונים ושמירתם בדרייב.</span></label><p class="err" id="e_ok" role="alert" hidden></p>
    <div class="sum" id="jconf" role="alert" hidden><p>הסרטונים ישותפו עם:</p><b class="mail" dir="ltr" id="jmail"></b><p>זה המייל שלך?</p><button class="ghost" type="button" id="jfix">לתקן את המייל</button></div><button class="go" id="jgo" type="submit">לאשר ולהירשם</button><p class="err" id="e_all" role="alert" hidden></p></form>
    <dialog id="jdlg" aria-label="תקנון"><div class="terms">${TERMS_HTML}</div><button class="go" type="button" id="jclose">לחזור לטופס</button></dialog>`);
  const dlg = document.getElementById("jdlg"); on("jterms", () => { dlg.showModal(); dlg.firstElementChild.scrollTop = 0; }); on("jclose", () => dlg.close());
  let sureMail = ""; const conf = document.getElementById("jconf"), go = document.getElementById("jgo"), GO = go.textContent;
  on("jfix", () => { sureMail = ""; conf.hidden = true; go.textContent = GO; const m = document.getElementById("j_email"); m.focus(); m.scrollIntoView({ block: "center" }); });
  const el = document.getElementById("jf"), val = () => Object.fromEntries(F.map(([k]) => [k, el.elements[k].value]));
  const say = (k, t) => { const e = document.getElementById("e_" + k); e.hidden = !t; e.textContent = t || ""; el.elements[k]?.setAttribute?.("aria-invalid", !!t); };
  el.oninput = (e) => { try { sessionStorage.setItem(DRAFT, JSON.stringify(val())); } catch {} if (e.target.name) say(e.target.name, ""); if (e.target.name === "email" && sureMail) { sureMail = ""; conf.hidden = true; go.textContent = GO; } if (e.target.id === "j_ok") say("ok", ""); };
  el.onsubmit = async (ev) => {
    ev.preventDefault(); const b = document.getElementById("jgo"); if (b.disabled) return;
    const v = val(), bad = F.filter(([k, , , ok]) => { const r = ok(v[k].trim()); say(k, r === true ? "" : r); return r !== true; }), ok = document.getElementById("j_ok").checked;
    say("all", ""); say("ok", ok ? "" : "צריך לאשר את התקנון כדי להמשיך");
    if (bad.length || !ok) { const f = bad.length ? el.elements[bad[0][0]] : document.getElementById("j_ok"); f.focus({ preventScroll: true }); f.scrollIntoView({ block: "center" }); return; }
    const mail = v.email.trim(); // טעות הקלדה במייל = הסרטונים נפתחים לאדם זר, לכן מאשרים אותו פעם אחת
    if (sureMail !== mail) { sureMail = mail; document.getElementById("jmail").textContent = mail; conf.hidden = false; b.textContent = "כן, זה המייל שלי"; b.scrollIntoView({ block: "nearest" }); return; }
    b.disabled = true; b.textContent = "רושם ופותח לך תיקייה…";
    try {
      const r = await send({ action: "register", ...v, weight: +v.weight, age: +v.age, terms: TERMS, device: phone });
      setUser({ uid: r.uid, token: r.token, first: r.first, folder: r.folder, shared: r.shared, terms: TERMS });
      try { sessionStorage.removeItem(DRAFT); } catch {}
      welcome(r, v.email.trim());
    } catch (e) { console.warn("join", e); say("all", why(e)); b.disabled = false; b.textContent = "לנסות שוב"; }
  };
}
function welcome(r, email) {
  paint(`<h1>${esc(r.first)}, נרשמת</h1><p class="lead">התיקייה האישית שלך מוכנה. כל סט יופיע בה אחרי שהוא עולה.</p>
    ${r.shared ? `<div class="sum"><p>הגישה נשלחה למייל:</p><b class="mail" dir="ltr">${esc(email)}</b><p>אם ההודעה לא הגיעה, לבדוק גם בספאם.</p><a class="ghost btn" href="${esc(r.folder)}" target="_blank" rel="noopener">לפתוח את התיקייה בדרייב</a></div>` : `<div class="sum"><p>התיקייה נוצרה, אבל לא הצלחנו לשתף אותה עם <b dir="ltr">${esc(email)}</b>. אפשר להתאמן, והסטים נשמרים. לכתוב לעדן ונסדר את הגישה.</p></div>`}
    <button class="go" id="jin">להתחיל להתאמן</button>`);
  on("jin", done);
}
function again(u) { // התקנון השתנה מאז האישור הקודם
  paint(`<h1>${esc(u.first)}, התקנון התעדכן</h1><p>צריך לאשר את הנוסח החדש כדי להמשיך.</p><div class="terms open">${TERMS_HTML}</div><button class="go" id="jre">קראתי, לאשר</button><p class="err" id="e_all" role="alert" hidden></p>`);
  on("jre", async () => { const b = document.getElementById("jre"), e = document.getElementById("e_all"); if (b.disabled) return; b.disabled = true; e.hidden = true;
    try { const r = await send({ action: "accept", token: u.token, terms: TERMS }); setUser({ ...u, shared: r.shared, folder: r.folder, terms: TERMS }); done(); }
    catch (x) { if (/להירשם מחדש/.test(x.message)) { localStorage.removeItem(KEY); return form(); } e.textContent = why(x); e.hidden = false; b.disabled = false; } });
}
export function account(box) { // בבית: התיקייה, התקנון ובקשת מחיקה
  const u = user(); if (!u) return;
  box.innerHTML = `<a class="ghost btn" href="${esc(u.folder)}" target="_blank" rel="noopener">📁 הסרטונים שלי בדרייב</a>
    <details class="card" style="margin-top:12px"><summary>התקנון והפרטים שלי</summary><p class="note">${esc(u.first)}, התיקייה פתוחה במייל שאיתו נרשמת, לצפייה ולהורדה.</p><details><summary>התקנון המלא</summary><div class="terms">${TERMS_HTML}</div></details><button class="ghost" id="jdel">${u.forget ? "✓ בקשת המחיקה נשלחה" : "לבקש מחיקה"}</button><p class="note" id="jdelN" role="status"></p></details>`;
  const b = box.querySelector("#jdel"), n = box.querySelector("#jdelN"); let sure = false; b.disabled = !!u.forget;
  b.onclick = async () => {
    if (!sure) { sure = true; b.textContent = "בטוח? ללחוץ שוב כדי לשלוח בקשה"; n.textContent = "כל הסרטונים והפרטים יימחקו בתוך 30 יום. אפשר להוריד אותם לפני כן."; return; }
    b.disabled = true; b.textContent = "שולח…";
    try { await send({ action: "forget", token: u.token }); setUser({ ...u, forget: true }); b.textContent = "✓ בקשת המחיקה נשלחה"; n.textContent = "נמחק בתוך 30 יום."; }
    catch (e) { b.disabled = false; b.textContent = "לשלוח שוב"; n.textContent = why(e); }
  };
}
