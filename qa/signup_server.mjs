// בדיקת ההרשמה בשרת (server/Code.gs) מול דרייב מדומה: node qa/signup_server.mjs
import fs from "node:fs"; import vm from "node:vm"; import crypto from "node:crypto"; import assert from "node:assert";
const files = {}, props = {}, perms = []; let n = 0, shareCode = 200;
const mk = (o) => { const id = "f" + ++n; files[id] = { id, ...o }; return wrap(id); };
const wrap = (id) => ({ getId: () => id, createFolder: (name) => mk({ name, parent: id, dir: 1 }), createFile: (name, text) => mk(name.blob ? { name: name.name, parent: id } : { name, text, parent: id }), getFoldersByName: (nm) => { const f = Object.values(files).filter((x) => x.parent === id && x.name === nm); return { hasNext: () => f.length > 0, next: () => wrap(f.shift().id) }; }, searchFiles: () => { const f = Object.values(files).filter((x) => x.parent === id && /note_/.test(x.name)); return { hasNext: () => f.length > 0, next: () => wrap(f.shift().id) }; }, getName: () => files[id].name, getDateCreated: () => new Date(1e12 + +id.slice(1)), getParents: () => { let p = files[id]?.parent; return { hasNext: () => !!p, next: () => { const q = p; p = null; return wrap(q); } }; }, setContent: (t) => { files[id].text = t; }, getBlob: () => ({ getDataAsString: () => files[id].text }), getOwner: () => ({ getEmail: () => "Owner@x.com" }) });
const ctx = { console: { log() {} }, JSON, Date, Math, Object, String, encodeURIComponent,
  DriveApp: { getFolderById: wrap, getFileById: wrap }, LockService: { getScriptLock: () => ({ waitLock() {}, releaseLock() {} }) }, ScriptApp: { getOAuthToken: () => "t" },
  PropertiesService: { getScriptProperties: () => ({ getProperty: (k) => props[k] ?? null, setProperty: (k, v) => { props[k] = v; }, deleteProperty: (k) => { delete props[k]; }, setProperties: (o) => Object.assign(props, o) }) },
  ContentService: { MimeType: {}, createTextOutput: (t) => ({ setMimeType: () => JSON.parse(t) }) },
  Utilities: { getUuid: () => crypto.randomUUID(), DigestAlgorithm: {}, computeDigest: (_, t) => [...crypto.createHash("sha256").update(t).digest()].map((b) => (b > 127 ? b - 256 : b)), formatDate: (d) => d.toISOString().slice(0, 10), base64Decode: (x) => x, newBlob: (b, m, name) => ({ blob: 1, name }) },
  UrlFetchApp: { fetch: (u, o) => { if (/permissions/.test(u)) { perms.push([u, JSON.parse(o.payload)]); return { getResponseCode: () => shareCode, getContentText: () => "" }; } files.last = JSON.parse(o.payload); return { getResponseCode: () => 200, getAllHeaders: () => ({ Location: "https://up" }) }; } } };
vm.runInNewContext(fs.readFileSync(new URL("../server/Code.gs", import.meta.url), "utf8") + ";this.doPost=doPost", ctx);
const post = (m) => ctx.doPost({ postData: { contents: JSON.stringify(m) } });
const A = { action: "register", first: "דנה", last: "כהן", age: 30, weight: 60, email: " Dana@Gmail.com ", phone: "050-1234567", terms: "2026-12-25b", device: "android" };
const up = { action: "start", name: "jab.json", mime: "application/json", size: 10 };
const a = post(A); assert(a.ok && a.shared && a.token.length === 64);
assert.equal(perms.length, 1); assert.deepEqual(perms[0][1], { role: "reader", type: "user", emailAddress: "dana@gmail.com" }); // צפייה בלבד
assert(post({ ...up, token: a.token, app: "v4" }).uri); const D1 = files.last.parents[0]; assert.equal(files[D1].name, "נתונים"); assert.equal(files[D1].parent, a.folder.split("/").pop()); post({ ...up, token: a.token, app: "v4" }); assert.equal(files.last.parents[0], D1); post({ ...up, name: "a.mp4", mime: "video/mp4", token: a.token, app: "v4" }); assert.equal(files.last.parents[0], a.folder.split("/").pop()); // לתיקייה שלו
assert(post(up).uri); assert.equal(files.last.parents[0], "1i28At7V3dPqpBn-wJ1QcmP6BPyOqtJaO"); // v3 כמו תמיד
assert(post({ ...up, app: "v4" }).error); assert(post({ ...up, token: "x" }).error); assert(post({ ...up, token: "0".repeat(64) }).error);
const b = post({ ...A, phone: "+972 50 123 4567" }); assert(b.ok && b.folder === a.folder && b.token !== a.token); assert.equal(perms.length, 1); // מכשיר שני: אותה תיקייה, בלי מייל נוסף
assert(post({ ...up, token: a.token }).uri); assert(post({ ...A, phone: "0509999999" }).error);
for (const bad of [{ age: 11 }, { age: "" }, { weight: 5 }, { email: "a@b" }, { phone: "12" }, { first: "" }, { last: "=1" }, { terms: "old" }]) assert(post({ ...A, email: "z@z.com", ...bad }).error, JSON.stringify(bad));
shareCode = 400; const c = post({ ...A, email: "c@c.com" }); assert(c.ok && !c.shared); shareCode = 200; assert(post({ ...A, email: "c@c.com" }).shared); // שיתוף שנפל: ניסיון חוזר
const k = perms.length; assert(post({ ...A, email: "owner@x.com" }).shared); assert.equal(perms.length, k); // בעל הדרייב: בלי שיתוף
assert(post({ action: "accept", token: a.token, terms: "2026-12-25b" }).ok); assert(post({ action: "forget", token: a.token }).ok); assert(post({ action: "forget", token: a.token }).ok);
assert.equal(Object.values(files).filter((f) => f.parent === "1qTu5bC9iGTQH4kYodHJInWd1fEZLLN14").length, 1);
assert(!files[props.REG].text.includes(a.token)); assert(files[props.REG_CSV].text.includes("dana@gmail.com"));
const kid = post({ ...A, age: 14, email: "kid@c.com" }); assert(kid.ok && kid.minor && !kid.parentOk && !a.minor); assert.equal(post({ ...up, token: kid.token, app: "v4" }).error, "חסר אישור הורה");
assert(post({ action: "parent", token: kid.token, mime: "text/html", b64: "x".repeat(3000) }).error); assert(post({ action: "parent", token: kid.token, mime: "image/jpeg", b64: "" }).error); assert(post({ action: "parent", token: "0".repeat(64), mime: "image/jpeg", b64: "x".repeat(3000) }).error);
assert(post({ action: "parent", token: kid.token, mime: "image/jpeg", b64: "x".repeat(3000) }).parentOk); assert(post({ ...up, token: kid.token, app: "v4" }).uri);
const pf = Object.values(files).find((f) => /kid|דנה.*jpg/.test(f.name)); assert.equal(files[pf.parent].name, "אישורי הורים"); assert.notEqual(pf.parent, kid.folder.split("/").pop());
{ // כניסה של בעלים ממכשיר חדש: רק עם קוד מהדרייב. מייל וטלפון לבד לא מספיקים
  const B = { ...A, email: "own2@x.com" }, o = post(B); assert(o.ok); const was = props.OWNERS; props.OWNERS = o.uid; const code = () => /: (\d{6})/.exec(files[props["CODE_FILE_" + o.uid]].text)[1];
  assert(/צריך קוד/.test(post(B).error)); const c1 = code(); assert(/צריך קוד/.test(post(B).error)); assert.equal(code(), c1); assert(/לא נכון/.test(post({ ...B, code: c1 === "111111" ? "222222" : "111111" }).error));
  const again = post({ ...B, code: c1 }); assert(again.ok && again.owner && again.token !== o.token); assert(/צריך קוד/.test(post({ ...B, code: c1 }).error)); // חד-פעמי
  const c2 = code(), no = c2 === "111111" ? "222222" : "111111"; for (let i = 0; i < 5; i++) post({ ...B, code: no }); assert(/יותר מדי/.test(post({ ...B, code: c2 }).error)); props.OWNERS = was;
}
{ // הגלריה: כל אחד רק התיקייה שלו, הבעלים גם הראשית, ובלי מפתח כלום
  const real = ctx.UrlFetchApp.fetch; let q = "", page = 0; ctx.UrlFetchApp.fetch = (u, o) => { if (!/drive\/v3\/files\?pageSize/.test(u)) return real(u, o); q = decodeURIComponent(u.split("&q=")[1].split("&pageToken")[0]); const second = /pageToken=n2/.test(u); page++;
    return { getResponseCode: () => 200, getContentText: () => JSON.stringify(second ? { files: [{ id: "v2", name: "coach_12-28_103002.mp4", size: "20", createdTime: "2026-12-28T04:00:00Z" }] } : { nextPageToken: "n2", files: [{ id: "v1", name: "jab_12-28_103001.mp4", size: "10", createdTime: "2026-12-28T03:00:00Z" }, { id: "n", name: "note_1.json", size: "5", createdTime: "2026-12-28T03:00:00Z" }] }) }; };
  assert(post({ action: "gallery" }).error); assert(post({ action: "gallery", token: "0".repeat(64) }).error); assert.equal(page, 0);
  const g = post({ action: "gallery", token: a.token }); assert.deepEqual(JSON.parse(JSON.stringify(g.files)), [["v1", "jab_12-28_103001.mp4", 10, Date.parse("2026-12-28T03:00:00Z")], ["v2", "coach_12-28_103002.mp4", 20, Date.parse("2026-12-28T04:00:00Z")]]);
  const own = a.folder.split("/").pop(); assert(q.includes(`'${own}'`) && !q.includes("1i28At7V3dPqpBn") && !q.includes(kid.folder.split("/").pop()));
  const o = post({ ...A, email: "gal@x.com" }); props.OWNERS = o.uid; post({ action: "gallery", token: o.token }); assert(q.includes("1i28At7V3dPqpBn") && !q.includes(`'${own}'`)); ctx.UrlFetchApp.fetch = real;
}
{ // מסך ההערות: רק לבעלים, ורק קבצים של נרשמים
  const nt = (tok, note, audio) => { post({ ...up, token: tok, app: "v4" }); const dir = files.last.parents[0], id = "f" + ++n; files[id] = { id, name: `note_${n}.json`, parent: dir, text: JSON.stringify({ note, set: "סט", audio }) }; return id; };
  const n1 = nt(a.token, "ראשונה"), n2 = nt(b.token, "שנייה", { type: "audio/mp4", b64: "QUJD" });
  assert(post({ action: "notes", token: a.token }).error); assert(post({ action: "noteAudio", token: a.token, id: n2 }).error); assert(!post({ action: "me", token: a.token }).owner);
  const o = post({ ...A, email: "boss@x.com" }); props.OWNERS = `zz, ${o.uid}`; assert(post({ action: "me", token: o.token }).owner && !post({ action: "me", token: a.token }).owner);
  const L = post({ action: "notes", token: o.token }); assert.deepEqual([...L.notes.map((x) => x.note)], ["שנייה", "ראשונה"]); assert(L.notes[0].audio && !L.notes[1].audio && L.notes[0].who === "דנה כהן" && !JSON.stringify(L).includes("QUJD") && !JSON.stringify(L).includes("dana@"));
  assert.equal(post({ action: "noteAudio", token: o.token, id: n2 }).b64, "QUJD"); assert(post({ action: "noteAudio", token: o.token, id: n1 }).error); assert(post({ action: "noteAudio", token: o.token, id: props.REG }).error); assert(post({ action: "notes", token: "0".repeat(64) }).error);
}
for (let i = 0; i < 60; i++) post({ ...A, email: `u${i}@c.com` }); assert(post({ ...A, email: "last@c.com" }).error); assert.equal(+props.regN, 40);
console.log("✓ הרשמה, שיתוף לצפייה, תיקייה אישית, v3 ללא שינוי");
