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
  const lock = LockService.getScriptLock(); lock.waitLock(10000); // בקשות במקביל לא עוקפות את המגבלה
  try {
    const props = PropertiesService.getScriptProperties(), day = Utilities.formatDate(new Date(), 'Asia/Bangkok', 'yyyy-MM-dd');
    const used = props.getProperty('day') === day ? +props.getProperty('bytes') : 0;
    if (used + size > MAX_DAY_BYTES) throw new Error('הגענו למגבלת ההעלאות היומית');
    props.setProperties({ day, bytes: String(used + size) });
  } finally { lock.releaseLock(); }
  const headers = { Authorization: 'Bearer ' + ScriptApp.getOAuthToken(), 'X-Upload-Content-Type': mime, 'X-Upload-Content-Length': String(size) };
  if (m.origin && /^https:\/\/[a-z0-9.-]+$/.test(m.origin)) headers.Origin = m.origin; // בלי זה הדפדפן חוסם שליחה ישירה
  const r = UrlFetchApp.fetch('https://www.googleapis.com/upload/drive/v3/files?uploadType=resumable&fields=id,size', {
    method: 'post', contentType: 'application/json; charset=UTF-8', headers,
    payload: JSON.stringify({ name, parents: [FOLDER_ID] }), muteHttpExceptions: true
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
