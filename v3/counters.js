// מנוע הספירה של סופר מכות. אותו קוד רץ באפליקציה ובכלי ההשוואה (qa/replay.mjs).
// שתי שיטות:
//   RuleCounter: גרסה 2, חוק ידני לג'ב (זווית מרפק + הושטה + יציאה מהירה מהגארד).
//   KnnCounter: השיטה של Google ML Kit (סיווג תנוחות k-NN + החלקה + ספי כניסה/יציאה),
//               עם דוגמאות שנלמדות מהמשתמש עצמו (Calibrator). מכה חדשה = דוגמאות חדשות, בלי קוד חדש.
// מקור השיטה: ML Kit pose classification (Apache-2.0), דרך github.com/giaongo/RepDetect.

// MediaPipe: 0 אף, 11/12 כתפיים, 13/14 מרפקים, 15/16 שורשי כף יד, 23/24 מותניים, 25/26 ברכיים, 27/28 קרסוליים (שמאל/ימין של האדם)
export const ARM = { L: [11, 13, 15], R: [12, 14, 16] };

// ---------- גיאומטריה ----------
const sub = (a, b) => [a.x - b.x, a.y - b.y, a.z - b.z];
const len = (v) => Math.hypot(v[0], v[1], v[2]);
const dist = (a, b) => len(sub(a, b));
const P = (lm, i, W, H) => ({ x: lm[i].x * W, y: lm[i].y * H });
const mid = (a, b) => ({ x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 });
const d2 = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
export const yawOf = (w) => (Math.atan2(w[24].z - w[23].z, w[23].x - w[24].x) * 180) / Math.PI; // 0 = פנים למצלמה
export const vis = (lm, i) => lm[i].visibility ?? 1;

// בודק שרואים בן אדם שלם: כתפיים + מותניים (חובה), ברכיים + קרסוליים, ושהוא לא רחוק/קרוב מדי
export function bodyCheck(lm, W, H) {
  if (!lm || ![11, 12, 23, 24].every((i) => vis(lm, i) > 0.6)) return { core: false, ok: false, why: "none" };
  const sh = mid(P(lm, 11, W, H), P(lm, 12, W, H)), hip = mid(P(lm, 23, W, H), P(lm, 24, W, H));
  const torso = d2(sh, hip);
  const r = { core: true, ok: false, torso, hip };
  if (lm[0].y < 0.01) return { ...r, why: "close" };
  if (![25, 26, 27, 28].every((i) => vis(lm, i) > 0.5 && lm[i].y < 0.99)) return { ...r, why: "legs" };
  // גוף אמיתי: כתפיים מעל מותניים מעל ברכיים מעל קרסוליים, ואורך הרגליים הגיוני ביחס לגו
  const knee = mid(P(lm, 25, W, H), P(lm, 26, W, H)), ank = mid(P(lm, 27, W, H), P(lm, 28, W, H));
  const legRatio = (d2(hip, knee) + d2(knee, ank)) / (torso || 1);
  if (!(sh.y < hip.y && hip.y < knee.y && knee.y < ank.y) || legRatio < 1.0 || legRatio > 2.8) return { ...r, why: "none" };
  const footY = Math.max(lm[27].y, lm[28].y); // הרגל שעל הרצפה (גם בבעיטה)
  r.h = (footY - lm[0].y) * H / (torso || 1); // גובה ביחס לגו: עומד בערך 3, יושב פחות
  if (footY - lm[0].y < 0.4) return { ...r, why: "far" };
  return { ...r, ok: true, why: "" };
}
// ---------- מי המתאמן: מעקב כשיש כמה אנשים בפריים ----------
// 20.12: אישה שישבה קרוב למצלמה גנבה את הזיהוי באמצע סט. הנעילה = מיקום המותניים, גודל הגו, וגובה ביחס לגו
// (h, לפי הרגל שעל הרצפה: המתאמן עומד בערך 2.8, היא ישבה 2.2–2.6). מתעדכנת לאט כשהוא זז.
function lockMatch(lock, b) { // ציון דמיון (נמוך = דומה), או Infinity כשזה לא אותו אדם
  const d = d2(b.hip, lock.hip) / lock.torso, size = b.torso / lock.torso;
  if (size < 0.6 || size > 1.6) return Infinity;
  if (lock.h && b.h && d > 0.5) { const r = b.h / lock.h; if (d > 1.2 || r < 0.9 || r > 1.15) return Infinity; } // ממש באותו מקום: מקבלים גם כשהוא מתכופף
  else if (d > (lock.h ? 0.6 : 1.2)) return Infinity; // הרגליים לא נראות: מקבלים רק אם ממש באותו מקום
  return d + Math.abs(Math.log(size));
}
const standScore = (b) => (b.ok ? 0 : 1000) - b.torso; // לפני הנעילה: מי שכל הגוף שלו בפריים, והכי גדול
export class Tracker {
  constructor() { this.lock = null; this.lostSince = null; this.foreignSince = null; this.multi = false; this.cands = []; }
  lockOn(b) { this.lock = { hip: b.hip, torso: b.torso, h: b.h || 0 }; this.lostSince = null; }
  // lms = כל האנשים שזוהו בפריים. locked = false לפני הנעילה. מחזיר { i: מי מהם, b: bodyCheck שלו, same: האם זה מי שננעל }
  update(lms, W, H, now, locked = true) {
    const cs = this.cands = (lms || []).map((lm) => bodyCheck(lm, W, H));
    if (cs.length > 1) this.multi = true;
    const best = (score) => { let i = -1, v = Infinity; cs.forEach((c, k) => { const x = c.core ? score(c) : Infinity; if (x < v) { v = x; i = k; } }); return i; };
    const lock = locked && this.lock;
    if (!lock) { const i = Math.max(0, best(standScore)); return { i, b: cs[i] || bodyCheck(null), same: true }; }
    const i = best((c) => lockMatch(lock, c));
    if (i >= 0) { // מצאנו אותו: הנעילה עוקבת אחריו לאט
      const b = cs[i];
      lock.hip = { x: lock.hip.x * 0.8 + b.hip.x * 0.2, y: lock.hip.y * 0.8 + b.hip.y * 0.2 };
      lock.torso = lock.torso * 0.95 + b.torso * 0.05;
      if (b.h) lock.h = lock.h ? lock.h * 0.95 + b.h * 0.05 : b.h;
      this.lostSince = this.foreignSince = null;
      return { i, b, same: true };
    }
    // הוא לא בפריים הזה. אחרי שנייה וחצי (למשל נכנס מאחורי מישהו): ננעלים מחדש על מי שעומד במלואו, לא על מי שיושב
    this.lostSince ??= now;
    const j = best(standScore), o = cs[j];
    this.foreignSince = o ? this.foreignSince ?? now : null;
    if (o?.ok && now - this.lostSince > 1500 && (!lock.h || o.h >= 0.9 * lock.h)) { this.lockOn(o); return { i: j, b: o, same: true }; }
    return { i: Math.max(j, 0), b: o || bodyCheck(null), same: false };
  }
}
export const guardArm = (lm, wi, torso, W, H) => d2(P(lm, wi, W, H), P(lm, 0, W, H)) < 0.9 * torso; // יד ליד הפנים
// 24.12 (עדן, עמידה ב-90°): יד שלא רואים אינה "יד למטה". true רק כשיד גלויה באמת נמוכה: יותר מ-0.35 גו מתחת לכתף שלה
export const handLow = (lm, torso, H) => [[11, 15], [12, 16]].some(([s, w]) => vis(lm, w) > 0.6 && (lm[w].y - lm[s].y) * H > 0.35 * torso);
// גארד כשיד אחת מוסתרת: הגלויה ליד הפנים, והשנייה לא נראית
export const guardSeen = (lm, torso, W, H) => { const L = vis(lm, 15) > 0.4, R = vis(lm, 16) > 0.4; return (L || R) && (!L || guardArm(lm, 15, torso, W, H)) && (!R || guardArm(lm, 16, torso, W, H)); };
export const inGuard = (lm, torso, W, H) => guardArm(lm, 15, torso, W, H) && guardArm(lm, 16, torso, W, H);

// ---------- שיטה ישנה: חוק ידני (גרסה 2) ----------
// ext/ret = זווית מרפק (מעלות), reach = מרחק כתף-שורש כף יד / אורך היד,
// win = כמה זמן (מ"ש) מותר מהרגע שהיד יצאה מהגארד ועד שהיא מתיישרת. נפנוף איטי לא נספר.
export const SENS = {
  low:  { ext: 158, ret: 115, reach: .90, win: 450 },
  mid:  { ext: 148, ret: 110, reach: .86, win: 600 },
  high: { ext: 138, ret: 105, reach: .82, win: 800 },
};
export function armMetrics(world, ids) {
  const [s, e, w] = ids.map((i) => world[i]);
  const u = sub(s, e), v = sub(w, e);
  const cos = (u[0] * v[0] + u[1] * v[1] + u[2] * v[2]) / (len(u) * len(v) || 1);
  const angle = (Math.acos(Math.max(-1, Math.min(1, cos))) * 180) / Math.PI;
  const l = dist(s, e) + dist(e, w);
  return { angle, reach: dist(s, w) / (l || 1), len: l };
}
export class RuleCounter {
  constructor(arm, sens) { this.arm = arm; this.th = SENS[sens]; this.state = "guard"; this.angleS = null; this.guardAt = 0; this.lastCount = -1e9; }
  start(now) { this.guardAt = now; this.state = "guard"; }
  // armInGuard: שורש כף היד של היד הנספרת ליד הפנים. מחזיר true כשנספרה מכה.
  update(world, armInGuard, now) {
    const m = armMetrics(world, this.arm), th = this.th;
    this.angleS = this.angleS == null ? m.angle : this.angleS * 0.4 + m.angle * 0.6;
    this.reach = m.reach;
    if (armInGuard) this.guardAt = now;
    let hit = false;
    if (this.state === "guard") {
      if (this.angleS >= th.ext && m.reach >= th.reach && now - this.guardAt < th.win && now - this.lastCount > 180) {
        this.state = "out"; this.lastCount = now; hit = true;
      }
    } else if (this.angleS <= th.ret || armInGuard) this.state = "guard";
    return hit;
  }
  logRow() { return [Math.round(this.angleS), +this.reach.toFixed(3)]; }
}

// ---------- גרסה 4: מכה ישרה (ג'ב / קרוס) לפי רפרנס קבוע, בלי כיול (עדן 21.12.2026) ----------
// היד נמדדת ביחס לגוף עצמו: כמה רחוק שורש כף היד מהכתף ביחס לאורך היד, וזווית המרפק. לכן לא משנה מאיזו זווית המצלמה רואה.
// מכה = היד מתיישרת (לפחות 85% מאורכה, עלייה של 20% לפחות) וחוזרת. נפסלת אם המרפק לא ישר, אם היד נופלת לצד הגוף, או אם רגל באוויר (בעיטה, ברך).
// נבדק 21.12 על 5 סטים (2 אנשים, 3 מקומות) מול ספירה ידנית מהסרטון: 97-98% מהמכות נתפסו, 94-96% מהספירות נכונות. שיטה 3 תפסה 57%.
// 24.12: lift 0.2 → 0.4. מ-45° ומהצד צעד קטן או עקב מורם נראו כמו בעיטה, וג׳בים מלאים נפסלו (4/14 → 10/14 בריצת הזוויות השנייה, בסטים הקודמים 134 → 136 מתוך 141)
export const STRAIGHT = { top: 0.85, rise: 0.2, fall: 0.2, ang: 140, drop: 0.9, lift: 0.4, liftWin: 330, gap: 250, reset: 500 };
export class StraightCounter {
  constructor(arm, opts = {}) { this.arm = arm; this.o = { ...STRAIGHT, ...opts }; this.lastCount = -1e9; this.reach = 0; this.angleS = 0; this.th = { ext: this.o.ang }; this.lt = []; this.lv = []; this.start(0); } // th, reach, angleS: לתצוגה ולקובץ הנתונים
  start(now) { this.lo = Infinity; this.pk = null; this.lastT = now; }
  get state() { return this.pk ? "out" : "guard"; }
  // legs = הקרסוליים נראים. כשהרגליים מחוץ לפריים, MediaPipe מנחש אותן ואין לסמוך עליהן לבדיקת בעיטה
  update(world, now, legs = true) {
    const o = this.o, [s, , w] = this.arm, m = armMetrics(world, this.arm);
    const armLen = m.len || 1, r = m.reach, drop = (world[w].y - world[s].y) / armLen;
    const lift = legs ? Math.abs(world[27].y - world[28].y) / (dist(world[23], world[27]) || 1) : 0;
    if (now - this.lastT > o.reset) this.start(now); // לא ראינו את היד חצי שנייה: מתחילים מחדש
    this.lastT = now; this.reach = r; this.angleS = m.angle;
    this.lt.push(now); this.lv.push(lift); // גובה הרגל בשנייה האחרונה (בעיטה, ברך)
    while (now - this.lt[0] > 3 * o.liftWin) { this.lt.shift(); this.lv.shift(); }
    const cur = { r, ang: m.angle, drop, t: now };
    if (!this.pk) {
      this.lo = Math.min(this.lo, r);
      if (r >= o.top && r - this.lo >= o.rise) this.pk = cur;
      return false;
    }
    if (r > this.pk.r) { this.pk = cur; return false; } // עוד מתיישרת
    if (this.pk.r - r < o.fall) return false;
    const pk = this.pk; this.pk = null; this.lo = r; // חזרה: מחליטים על השיא
    let liftMax = 0; for (let i = 0; i < this.lt.length; i++) if (this.lt[i] >= pk.t - o.liftWin) liftMax = Math.max(liftMax, this.lv[i]);
    if (pk.ang < o.ang || pk.drop >= o.drop || liftMax >= o.lift || pk.t - this.lastCount < o.gap) return false;
    this.lastCount = pk.t; this.hitT = pk.t; this.hitScore = pk.r; return true; // hitScore: למאמן, כשג'ב וקרוס זוהו יחד מכריעים לפי היד שנשלחה רחוק יותר
  }
  logRow() { return [Math.round(this.angleS), +this.reach.toFixed(3)]; } // כמו RuleCounter: [זווית, הושטה]
}

// ---------- גרסה 4.2: הוק ואפרקט לפי מחזור מלא (עדן 22.12.2026: "התחלה, אמצע וסוף") ----------
// כל יציאה של היד מהגארד היא מקטע: יוצאת, מגיעה לשיא, חוזרת. סופרים פעם אחת, כשהיא חוזרת, ולכן החזרה מהוק לא נספרת שוב.
// הסוג נקבע לפי הכיוון של היד ביחס לגוף (לא ביחס למצלמה), מהמקום שבו היא עומדת בגארד, ביחידות של אורך היד:
//   הוק = היד חוצה את הגוף לרוחב (בסטים של 21.12: ~0.5-0.7, לפעמים אחרי תנופה קטנה החוצה, שלא נספרת)
//   אפרקט = היד יורדת עם מרפק כפוף ועולה חזרה (השיא שנמדד הוא הירידה, ~0.4-0.5)
//   או: היד עולה מעל הגארד עם מרפק כפוף (rise. בסט של 22.12 העלייה הייתה ~0.6 והירידה קטנה)
// 4.4 (22.12): gap 500 = ההוק לא נספר שוב בחזרה · rel = מקטע נסגר כשהיד חזרה 70% מהדרך, גם אם הגארד זז · minDur = קפיצה של פריים אחד אינה מכה
// נמדד 21.12 על סטים של עדן (צל בבית): ההוק בשיטה הקודמת נספר פעמיים (בכניסה וביציאה) או פוספס כשהכיול נלמד ישר.
// 4.8 (23.12): הבדלה בין הוק לאפרקט. out = לפני הוק היד מתנופפת החוצה (0.3-0.4), לפני אפרקט לא, והאפרקט זז לגובה יותר מאשר לרוחב · high = יד שמסיימת מעל הכתף אחרי עלייה של יותר מחצי מהתנועה לרוחב אינה הוק (הוק לגובה הראש, שכמעט לא עולה, כן נספר)
export const CYCLE = { on: 0.35, off: 0.22, across: 0.35, down: 0.35, side: 0.3, upAng: 135, maxDur: 2500, guardA: 0.03, lift: 0.35, gap: 500, rise: 0.45, riseAng: 125, minDur: 80, rel: 0.3, out: 0.25, high: 0.5 }; // lift 0.35: בהוק כף הרגל מסתובבת · maxDur 2.5 שנ': עדן מחזיק את ההוק בשיא
export class CycleCounter {
  // arm = [כתף, מרפק, שורש כף יד]. kind = "hook" | "upper"
  constructor(arm, kind, opts = {}) {
    this.arm = arm; this.kind = kind; this.o = { ...CYCLE, ...opts }; this.sign = arm[0] === 11 ? 1 : -1; // יד שמאל חוצה לכיוון +x, יד ימין לכיוון -x
    this.g = null; this.n0 = []; this.seg = null; this.blocked = false; this.prog = 0; this.lastCount = -1e9; this.lastT = -1e9;
    this.reach = 0; this.angleS = 0; this.th = { ext: this.o.upAng };
  }
  start(now) { this.seg = null; this.lastT = now; }
  get state() { return this.seg ? "out" : "guard"; }
  // inGuard = היד בגארד לפי התמונה (לא חובה). הגארד ההתחלתי נלמד רק מפריימים כאלה
  update(world, now, legs = true, inGuard = true) {
    const o = this.o, [s, e, w] = this.arm, B = toBody(world), m = armMetrics(world, this.arm), L = m.len || 1;
    const v = [(B[w].x - B[s].x) / L, (B[w].y - B[s].y) / L, (B[w].z - B[s].z) / L];
    this.reach = m.reach; this.angleS = m.angle;
    const lift = legs ? Math.abs(world[27].y - world[28].y) / (dist(world[23], world[27]) || 1) : 0;
    if (!this.g) { if (inGuard) this.n0.push(v); if (this.n0.length >= 15) this.g = [0, 1, 2].map((i) => median(this.n0.map((x) => x[i]))); return false; } // הגארד: איפה היד עומדת בהתחלה
    if (now - this.lastT > 500) this.seg = null; // לא ראינו את היד חצי שנייה
    this.lastT = now;
    const dv = v.map((x, i) => x - this.g[i]), d = Math.hypot(...dv);
    if (this.blocked) { if (d < o.off) this.blocked = false; return false; } // אחרי החזקה ארוכה: מחכים לחזרה לגארד
    if (!this.seg) {
      if (d < o.on) { if (d < o.off) this.g = this.g.map((x, i) => x + o.guardA * (v[i] - x)); return false; } // הגארד זז לאט עם המתאמן
      this.seg = { t0: now, across: 0, down: 0, downSide: 0, downAng: 180, lift: 0, dMax: 0, tMax: now, up: 0, upAng: 180, out: 0, high: 0 };
    }
    const sg = this.seg, across = dv[0] * this.sign, down = dv[1];
    this.prog = Math.max(across / o.across, this.kind === "upper" ? Math.max(down / o.down, -down / o.rise) : 0, 0); // למד על המסך
    sg.across = Math.max(sg.across, across); sg.out = Math.max(sg.out, -across); sg.lift = Math.max(sg.lift, lift);
    if (d > sg.dMax) { sg.dMax = d; sg.tMax = now; sg.high = -v[1]; } // רגע השיא של המכה (לבדיקה מול ספירה ידנית)
    if (-down > sg.up) { sg.up = -down; sg.upAng = m.angle; }
    if (down > sg.down) { sg.down = down; sg.downSide = Math.abs(dv[0]); sg.downAng = m.angle; }
    if (now - sg.t0 > o.maxDur) { this.seg = null; this.blocked = true; return false; } // מחזיק יותר מ-2.5 שנ': לא מכה (סידור כפפה, מנוחה)
    if (d >= Math.max(o.off, Math.min(o.rel * sg.dMax, o.on - 0.05))) return false; // חזר לגארד, או רוב הדרך חזרה (גם כשהגארד זז)
    this.seg = null; // חזר לגארד: מחליטים על כל המחזור
    if (sg.lift >= o.lift || now - this.lastCount < o.gap || now - sg.t0 < o.minDur) return false;
    const ok = this.kind === "hook" ? sg.across >= o.across && !(sg.high > 0 && sg.up > o.high * sg.across)
      : sg.out <= o.out && Math.max(sg.up, sg.down) >= sg.across && ((sg.down >= o.down && sg.downSide < o.side && sg.downAng < o.upAng && sg.across < o.across)
        || (sg.up >= o.rise && sg.upAng < o.riseAng));
    if (ok) { this.lastCount = now; this.hitT = sg.tMax; this.hitScore = this.kind === "hook" ? sg.across / o.across : Math.max(sg.down / o.down, sg.up / o.rise); } // hitScore: למאמן, כשהוק ואפרקט זוהו יחד
    return ok;
  }
  logRow() { return [Math.round(this.angleS), +this.reach.toFixed(3)]; }
}

// ---------- שיטה חדשה: סיווג תנוחות לפי דוגמאות (k-NN, כמו ML Kit) ----------
// הטבעה (embedding) של תנוחה: מרכז = אמצע המותניים, קנה מידה = גודל הגוף, ואז 23 וקטורי הפרש בין זוגות מפרקים.
// שונה מ-ML Kit בכוונה: אין היפוך מראה, כי ג'ב (יד קדמית) וקרוס (יד אחורית) הם מכות שונות.
const HIPS = [23, 24], SHOULDERS = [11, 12];
const PAIRS = [
  [HIPS, SHOULDERS],
  [11, 13], [12, 14], [13, 15], [14, 16], [23, 25], [24, 26], [25, 27], [26, 28], // מפרק אחד
  [11, 15], [12, 16], [23, 27], [24, 28],                                         // שני מפרקים
  [23, 15], [24, 16],                                                             // ארבעה
  [11, 27], [12, 28], [23, 15], [24, 16],                                         // חמישה (כפול בכוונה, כמו במקור)
  [13, 14], [25, 26], [15, 16], [27, 28],                                         // חוצה גוף
];
export const EMB_LEN = PAIRS.length * 3;
const pt = (lm, k) => (Array.isArray(k)
  ? { x: (lm[k[0]].x + lm[k[1]].x) / 2, y: (lm[k[0]].y + lm[k[1]].y) / 2, z: (lm[k[0]].z + lm[k[1]].z) / 2 }
  : lm[k]);
// גרסה 4: לפני ההשוואה מסובבים את הגוף כך שקו המותניים תמיד באותו כיוון. ככה סיבוב קטן מול המצלמה לא נראה כמו תנוחה אחרת.
export const EMB_VER = 4;
export function toBody(world) {
  const a = world[23], b = world[24], th = Math.atan2(b.z - a.z, b.x - a.x), c = Math.cos(th), sn = Math.sin(th);
  return world.map((p) => ({ x: p.x * c + p.z * sn, y: p.y, z: -p.x * sn + p.z * c }));
}
export function embed(world) {
  world = toBody(world);
  const c = pt(world, HIPS), s = pt(world, SHOULDERS);
  const torso = Math.hypot(s.x - c.x, s.y - c.y);
  let size = torso * 2.5;
  for (const p of world) size = Math.max(size, Math.hypot(p.x - c.x, p.y - c.y));
  const k = 100 / (size || 1), out = new Float32Array(EMB_LEN);
  PAIRS.forEach(([a, b], i) => {
    const A = pt(world, a), B = pt(world, b);
    out[i * 3] = (A.x - B.x) * k; out[i * 3 + 1] = (A.y - B.y) * k; out[i * 3 + 2] = (A.z - B.z) * k;
  });
  return out;
}
const ZW = 0.4; // משקל לעומק: ב-ML Kit 0.2, אצלנו יותר כי ג'ב בזווית 45° יוצא גם לעומק
function distances(a, b) {
  let mx = 0, sum = 0;
  for (let i = 0; i < a.length; i++) {
    const d = Math.abs(a[i] - b[i]) * (i % 3 === 2 ? ZW : 1);
    if (d > mx) mx = d; sum += d;
  }
  return { max: mx, mean: sum / a.length };
}
export const meanDist = (a, b) => distances(a, b).mean;
// כמה זז האיבר שזז הכי הרבה: ממוצע 6 ההפרשים הגדולים. תזוזת רגליים קטנה לא מטשטשת מכה של יד אחת.
export function moveDist(a, b, k = 6) {
  const top = new Array(k).fill(0);
  for (let i = 0; i < a.length; i++) {
    const d = Math.abs(a[i] - b[i]) * (i % 3 === 2 ? ZW : 1);
    if (d > top[k - 1]) { top[k - 1] = d; top.sort((x, y) => y - x); }
  }
  return top.reduce((s, v) => s + v, 0) / k;
}
export function centroid(list) {
  const c = new Float32Array(EMB_LEN);
  for (const e of list) for (let i = 0; i < EMB_LEN; i++) c[i] += e[i] / list.length;
  return c;
}

// k-NN בשני שלבים כמו ML Kit: 30 הקרובים לפי המרחק המקסימלי (מסנן חריגים), מתוכם 10 לפי הממוצע.
// הביטחון של כל סוג = כמה מתוך ה-10 שייכים אליו (0 עד 10).
export function classify(emb, samples, k1 = 30, k2 = 10) {
  const all = [];
  for (const cls in samples) for (const s of samples[cls]) all.push({ cls, ...distances(emb, s) });
  all.sort((x, y) => x.max - y.max);
  const top = all.slice(0, k1).sort((x, y) => x.mean - y.mean).slice(0, k2);
  const conf = {};
  for (const cls in samples) conf[cls] = 0;
  for (const t of top) conf[t.cls] += 10 / top.length;
  return conf;
}

// פרופיל = דוגמאות של שתי תנוחות: guard (גארד) ו-peak (שיא המכה), + סף "כמה דומה לשיא זה מספיק".
// ang = זווית המרפק בשיא המכה בלימוד (ישרה בג'ב/קרוס, כפופה בהוק/אפרקט). others = שיאים של המכות האחרות באותו צד
// (למשל הוק ואפרקט כשסופרים קרוס): מכה שדומה יותר להן לא נספרת.
export function makeProfile(guard, peak, ang = null, others = {}) {
  const g = centroid(guard), p = centroid(peak);
  const sep = meanDist(g, p);
  return { guard, peak, sep, gate: 0.6 * sep, ang, others };
}
const r2 = (list) => list.map((e) => Array.from(e, (v) => +v.toFixed(2)));
const f32 = (list) => list.map((a) => Float32Array.from(a));
export const profileToJSON = (pr) => ({ v: EMB_VER, guard: r2(pr.guard), peak: r2(pr.peak), ang: pr.ang, others: Object.fromEntries(Object.entries(pr.others || {}).map(([k, v]) => [k, r2(v)])) });
export const profileFromJSON = (j) => j?.v !== EMB_VER ? null : makeProfile(f32(j.guard), f32(j.peak), j.ang ?? null, Object.fromEntries(Object.entries(j.others || {}).map(([k, v]) => [k, f32(v)])));
const median = (a) => { const s = [...a].sort((x, y) => x - y); return s.length ? s[s.length >> 1] : null; };

// לומד מכה מהמשתמש: גארד (דוגמאות מהשלב שבו הידיים למעלה), ואז N מכות לאט.
// כל מכה מזוהה כ"יציאה מהגארד וחזרה", והפריימים הכי רחוקים מהגארד בה הופכים לדוגמאות "שיא".
export const BENT = { reps: 3, maxAng: 130, relaxAfter: 4, relax: 25 }; // כיול הוק/אפרקט: 3 חזרות, ומרפק ישר מ-130° נדחה
export class Calibrator {
  // maxAng: למכה כפופה (הוק, אפרקט). חזרה שהמרפק בה התיישר יותר מזה נראית כמו מכה ישרה, ולא נלמדת (21.12: הוק נלמד כמו ג'ב)
  constructor(reps = 5, maxAng = null) { this.reps = reps; this.maxAng = maxAng; this.guard = []; this.repPeaks = []; this.repAng = []; this.done = 0; this.seg = null; this.g = null; this.rejected = 0; }
  addGuard(emb) { if (this.guard.length < 400) this.guard.push(emb); }
  // מתחילים לחפש מכות. משאירים רק את 60% דוגמאות הגארד הכי "שקטות" (בלי רגעים של צעד או תזוזה),
  // ומודדים את רמת הרעש שלהן: כמה התנוחה רועדת כשעומדים בגארד.
  begin() {
    const c0 = centroid(this.guard);
    const byD = this.guard.map((e) => [moveDist(e, c0), e]).sort((x, y) => x[0] - y[0]);
    this.guard = thin(byD.slice(0, Math.max(5, Math.ceil(byD.length * 0.6))).map((x) => x[1]), 40);
    this.g = centroid(this.guard);
    const ds = this.guard.map((e) => moveDist(e, this.g)).sort((x, y) => x - y);
    this.noise = ds[Math.floor(ds.length * 0.9)] || 5;
    this.on = this.on0 = Math.max(this.noise * 2.2, this.noise + 12); this.off = (this.noise + this.on) / 2;
  }
  // מחזיר מספר מכה כשמכה נלמדה (1..N), אחרת 0
  // ang = זווית המרפק של היד שנלמדת (לא חובה)
  update(emb, now, ang = null) {
    const d = moveDist(emb, this.g);
    this.lastD = d;
    // גארד לא יציב (קפיצות, נדנוד) מנפח את הרעש, והסף יוצא גבוה מהמכות עצמן (21.12: 0/5 במשך דקה).
    // אם אחרי 6 שנ' עוד לא נקלטה אף מכה, הסף יורד ל-60% מהתנועה הכי גדולה שראינו (אף פעם לא מתחת לרעש + 8)
    this.t0 ??= now; this.dMax = Math.max(this.dMax || 0, d);
    if (!this.done && !this.seg && now - this.t0 > 6000 && this.dMax > 0.8 * this.on0) { // רק אם באמת זזו (לא עמידה בגארד בזמן ההנחיה)
      const on = Math.max(this.noise + 8, 0.6 * this.dMax);
      if (on < this.on) { this.on = on; this.off = (this.noise + on) / 2; }
    }
    if (!this.seg) {
      if (d > this.on) this.seg = { t0: now, frames: [{ emb, d }], ang };
      return 0;
    }
    if (d > this.off) { this.seg.frames.push({ emb, d }); if (ang != null) this.seg.ang = Math.max(this.seg.ang ?? 0, ang); return 0; }
    const s = this.seg; this.seg = null;
    if (now - s.t0 < 100) return 0; // רעד של פריים אחד, לא מכה
    // נראה כמו מכה ישרה. אחרי כמה דחיות הסף עולה (המצלמה לפעמים מודדת הוק כמעט ישר), כדי שהכיול לא ייתקע
    if (this.maxAng != null && s.ang != null && s.ang > this.maxAng + (this.rejected >= BENT.relaxAfter ? BENT.relax : 0)) { this.rejected++; return -1; }
    const peakD = Math.max(...s.frames.map((f) => f.d));
    const best = s.frames.filter((f) => f.d >= 0.85 * peakD).sort((a, b) => b.d - a.d).slice(0, 6);
    this.repPeaks.push(best.map((f) => f.emb)); this.repAng.push(s.ang);
    return ++this.done;
  }
  get finished() { return this.done >= this.reps; }
  // מכה שלא דומה לשאר (סידרת כפפה, זזת) נפסלת, כדי שלא נלמד דוגמה לא נכונה. נשארות לפחות 3.
  keptIdx() {
    const cs = this.repPeaks.map(centroid), all = centroid(cs);
    const d = cs.map((c) => moveDist(c, all)), med = [...d].sort((a, b) => a - b)[Math.floor(d.length / 2)];
    const keep = d.map((_, i) => i).filter((i) => d[i] <= 2 * med + 1e-6);
    return keep.length >= 3 ? keep : d.map((_, i) => i);
  }
  get peak() { return this.keptIdx().flatMap((i) => this.repPeaks[i]); }
  profile() {
    const kept = this.keptIdx(); this.dropped = this.repPeaks.length - kept.length;
    const angs = kept.map((i) => this.repAng[i]).filter((a) => a != null);
    return makeProfile(this.guard, kept.flatMap((i) => this.repPeaks[i]), angs.length ? Math.round(median(angs)) : null);
  }
  // המכה הבאה באותו צד (הוק, אפרקט): אותו גארד ואותם ספים, דוגמאות שיא חדשות
  fork() {
    const c = new Calibrator(this.reps, this.maxAng);
    Object.assign(c, { guard: this.guard, g: this.g, noise: this.noise, on: this.on0, off: (this.noise + this.on0) / 2, on0: this.on0 });
    return c;
  }
}
function thin(list, n) { // דוגם באופן אחיד n דוגמאות מתוך רשימה ארוכה
  if (list.length <= n) return list.slice();
  return Array.from({ length: n }, (_, i) => list[Math.floor((i * list.length) / n)]);
}

// סופר לפי הפרופיל: ביטחון "שיא" מוחלק (EMA), נספר כשנכנסים לשיא (מעל 6 מתוך 10) וקרובים מספיק לדוגמאות,
// ומוכן למכה הבאה רק אחרי שיוצאים (מתחת ל-4). ההחלקה קצרה מזו של ML Kit, כי ג'ב נמצא בשיא רק 2 עד 4 פריימים.
export class KnnCounter {
  // arm = [כתף, מרפק, שורש כף יד] של היד הנספרת. בלי arm או בלי זווית בפרופיל (פרופיל ישן): בלי בדיקת זווית
  // straight: מהסוג של המכה (גרסה 4), לא מהזווית שנלמדה. זווית נלמדת יכולה לצאת גבוהה גם בהוק כשהמצלמה רואה אותו כמעט ישר
  constructor(profile, { enter = 6, exit = 4, alpha = 0.5, win = 4, straight = null } = {}, arm = null) {
    this.p = profile; this.enter = enter; this.exit = exit; this.alpha = alpha; this.win = win; this.arm = arm;
    this.hist = []; this.state = "guard"; this.lastCount = -1e9; this.lastT = -1e9; this.conf = 0; this.dP = 0; this.ang = 0;
    this.samples = { guard: profile.guard, peak: profile.peak, ...profile.others };
    this.useAng = !!(arm && profile.ang); this.straight = straight ?? (profile.ang || 0) >= 130; // ג'ב/קרוס מול הוק/אפרקט
  }
  start() { this.state = "guard"; this.hist = []; }
  // הזווית מתאימה למכה שנלמדה? ישרה: היד התיישרה כמעט כמו בלימוד. כפופה: היד לא התיישרה הרבה מעבר ללימוד
  // כפופה: נפסלת גם אם היד התיישרה עד הסוף, כמו בג'ב (אין יותר דוגמאות של ג'ב/קרוס להשוואה, כי הם לא נלמדים)
  angOk(a) { return !this.useAng || (this.straight ? a >= this.p.ang - 8 : a <= this.p.ang + 25 && !(a >= STRAIGHT.ang && this.reachMax >= STRAIGHT.top)); }
  update(world, now) {
    const emb = embed(world);
    if (now - this.lastT > 300) this.hist = []; // הפסקה בזיהוי: מתחילים החלקה מחדש
    this.lastT = now;
    const c = classify(emb, this.samples);
    this.hist.unshift(c.peak); if (this.hist.length > this.win) this.hist.pop();
    let f = 1, top = 0, bot = 0;
    for (const v of this.hist) { top += f * v; bot += f; f *= 1 - this.alpha; }
    this.conf = top / bot;
    this.dP = Math.min(...this.p.peak.map((s) => meanDist(emb, s)));
    const am = this.arm ? armMetrics(world, this.arm) : null;
    this.ang = am ? am.angle : 0;
    let hit = false;
    if (this.state === "guard") {
      if (this.conf > this.enter && this.dP < this.p.gate && now - this.lastCount > 180) { this.state = "out"; this.outAt = now; this.outMax = this.ang; this.reachMax = am ? am.reach : 0; this.counted = false; }
    } else { this.outMax = Math.max(this.outMax, this.ang); this.reachMax = Math.max(this.reachMax, am ? am.reach : 0); }
    if (this.state === "out" && !this.counted) {
      // ישרה: סופרים ברגע שהיד מתיישרת. כפופה: מחכים רגע (או לסוף המכה) כדי לוודא שהיד לא המשיכה להתיישר לקרוס
      const decide = !this.useAng || this.straight || now - this.outAt > 250 || this.conf < this.exit;
      if (decide && this.angOk(this.outMax)) { this.counted = true; this.lastCount = now; hit = true; }
    }
    if (this.state === "out" && this.conf < this.exit) this.state = "guard";
    return hit;
  }
  logRow() { return [+this.conf.toFixed(1), +this.dP.toFixed(2), Math.round(this.ang)]; }
}

// ---------- סנטר גבוה ----------
// כשהסנטר עולה, האף עולה ביחס לאוזניים. נמדד ביחס לגו, מול הממוצע בגארד של אותו סט.
// 21.12: בארבעה סטים רגילים של עדן (164 שנ') הסטייה לא עברה 0.07, ובסף 0.06 לשנייה רצופה לא הייתה אף התראת שווא. · 24.12: סנטר שהורם בכוונה נתן 0.06 בלבד ולא התריע, לכן הסף ירד ל-0.05 (על 22 סטים: 5 התראות שווא במקום 3)
export class ChinWatch {
  constructor(th = 0.05) { /* 24.12: סנטר שהורם בכוונה נתן 0.06, על הסף */ this.th = th; this.base = []; this.b0 = null; this.since = 0; this.last = -1e9; this.v = null; }
  static metric(lm, torso, H) {
    const ears = [7, 8].filter((i) => vis(lm, i) > 0.5);
    if (!ears.length || vis(lm, 0) < 0.5 || !torso) return null;
    return ((ears.reduce((s, i) => s + lm[i].y, 0) / ears.length) - lm[0].y) * H / torso;
  }
  addGuard(lm, b, H) { const v = ChinWatch.metric(lm, b.torso, H); if (v != null && this.base.length < 300) this.base.push(v); }
  // true = עכשיו לומר "הסנטר גבוה" (שנייה רצופה מעל הסף, לכל היותר פעם ב-8 שנ')
  update(lm, b, H, now) {
    if (this.base.length < 15) return false;
    this.b0 ??= median(this.base);
    const v = this.v = ChinWatch.metric(lm, b.torso, H);
    if (v == null || v - this.b0 <= this.th) { this.since = 0; return false; }
    this.since ||= now;
    if (now - this.since > 1000 && now - this.last > 8000) { this.last = now; return true; }
    return false;
  }
}

// הרגל הקדמית (עדן 24.12.2026): האם הרגל שאמורה להיות מקדימה לפי העמידה שנבחרה באמת מקדימה, ביחס לכיוון שהגוף פונה אליו.
// בסטים של עדן היא מקדימה ב-80%-100% מהזמן. הפוך בבירור לאורך 12 שניות = העמידה שנבחרה לא נכונה, או שהזיהוי החליף בין ימין לשמאל
export class LeadFoot {
  constructor(lead) { this.a = lead === "L" ? 27 : 28; this.b = lead === "L" ? 28 : 27; this.buf = []; this.wrong = false; }
  update(lm, w, now) {
    if (this.buf.length && now - this.buf.at(-1)[0] > 1500) { this.buf = []; this.wrong = false; } // הרגליים לא נראו: מתחילים מחדש
    if (vis(lm, 27) < 0.6 || vis(lm, 28) < 0.6) return this.wrong;
    if (this.buf.length && now - this.buf.at(-1)[0] < 100) return this.wrong;
    const th = Math.atan2(w[24].z - w[23].z, w[23].x - w[24].x), f = (p) => -(p.x * Math.sin(th) + p.z * Math.cos(th));
    this.buf.push([now, f(w[this.a]) - f(w[this.b])]);
    while (now - this.buf[0][0] > 12000) this.buf.shift();
    if (now - this.buf[0][0] < 9600) return this.wrong; // 12 שנ׳ וסף 0.12: 0 התראות שווא ב-25 סטים, ועמידה הפוכה נתפסת ב-23 (qa/leadfoot.mjs)
    const m = median(this.buf.map((x) => x[1]));
    return (this.wrong = m < (this.wrong ? -0.05 : -0.12));
  }
}
