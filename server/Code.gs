// סופר מכות בשק: העלאה אוטומטית לדרייב (עדן 21.12.2026: "בסוף כל סט תעלה לבד את הסרטון והקובץ לתיקיית מאמן מכות").
// פרויקט Apps Script נפרד, נפרס כ-Web app (Execute as: Me · Who has access: Anyone).
// הטלפון מבקש כתובת העלאה (start), שולח את הקובץ בחלקים ישירות לדרייב, ואם הדפדפן חוסם, דרך השרת (chunk).
// אותו מנגנון כמו ההעלאה של אפליקציית פוקט 15 (Code.gs שם, startUpload / uploadChunk / uploadStatus).
const FOLDER_ID = '1i28At7V3dPqpBn-wJ1QcmP6BPyOqtJaO'; // קלוד/מאמן מכות
const MAX_BYTES = 300 * 1024 * 1024, MAX_DAY_BYTES = 2 * 1024 * 1024 * 1024; // הדף ציבורי: עד 2GB ביום, כדי שאף אחד לא ימלא את הדרייב

function doPost(e) {
  try {
    const m = JSON.parse(e.postData.contents);
    if (m.action === 'start') return out_(start_(m));
    if (m.action === 'chunk') return out_(chunk_(m));
    if (m.action === 'status') return out_(status_(m));
    if (m.action === 'register') return out_(register_(m));
    if (m.action === 'accept') return out_(accept_(m));
    if (m.action === 'forget') return out_(forget_(m));
    if (m.action === 'parent') return out_(parent_(m));
    if (m.action === 'me') return out_(me_(m));
    if (m.action === 'gallery') return out_(gallery_(m));
    if (m.action === 'notes') return out_(notes_(m));
    if (m.action === 'noteAudio') return out_(noteAudio_(m));
    return out_({ error: 'פעולה לא מוכרת' });
  } catch (err) { return out_({ error: String(err.message || err) }); }
}
function doGet() { return out_({ ok: true, app: 'bag-counter upload' }); }
function out_(o) { return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON); }
const uriOk_ = (u) => /^https:\/\/www\.googleapis\.com\/upload\/drive\/v3\/files\?/.test(String(u));

function start_(m) {
  const size = Math.round(+m.size || 0), mime = String(m.mime || '');
  if (!size || size > MAX_BYTES) throw new Error('גודל קובץ לא נתמך');
  if (!/^(video\/(mp4|webm)|application\/json)/.test(mime)) throw new Error('סוג קובץ לא נתמך');
  const name = String(m.name || '').replace(/[\\/:*?"<>|]/g, '_').slice(0, 80);
  if (!/\.(mp4|webm|json)$/.test(name)) throw new Error('שם קובץ לא תקין');
  if (m.app === 'v4' && !m.token) throw new Error('צריך להירשם לפני שמעלים');
  const u = m.token ? userBy_(regLoad_(), m.token) : null; // v4: לתיקייה האישית. v3: כמו תמיד
  if (u && minor_(u) && !u.parentAt) throw new Error('חסר אישור הורה');
  let parent = u ? u.folder : FOLDER_ID;
  const lock = LockService.getScriptLock(); lock.waitLock(10000); // בקשות במקביל לא עוקפות את המגבלה
  try {
    const props = PropertiesService.getScriptProperties(), day = Utilities.formatDate(new Date(), 'Asia/Bangkok', 'yyyy-MM-dd');
    const used = props.getProperty('day') === day ? +props.getProperty('bytes') : 0;
    if (used + size > MAX_DAY_BYTES) throw new Error('הגענו למגבלת ההעלאות היומית');
    props.setProperties({ day, bytes: String(used + size) });
    if (u && /json/.test(mime)) { const dir = DriveApp.getFolderById(u.folder), it = dir.getFoldersByName('נתונים'); parent = (it.hasNext() ? it.next() : dir.createFolder('נתונים')).getId(); } // הסרטונים לבד, קובצי הנתונים בצד
  } finally { lock.releaseLock(); }
  const headers = { Authorization: 'Bearer ' + ScriptApp.getOAuthToken(), 'X-Upload-Content-Type': mime, 'X-Upload-Content-Length': String(size) };
  if (m.origin && /^https:\/\/[a-z0-9.-]+$/.test(m.origin)) headers.Origin = m.origin; // בלי זה הדפדפן חוסם שליחה ישירה
  const r = UrlFetchApp.fetch('https://www.googleapis.com/upload/drive/v3/files?uploadType=resumable&fields=id,size', {
    method: 'post', contentType: 'application/json; charset=UTF-8', headers,
    payload: JSON.stringify({ name, parents: [parent] }), muteHttpExceptions: true
  });
  if (r.getResponseCode() !== 200) throw new Error('הדרייב לא פתח העלאה (' + r.getResponseCode() + ')');
  const h = r.getAllHeaders();
  return { uri: h.Location || h.location };
}

// חלופה כשהדפדפן חוסם שליחה ישירה: החלק עובר דרך השרת
function chunk_(m) {
  if (!uriOk_(m.uri)) throw new Error('כתובת לא תקינה');
  const bytes = Utilities.base64Decode(m.b64), start = +m.start, end = start + bytes.length - 1;
  const r = UrlFetchApp.fetch(m.uri, { method: 'put', payload: bytes, contentType: 'application/octet-stream',
    headers: { 'Content-Range': 'bytes ' + start + '-' + end + '/' + m.total }, muteHttpExceptions: true });
  const c = r.getResponseCode();
  if (c === 308) { const h = r.getAllHeaders(), rg = h.Range || h.range; return { more: true, next: rg ? +String(rg).split('-')[1] + 1 : 0 }; } // כמה הדרייב באמת שמר
  if (c === 200 || c === 201) return { more: false, id: JSON.parse(r.getContentText()).id };
  throw new Error('העלאה נכשלה (' + c + ')');
}

// איפה ההעלאה עומדת (אחרי ניתוק): מאיזה בייט להמשיך, או מזהה הקובץ אם הסתיימה
function status_(m) {
  if (!uriOk_(m.uri)) throw new Error('כתובת לא תקינה');
  const r = UrlFetchApp.fetch(m.uri, { method: 'put', payload: '', headers: { 'Content-Range': 'bytes */' + m.total }, muteHttpExceptions: true });
  const c = r.getResponseCode();
  if (c === 200 || c === 201) return { done: true, id: JSON.parse(r.getContentText()).id };
  if (c === 308) { const h = r.getAllHeaders(), rg = h.Range || h.range; return { done: false, next: rg ? +String(rg).split('-')[1] + 1 : 0 }; }
  throw new Error('ההעלאה פגה (' + c + ')');
}

// להרצה ידנית פעם אחת מהעורך: מאשר את ההרשאות (דרייב + שליחה החוצה)
function authorize() {
  const dir = DriveApp.getFolderById(FOLDER_ID); UrlFetchApp.fetch('https://www.googleapis.com/discovery/v1/apis');
  DriveApp.getFileById(ScriptApp.getScriptId()).moveTo(DriveApp.getFolderById('1QAO-eA7t4Ax1fvEWF9g44TpPmAumsJpF')); // הסקריפט עצמו לתיקייה "קלוד", לא במסך הראשי של הדרייב
  Logger.log('OK: ' + dir.getName());
}

// ---------- הרשמה לגרסת הבודקים (עדן 25.12.2026) ----------
// כל נרשם מקבל תיקייה משלו בדרייב, משותפת למייל שלו כ"צופה": רואה ומוריד, לא מוחק, לא משנה ולא מעלה.
// הרשימה עצמה בקובץ פרטי בתיקייה "קלוד" (לא בתיקייה של הסרטונים), וליד עותק CSV לקריאה. בלי הרשאות חדשות: רק דרייב.
const CLAUDE_FOLDER = '1QAO-eA7t4Ax1fvEWF9g44TpPmAumsJpF', WAIT_FOLDER = '1qTu5bC9iGTQH4kYodHJInWd1fEZLLN14'; // WAIT = "מחכה לך" במוקד
const TERMS = '2026-12-25b', MIN_AGE = 12, ADULT = 18, MAX_REG_DAY = 40; // כל הרשמה שולחת מייל שיתוף, לכן יש תקרה יומית
const hash_ = (t) => Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, String(t)).map((b) => ((b + 256) % 256).toString(16).padStart(2, '0')).join('');

function sub_(parentId, name, key) { // תיקייה שנוצרת פעם אחת, והמזהה שלה נשמר
  const P = PropertiesService.getScriptProperties(), id = P.getProperty(key);
  if (id) return DriveApp.getFolderById(id);
  const f = DriveApp.getFolderById(parentId).createFolder(name); P.setProperty(key, f.getId()); return f;
}
function regLoad_() {
  const id = PropertiesService.getScriptProperties().getProperty('REG');
  return id ? JSON.parse(DriveApp.getFileById(id).getBlob().getDataAsString('UTF-8')) : { users: [] };
}
function regSave_(D) {
  const P = PropertiesService.getScriptProperties(), dir = sub_(CLAUDE_FOLDER, 'סופר מכות - נרשמים (פרטי)', 'REG_DIR');
  const put = (key, name, text, mime) => { const id = P.getProperty(key); if (id) DriveApp.getFileById(id).setContent(text); else P.setProperty(key, dir.createFile(name, text, mime).getId()); };
  put('REG', '_נרשמים.json', JSON.stringify(D, null, 1), 'application/json');
  const q = (v) => '"' + String(v == null ? '' : v).replace(/"/g, '""') + '"', t = (x) => (x ? Utilities.formatDate(new Date(x), 'Asia/Jerusalem', 'yyyy-MM-dd HH:mm') : '');
  const rows = D.users.map((u) => [u.id, u.first, u.last, u.age, u.weight, u.email, u.phone, u.device, t(u.at), u.terms, t(u.termsAt), u.shared ? 'כן' : 'לא', minor_(u) ? (u.parentAt ? t(u.parentAt) : 'חסר') : 'לא צריך', 'https://drive.google.com/drive/folders/' + u.folder, t(u.forgetAt)]);
  put('REG_CSV', 'נרשמים.csv', '\ufeff' + [['מזהה', 'שם פרטי', 'שם משפחה', 'גיל', 'משקל', 'מייל', 'טלפון', 'מכשיר', 'נרשם', 'גרסת תקנון', 'אישר תקנון', 'שותף', 'אישור הורה', 'תיקייה', 'ביקש מחיקה']].concat(rows).map((r) => r.map(q).join(',')).join('\n'), 'text/csv');
}
function userBy_(D, token) {
  const h = hash_(token), u = /^[0-9a-f]{64}$/.test(String(token)) && D.users.find((x) => x.tokens.indexOf(h) >= 0);
  if (!u) throw new Error('צריך להירשם מחדש');
  return u;
}
function locked_(f) { const l = LockService.getScriptLock(); l.waitLock(25000); try { return f(); } finally { l.releaseLock(); } }
const newToken_ = () => (Utilities.getUuid() + Utilities.getUuid()).replace(/-/g, '');

function clean_(m) { // כל מה שהגיע מהטופס, אחרי בדיקה. הדף ציבורי, אז לא סומכים על הבדיקה בטלפון
  const nm = (v) => String(v || '').replace(/[^\p{L}\p{M}'׳״" -]/gu, '').replace(/\s+/g, ' ').trim().slice(0, 30), n = (v) => Math.round(+v);
  let phone = String(m.phone || '').replace(/\D/g, ''); if (/^00/.test(phone)) phone = phone.slice(2); if (/^0\d{8,9}$/.test(phone)) phone = '972' + phone.slice(1);
  const o = { first: nm(m.first), last: nm(m.last), age: n(m.age), weight: n(m.weight), email: String(m.email || '').trim().toLowerCase().slice(0, 100), phone };
  if (o.first.length < 2 || o.last.length < 2) throw new Error('חסר שם פרטי או שם משפחה');
  if (!(o.age >= MIN_AGE && o.age <= 99)) throw new Error('האפליקציה פתוחה מגיל ' + MIN_AGE);
  if (!(o.weight >= 30 && o.weight <= 250)) throw new Error('המשקל לא נראה נכון');
  if (!/^[^\s@"',;<>]+@[^\s@"',;<>]+\.[a-z]{2,}$/.test(o.email)) throw new Error('המייל לא נראה נכון');
  if (!/^\d{9,15}$/.test(o.phone)) throw new Error('הטלפון לא נראה נכון');
  if (m.terms !== TERMS) throw new Error('התקנון התעדכן. לרענן את הדף ולאשר שוב');
  return o;
}
function share_(folderId, email) { // role reader = צפייה והורדה בלבד. המייל של גוגל יוצא פעם אחת
  const dir = DriveApp.getFolderById(folderId);
  if (dir.getOwner().getEmail().toLowerCase() === email) return true; // עדן עצמו: התיקייה כבר שלו
  const r = UrlFetchApp.fetch('https://www.googleapis.com/drive/v3/files/' + folderId + '/permissions?sendNotificationEmail=true&emailMessage=' + encodeURIComponent('זו התיקייה האישית שלך בסופר מכות. כל סט שמצולם באפליקציה נשמר כאן, ואפשר לראות ולהוריד הכול. נרשמת בטעות, או שזה לא המייל שלך? אפשר להתעלם.'), {
    method: 'post', contentType: 'application/json', headers: { Authorization: 'Bearer ' + ScriptApp.getOAuthToken() },
    payload: JSON.stringify({ role: 'reader', type: 'user', emailAddress: email }), muteHttpExceptions: true });
  if (r.getResponseCode() !== 200) console.log('share ' + r.getResponseCode() + ' ' + r.getContentText().slice(0, 300));
  return r.getResponseCode() === 200;
}
const minor_ = (u) => u.age < ADULT; // הגיל בזמן ההרשמה
const pub_ = (u, token) => ({ ok: true, uid: u.id, token: token, first: u.first, minor: minor_(u), parentOk: !!u.parentAt, owner: owner_(u), shared: u.shared, folder: 'https://drive.google.com/drive/folders/' + u.folder });

// ---------- ההערות של הבודקים, למסך של עדן (26.12.2026) ----------
// רק מי שהמזהה שלו ב-OWNERS (Script Properties, מופרד בפסיקים). לא בקוד, כי הריפו ציבורי
function owner_(u) { return String(PropertiesService.getScriptProperties().getProperty('OWNERS') || '').split(',').map((x) => x.trim()).indexOf(u.id) >= 0; }
function me_(m) { const u = userBy_(regLoad_(), m.token); return pub_(u, m.token); }
function dataDir_(u) { const it = DriveApp.getFolderById(u.folder).getFoldersByName('נתונים'); return it.hasNext() ? it.next() : null; }
function notes_(m) {
  const D = regLoad_(); if (!owner_(userBy_(D, m.token))) throw new Error('אין הרשאה');
  const out = [];
  D.users.forEach((u) => {
    let it; try { const d = dataDir_(u); if (!d) return; it = d.searchFiles("title contains 'note_'"); } catch (e) { console.log('notes ' + u.id + ' ' + e.message); return; } // תיקייה שנמחקה לא מפילה את השאר
    while (it.hasNext()) { const f = it.next(); if (/^note_.*\.json$/.test(f.getName())) out.push({ f: f, t: f.getDateCreated().getTime(), u: u }); }
  });
  out.sort((a, b) => b.t - a.t);
  return { ok: true, total: out.length, notes: out.slice(0, 40).map((x) => {
    let j = {}; try { j = JSON.parse(x.f.getBlob().getDataAsString('UTF-8')); } catch (e) { j = { note: '(הקובץ לא נקרא)' }; }
    return { id: x.f.getId(), who: x.u.first + ' ' + x.u.last, t: x.t, set: String(j.set || '').slice(0, 80), note: String(j.note || '').slice(0, 2000), phone: String(j.phone || ''), app: String(j.app || ''), audio: !!(j.audio && j.audio.b64), folder: 'https://drive.google.com/drive/folders/' + x.u.folder };
  }) };
}
function noteAudio_(m) {
  const D = regLoad_(); if (!owner_(userBy_(D, m.token))) throw new Error('אין הרשאה');
  const f = DriveApp.getFileById(String(m.id)), ps = f.getParents(), dir = ps.hasNext() ? ps.next().getId() : '';
  if (!/^note_.*\.json$/.test(f.getName()) || !D.users.some((u) => { try { const d = dataDir_(u); return d && d.getId() === dir; } catch (e) { return false; } })) throw new Error('לא נמצא'); // רק הערות של נרשמים, לא קובץ אחר בדרייב
  const j = JSON.parse(f.getBlob().getDataAsString('UTF-8')); if (!j.audio) throw new Error('אין הקלטה');
  return { ok: true, type: String(j.audio.type || 'audio/mp4'), b64: String(j.audio.b64) };
}

// ---------- הגלריה (עדן 28.12.2026): רק שמות, גדלים ומזהים. הצפייה עצמה בדרייב, עם ההרשאות של הדרייב ----------
// כל אחד רואה את התיקייה שלו. OWNERS רואים גם את התיקייה הראשית, שאליה המאסטר מעלה. אף אחד לא רואה כאן תיקייה של מישהו אחר
function gallery_(m) {
  const u = userBy_(regLoad_(), m.token), data = dataDir_(u), dirs = [u.folder].concat(data ? [data.getId()] : [], owner_(u) ? [FOLDER_ID] : []), files = [];
  const q = '(' + dirs.map((d) => "'" + d + "' in parents").join(' or ') + ") and trashed = false and (mimeType contains 'video/' or mimeType = 'application/json')";
  let page = '';
  for (let i = 0; i < 10; i++) { // עד 10,000 קבצים
    const r = UrlFetchApp.fetch('https://www.googleapis.com/drive/v3/files?pageSize=1000&orderBy=createdTime%20desc&fields=nextPageToken,files(id,name,size,createdTime)&q=' + encodeURIComponent(q) + (page ? '&pageToken=' + encodeURIComponent(page) : ''), { headers: { Authorization: 'Bearer ' + ScriptApp.getOAuthToken() }, muteHttpExceptions: true });
    if (r.getResponseCode() !== 200) throw new Error('הדרייב לא ענה (' + r.getResponseCode() + ')');
    const j = JSON.parse(r.getContentText()); j.files.forEach((f) => { if (!/^(labels|note)_/.test(f.name)) files.push([f.id, f.name, +f.size || 0, Date.parse(f.createdTime)]); });
    page = j.nextPageToken; if (!page) break;
  }
  return { ok: true, files: files };
}

// כניסה של בעלים ממכשיר חדש: קוד ל-10 דקות, שנכתב לקובץ בתיקייה הפרטית בדרייב. מי שלא נכנס לדרייב לא רואה אותו. 5 ניסיונות לכל קוד
function ownerCode_(u, code) {
  const P = PropertiesService.getScriptProperties(), key = 'CODE_' + u.id, now = Date.now(); let c = JSON.parse(P.getProperty(key) || 'null'); if (c && now > c.until) c = null;
  if (c && code && c.left > 0) {
    if (hash_(String(code).replace(/\D/g, '')) === c.h) { P.deleteProperty(key); return; }
    c.left--; P.setProperty(key, JSON.stringify(c)); throw new Error('הקוד לא נכון');
  }
  if (c && c.left <= 0) throw new Error('יותר מדי ניסיונות. לנסות שוב בעוד 10 דקות');
  if (!c) {
    const n = String(parseInt(Utilities.getUuid().replace(/-/g, '').slice(0, 12), 16) % 1000000).padStart(6, '0'), dir = sub_(CLAUDE_FOLDER, 'סופר מכות - נרשמים (פרטי)', 'REG_DIR'), text = 'הקוד לכניסה לסופר מכות: ' + n + '\nתקף ל-10 דקות. לא ניסית להיכנס? לא לתת אותו לאף אחד.', id = P.getProperty('CODE_FILE');
    if (id) DriveApp.getFileById(id).setContent(text); else P.setProperty('CODE_FILE', dir.createFile('קוד כניסה לסופר מכות.txt', text, 'text/plain').getId());
    P.setProperty(key, JSON.stringify({ h: hash_(n), until: now + 600000, left: 5 }));
  }
  throw new Error('כדי להיכנס לחשבון הזה צריך קוד');
}

function register_(m) {
  const o = clean_(m), device = String(m.device || '').replace(/[^a-z]/g, '').slice(0, 10);
  return locked_(() => {
    const D = regLoad_(), now = Date.now(), token = newToken_();
    let u = D.users.find((x) => x.email === o.email);
    if (u) { // נרשם שוב, למשל מטלפון אחר: אותה תיקייה. רק אם גם הטלפון זהה, כדי שמי שיודע מייל של מישהו לא ייכנס בשמו
      if (u.phone !== o.phone) throw new Error('המייל הזה כבר רשום עם מספר טלפון אחר');
      if (owner_(u)) ownerCode_(u, m.code); // הבעלים רואה את כולם, ומייל וטלפון של עסק הם פומביים
      Object.assign(u, { terms: TERMS, termsAt: now, device }); u.tokens = u.tokens.concat(hash_(token)).slice(-5);
      if (!u.shared) u.shared = share_(u.folder, u.email);
      regSave_(D); return pub_(u, token);
    }
    const P = PropertiesService.getScriptProperties(), day = Utilities.formatDate(new Date(), 'Asia/Jerusalem', 'yyyy-MM-dd'), used = P.getProperty('regDay') === day ? +P.getProperty('regN') : 0;
    if (used >= MAX_REG_DAY) throw new Error('נרשמו היום הרבה אנשים. לנסות שוב מחר');
    P.setProperties({ regDay: day, regN: String(used + 1) });
    const id = Utilities.getUuid().slice(0, 8), dir = sub_(FOLDER_ID, 'בודקים', 'TESTERS_DIR').createFolder(o.first + ' ' + o.last + ' · ' + id.slice(0, 4));
    u = Object.assign({ id }, o, { device, at: now, terms: TERMS, termsAt: now, folder: dir.getId(), shared: false, tokens: [hash_(token)] });
    D.users.push(u); regSave_(D); // נשמר לפני השיתוף: אם השיתוף נופל, הרשמה חוזרת מנסה רק אותו
    u.shared = share_(u.folder, u.email); if (u.shared) regSave_(D);
    return pub_(u, token);
  });
}
function accept_(m) { // תקנון חדש, או כניסה חוזרת: אישור למי שכבר רשום
  if (m.terms !== TERMS) throw new Error('התקנון התעדכן. לרענן את הדף ולאשר שוב');
  return locked_(() => { const D = regLoad_(), u = userBy_(D, m.token); u.terms = TERMS; u.termsAt = Date.now(); regSave_(D); return pub_(u, m.token); });
}
function forget_(m) { // בקשת מחיקה: לא מוחקים לבד, עדן מקבל פריט ב"מחכה לך"
  return locked_(() => {
    const D = regLoad_(), u = userBy_(D, m.token), now = Date.now(); if (u.forgetAt) return { ok: true };
    wait_(u.first + ' ' + u.last + ' ביקש/ה למחוק את הסרטונים והפרטים', 'https://drive.google.com/drive/folders/' + u.folder, 'בקשת מחיקה · ' + u.id, '1. לפתוח את התיקייה ולמחוק אותה 2. לכתוב לקלוד "תמחק את הפרטים של הנרשם"', 'התחייבנו בתקנון: עד 30 יום');
    u.forgetAt = now; regSave_(D); return { ok: true };
  });
}
function wait_(what, link, task, how, when) { // פריט ב"מחכה לך" של המוקד
  const now = Date.now(), it = { id: Utilities.getUuid().slice(0, 8), what: '🥊 סופר מכות: ' + what, link: link, local: false, task: 'סופר מכות: ' + task, how: how, when: when, cond: 'טלפון או מחשב', session: '', conversation: 'סופר מכות', computer: 'שרת האפליקציה', status: 'open', note: '', created: now, seen: false, updated: now };
  DriveApp.getFolderById(WAIT_FOLDER).createFile(it.id + '.json', JSON.stringify(it, null, 1), 'application/json');
}
function parent_(m) { // אישור הורה בכתב. נשמר בתיקייה פרטית, לא בתיקייה המשותפת. פותח את האימון מיד, ועדן מקבל אותו לבדיקה
  const mime = String(m.mime || ''), ext = { 'image/jpeg': 'jpg', 'image/png': 'png', 'application/pdf': 'pdf' }[mime]; if (!ext) throw new Error('סוג קובץ לא נתמך. תמונה או PDF');
  const b64 = String(m.b64 || ''); if (b64.length < 2000) throw new Error('הקובץ ריק'); if (b64.length > 9e6) throw new Error('הקובץ גדול מדי');
  return locked_(() => {
    const D = regLoad_(), u = userBy_(D, m.token); if (!minor_(u)) return pub_(u, m.token);
    if ((u.parentN || 0) >= 5) throw new Error('הועלו כבר כמה אישורים. לכתוב לעדן');
    const f = sub_(sub_(CLAUDE_FOLDER, 'סופר מכות - נרשמים (פרטי)', 'REG_DIR').getId(), 'אישורי הורים', 'PARENTS_DIR').createFile(Utilities.newBlob(Utilities.base64Decode(b64), mime, u.first + ' ' + u.last + ' · ' + u.id + '.' + ext));
    u.parentAt = Date.now(); u.parentFile = f.getId(); u.parentN = (u.parentN || 0) + 1; regSave_(D);
    wait_('אישור הורה של ' + u.first + ' ' + u.last + ' (גיל ' + u.age + '). לוודא שזה באמת אישור חתום', 'https://drive.google.com/file/d/' + f.getId() + '/view', 'אישור הורה · ' + u.id, '1. לפתוח את הקובץ ולבדוק שיש שם הורה, טלפון וחתימה 2. לא תקין: לכתוב לקלוד "לבטל את אישור ההורה של ' + u.first + '"', 'כשנוח, המתאמן כבר יכול להתחיל');
    return pub_(u, m.token);
  });
}
