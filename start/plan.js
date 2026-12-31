// אימון משלי (עדן 25.12.2026: "זה אולי הכי חשוב שיהיה כרגע"). המתאמן בונה שלבים: מכה או קומבינציה, חזרות ומנוחה, ושומר בשם.
// ההרצה עצמה היא GuideRun (guide.js), בלי לשנות אותו. שלב עם מנוחה אחריו = חלק נפרד, שנשמר ועולה ברקע בזמן המנוחה. בלי מנוחה = ממשיכים באותו חלק
import { LS } from "./env.js";
import { GuideRun } from "./guide.js";
const KEY = "bagv4_plans", MAX = 4, RESTS = [0, 15, 30, 60], SECS = [30, 60, 120, 180], DUR = { 30: "חצי דקה", 60: "דקה", 120: "2 דקות", 180: "3 דקות" };
// שלב = { ks, n } לפי חזרות, { ks, sec } לפי זמן, או { ks: [], sec } = סיבוב חופשי: זורקים מה שרוצים, והכל נספר
export const READY = [
  { id: "r1", name: "חימום קצר", steps: [{ ks: ["jab"], n: 20, rest: 15 }, { ks: ["cross"], n: 20, rest: 15 }, { ks: ["jab", "cross"], n: 10, rest: 0 }] },
  { id: "r2", name: "עבודה על היד הקדמית", steps: [{ ks: ["jab"], n: 40, rest: 30 }, { ks: ["lhook"], n: 20, rest: 30 }, { ks: ["cross"], n: 10, rest: 30 }, { ks: ["jab", "cross"], n: 30, rest: 0 }] },
  { id: "r3", name: "קומבינציות", steps: [{ ks: ["jab", "cross"], n: 10, rest: 30 }, { ks: ["jab", "cross", "lhook"], n: 10, rest: 30 }, { ks: ["jab", "cross", "lhook", "rupper"], n: 10, rest: 0 }] },
  { id: "r5", name: "ידיים וברכיים", steps: [{ ks: ["jab", "cross"], n: 10, rest: 30 }, { ks: ["rknee"], n: 10, rest: 30 }, { ks: ["lknee"], n: 10, rest: 30 }, { ks: ["jab", "cross", "rknee"], n: 10, rest: 0 }] },
  { id: "r6", name: "אגרופים וטיפים, באוויר", steps: [{ ks: ["lteep"], n: 10, rest: 30 }, { ks: ["rteep"], n: 10, rest: 30 }, { ks: ["jab", "cross", "rteep"], n: 10, rest: 0 }] },
  { id: "r4", name: "שלושה סיבובים", steps: [{ ks: [], sec: 180, rest: 60 }, { ks: [], sec: 180, rest: 60 }, { ks: [], sec: 180, rest: 0 }] },
];
export const PLAN_TEXT = { p_rest: "מנוחה. הבא בתור", p_ready: "המנוחה נגמרה. תרים גארד", p_plan_end: "סיימת את האימון. כל הכבוד", p_nag: "אני עדיין מחכה. תמשיך כשנוח לך", h_miss: "פספסתי כמה מכות", h_hidden: "אחת הידיים מוסתרת לי", p_first: "מתחילים עם", p_open: "סיבוב חופשי", p_ten: "עשר שניות אחרונות", t30: "חצי דקה", t60: "דקה", t120: "שתי דקות", t180: "שלוש דקות" };
const ALL = ["jab", "cross", "lhook", "rhook", "lupper", "rupper", "lknee", "rknee", "lteep", "rteep"];
const okStep = (s) => Array.isArray(s?.ks) && s.ks.length <= MAX && s.ks.every((k) => ALL.includes(k)) && (s.sec ? SECS.includes(s.sec) : s.ks.length > 0 && s.n >= 1 && s.n <= 200);
export function plans() { try { return JSON.parse(LS.getItem(KEY) || "[]").filter((p) => p.steps?.length && p.steps.every(okStep)); } catch { return []; } }
const store = (l) => LS.setItem(KEY, JSON.stringify(l.slice(-40)));
export const findPlan = (id) => [...plans(), ...READY].find((p) => p.id === id) || READY[0];
export const planTotal = (p) => p.steps.reduce((n, s) => n + (s.sec ? 0 : s.n), 0); // שלב לפי זמן אין לו יעד
export const stepText = (s, name) => (s.sec ? `${DUR[s.sec]}, ${s.ks.length ? s.ks.map(name).join(", ") : "חופשי"}` : `${s.n} ${s.ks.map(name).join(", ")}`);
export function planParts(p, name) {
  const out = []; let cur = null;
  p.steps.forEach((s, i) => {
    if (!cur) out.push((cur = { k: s.ks[0] || "jab", name: "plan", plan: true, all: p.steps, list: [], steps: [], rest: 0 }));
    else cur.steps.push({ say: "pl:" + i, hold: 1 }); // השלב הראשון בחלק נאמר לפני הספירה לאחור
    const n = s.sec ? 9999 : s.n, x = { id: "pl:" + i, n, idx: i, ...(s.sec && { sec: s.sec }) };
    cur.steps.push(!s.ks.length ? { ...x, open: true } : s.ks.length > 1 ? { ...x, combo: s.ks } : { ...x, burst: s.ks[0], tag: "" }); cur.list.push(s);
    if (s.rest) { cur.rest = s.rest; cur = null; }
  });
  for (const x of out) x.title = x.list.map((s) => s.ks.map(name).join(" ") || "סיבוב חופשי").join(", ");
  return out;
}
export const sayStep = (s) => (!s.sec ? ["n" + s.n, ...s.ks] : s.ks.length ? ["t" + s.sec, ...s.ks] : ["p_open", "t" + s.sec]);
// GuideRun מוותר על שלב אחרי 16 שניות בלי מכה, או 5 שניות של יד מוסתרת. באימון של 40 חזרות עוצרים לנשום, ולכן כאן מחכים, מזכירים, ואחרי דקה עוברים להפסקה
export class PlanRun extends GuideRun {
  constructor(part, armOf, o) { super(part, armOf, o); this.o2 = o; this.seenH = []; this.mi = 0; this.wait = []; this.miss = 0; this.other = 0; this.spent = 0; this.total = part.list.reduce((n, s) => n + (s.sec ? 0 : s.n), 0); }
  remain(now) { const s = this.p.steps[this.i], c = this.cur; return s?.sec && c ? s.sec * 1000 - this.spent - (now - c.t) : null; } // כמה נשאר בשלב לפי זמן. השעון עומד בהפסקה
  begin(now) { this.at = now; }
  update(...a) {
    const now = a[1], hits = a[6] || [], nx = this.p.steps[this.i + 1];
    if (!this.cur && nx?.open && now >= this.at) { this.i++; this.early = []; this.tell = false; this.log.push((this.cur = { combo: [], open: true, id: nx.id, st: nx, n: 0, reps: [{ ok: true, hits: [] }], g: [], t: now, last: now })); } // combo ריק עם חזרה אחת: ההיסטוריה, המהירות והסנטר קוראים אותו בלי שינוי
    const c = this.cur, act = c && (c.burst || c.combo);
    if (act) {
      const left = this.remain(now);
      if (left != null && left <= 0) { if (c.g?.length) this.closeCombo(c, now); c.ok = true; c.end = now; this.spent = 0; this.ten = false; this.o2.bell(); this.next(now, 700); return; }
      if (left != null && left < 10400 && !this.ten && this.p.steps[this.i].sec > 30) { this.ten = true; this.say("p_ten", true); }
      const n = c.open ? c.reps[0].hits.length : c.burst ? c.hits.length + (c.other?.length || 0) : c.reps.length * 10 + c.g.length;
      if (c !== this.pc || n !== this.pn) { this.pc = c; this.pn = n; this.quiet = now; this.nagAt = now + 15000; }
      c.last = Math.max(c.last, now - 1000);
      if (now - this.quiet > 60000) { this.pc = null; return this.o2.idle(); }
      if (now > this.nagAt) { this.nagAt = now + 20000; this.say("p_nag", true); }
    }
    if (!act) { const from = this.at - 600; this.early = this.early.filter((h) => h.t > from); a[6] = hits.filter((h) => h.t > from); } // מכות עודפות מהשלב הקודם לא נספרות כקומבינציה בשלב הבא
    if (c?.open) { for (const h of hits) if (h.k && h.t > c.t - 300) { c.reps[0].hits.push({ k: h.k, t: h.t, arm: h.arm }); this.n++; this.ok++; this.o2.seen(true); } return; }
    this.seenH = [...this.seenH, ...hits].filter((h) => now - h.t < 4000);
    super.update(...a); if (this.cur && !this.cur.st) this.cur.st = this.p.steps[this.i];
    if (c?.burst && (c.other?.length || 0) > this.other) this.o2.other(c.other.at(-1).got);
    this.other = this.cur?.other?.length || 0;
    // יד שיצאה וחזרה בלי שזוהתה מכה: שלוש ברצף = כנראה הזווית
    for (; this.mi < this.moves.length; this.mi++) if (act && this.moves[this.mi][1] > c.t + 400) this.wait.push(this.moves[this.mi]);
    this.wait = this.wait.filter((m) => {
      if (now - m[2] < 900) return true;
      if (this.seenH.some((h) => h.arm === m[0] && Math.abs(h.t - m[2]) < 700)) this.miss = 0; else if (++this.miss >= 3) { this.miss = 0; this.o2.missed(m[0]); }
      return false;
    });
  }
  resume(now) { const c = this.cur; if (c?.combo && c.st?.sec) this.spent += now - c.t; this.pc = null; this.wait = []; this.miss = 0; super.resume(now); }
  get view() { // השלב שעל המסך: הנוכחי. בין שלבים: הבא, ובסוף האחרון
    const S = this.p.steps, on = !!(this.cur?.burst || this.cur?.combo), nx = on ? null : S.slice(this.i + 1).find((q) => q.idx != null), x = on ? S[this.i] : nx || S.findLast((q) => q.idx != null);
    const c = on ? this.cur : nx ? null : this.log.findLast((q) => q.burst || q.combo);
    const same = c?.combo ? this.log.filter((q) => q.combo && q.id === c.id) : [];
    return { ks: x.combo || (x.burst ? [x.burst] : []), n: x.n, c, sec: x.sec || 0, wait: x.sec && !c ? x.sec * 1000 - this.spent : 0, done: !c ? 0 : c.burst ? c.hits.length : same.reduce((n, q) => n + (q.open ? q.reps[0].hits.length : q.reps.length), 0) }; // אחרי הפסקה קומבינציה נרשמת כשתי רשומות של אותו שלב
  }
}
export function planHits(run) { // מה באמת נזרק: לכרטיס ולניקוד
  const L = run.log.filter((c) => c.burst || c.combo), b = L.filter((c) => c.burst), op = L.filter((c) => c.open), k = L.filter((c) => c.combo && !c.open), sum = (q, f) => q.reduce((n, c) => n + f(c), 0), noSec = (q) => q.filter((c) => !c.st?.sec);
  const cs = sum(k, (c) => c.reps.length), single = sum(b, (c) => c.hits.length) + sum(op, (c) => c.reps[0].hits.length);
  return { hits: single + k.reduce((n, c) => n + c.reps.reduce((m, r) => m + r.hits.length, 0), 0), done: sum(noSec(b), (c) => c.hits.length) + sum(noSec(k), (c) => c.reps.length), combos: cs, singles: single };
}

// ---------- המסכים: הרשימה במסך הבית, והעורך ----------
const esc = (t) => String(t).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
export function planUI({ list, page, name, get, set, open, close, allow = null }) { // allow: רק מכות שכבר נפתחו לו (המסלול)
  const label = (s) => stepText(s, name);
  function paint() {
    const mine = plans(), sel = findPlan(get()).id;
    const row = (p, own) => `<div class="pl${p.id === sel ? " on" : ""}"><button class="pick" data-id="${p.id}" aria-pressed="${p.id === sel}"><b>${esc(p.name)}</b><small>${p.steps.map(label).map(esc).join("<br>")}</small></button><button class="ed" data-ed="${p.id}">${own ? "עריכה" : "לשנות"}</button></div>`;
    list.innerHTML = `<button class="ghost new" data-new>לבנות אימון חדש</button>` + mine.slice().reverse().map((p) => row(p, true)).join("") + `<p class="note">אימונים מוכנים</p>` + READY.filter((p) => !allow || p.steps.every((s) => s.ks.every(allow))).map((p) => row(p, false)).join("");
  }
  list.onclick = (e) => { const b = e.target.closest("button"); if (!b) return; if (b.dataset.id) { set(b.dataset.id); paint(); } else edit(b.dataset.ed ? findPlan(b.dataset.ed) : null); };
  function edit(src) {
    const own = !!src && plans().some((p) => p.id === src.id), D = { id: own ? src.id : "p" + Date.now().toString(36), name: src ? (own ? src.name : src.name + " שלי") : "", steps: src ? JSON.parse(JSON.stringify(src.steps)) : [] };
    let ks = [], n = 20, sec = 0, rest = 30, at = -1; // sec = 0: לפי חזרות
    page.innerHTML = `<header class="brand"><img src="img/mark.png" alt="סקיבה ארטס"><img src="img/word.png" alt=""></header><h1>${own ? "עריכת אימון" : "אימון חדש"}</h1>
      <div class="fld"><label for="plName">שם האימון</label><input id="plName" maxlength="40" autocomplete="off" placeholder="למשל: האימון של יום ראשון"></div>
      <ol class="steps"></ol>
      <div class="card add"><div class="q addT"></div><div class="combo" aria-live="polite"></div><div class="seg ks">${ALL.filter((k) => !allow || allow(k)).map((k) => `<button data-k="${k}">${name(k)}</button>`).join("")}</div>
        <div class="q">עד מתי?</div><div class="seg by"><button data-by="n">לפי חזרות</button><button data-by="sec">לפי זמן</button></div>
        <div class="seg ss">${SECS.map((x) => `<button data-s="${x}">${DUR[x]}</button>`).join("")}</div><div class="stepper"><button data-n="-5" aria-label="פחות">−</button><output></output><button data-n="5" aria-label="יותר">+</button></div>
        <div class="q">מנוחה אחרי השלב</div><div class="seg rs">${RESTS.map((r) => `<button data-r="${r}">${r ? (r === 60 ? "דקה" : r + " שנ׳") : "בלי"}</button>`).join("")}</div>
        <button class="ghost put"></button></div>
      <p class="err" role="alert" hidden></p><button class="go sv">לשמור את האימון</button><button class="ghost cn">חזרה בלי לשמור</button>${own ? '<button class="link dl">למחוק את האימון</button>' : ""}`;
    const q = (s) => page.querySelector(s), nm = q("#plName"); nm.value = D.name; nm.oninput = () => (D.name = nm.value);
    const err = (t) => { q(".err").hidden = !t; q(".err").textContent = t || ""; };
    function draw() {
      const last = D.steps.length - 1;
      q(".steps").innerHTML = D.steps.map((s, i) => `<li${i === at ? ' class="on"' : ""}><div><b>${esc(label(s))}</b><small>${i < last ? (s.rest ? `ואז מנוחה, ${s.rest} שנ׳` : "ואז ישר לשלב הבא") : "סוף האימון"}</small></div><span><button data-a="up" data-i="${i}" ${i ? "" : "disabled"}>למעלה</button><button data-a="down" data-i="${i}" ${i < last ? "" : "disabled"}>למטה</button><button data-a="edit" data-i="${i}">לשנות</button><button data-a="copy" data-i="${i}">לשכפל</button><button data-a="del" data-i="${i}">למחוק</button></span></li>`).join("");
      q(".addT").textContent = at >= 0 ? `לשנות את שלב ${at + 1}` : D.steps.length ? "עוד שלב" : "השלב הראשון";
      q(".combo").innerHTML = ks.length ? `<b>${ks.map(name).join(", ")}</b><button data-undo>להוריד את האחרונה</button>` : sec ? "<span>בלי לבחור מכה: סיבוב חופשי. זורקים מה שרוצים, והכול נספר.</span>" : "<span>לוחצים על מכה. כמה מכות לפי הסדר הן קומבינציה, עד 4.</span>";
      page.querySelectorAll(".ks button").forEach((b) => (b.disabled = ks.length >= MAX)); q(".stepper output").textContent = n;
      q(".ss").hidden = !sec; q(".stepper").hidden = !!sec; page.querySelectorAll(".by button").forEach((b) => b.classList.toggle("on", (b.dataset.by === "sec") === !!sec)); page.querySelectorAll(".ss button").forEach((b) => b.classList.toggle("on", +b.dataset.s === sec));
      page.querySelectorAll(".rs button").forEach((b) => b.classList.toggle("on", +b.dataset.r === rest));
      q(".put").textContent = at >= 0 ? "לעדכן את השלב" : "להוסיף את השלב"; q(".put").disabled = !ks.length && !sec;
    }
    const put = () => { const s = { ks: [...ks], ...(sec ? { sec } : { n }), rest }; if (at >= 0) D.steps[at] = s; else D.steps.push(s); ks = []; at = -1; err(""); }, drop = () => { if (at >= 0) ks = []; at = -1; }; // drop: עזבו עריכה של שלב, והיא לא חוזרת בשמירה
    page.onclick = (e) => {
      const b = e.target.closest("button"); if (!b) return; const d = b.dataset, i = +d.i;
      if (d.k) ks.push(d.k); else if ("undo" in d) ks.pop(); else if (d.n) n = Math.max(5, Math.min(100, n + +d.n)); else if (d.r) rest = +d.r; else if (d.by) sec = d.by === "sec" ? sec || 180 : 0; else if (d.s) sec = +d.s; else if (b.matches(".put")) put();
      else if (d.a === "up" || d.a === "down") { const j = i + (d.a === "up" ? -1 : 1); [D.steps[i], D.steps[j]] = [D.steps[j], D.steps[i]]; drop(); }
      else if (d.a === "copy") { D.steps.splice(i + 1, 0, { ...D.steps[i], ks: [...D.steps[i].ks] }); drop(); }
      else if (d.a === "del") { D.steps.splice(i, 1); drop(); }
      else if (d.a === "edit") { at = i; ({ n = 20, sec = 0, rest } = D.steps[i]); ks = [...D.steps[i].ks]; draw(); return q(".add").scrollIntoView({ block: "center" }); }
      else if (b.matches(".sv")) {
        if (ks.length || (sec && !D.steps.length)) put(); if (!D.steps.length) { draw(); return err('עוד אין שלבים. לוחצים על מכה, ואז על "להוסיף את השלב".'); } // מכה שנבחרה ועוד לא נוספה: נכנסת לבד
        D.name = D.name.trim() || `אימון ${plans().length + 1}`;
        try { store([...plans().filter((p) => p.id !== D.id), D]); } catch { return err("הזיכרון של הדפדפן מלא, והאימון לא נשמר."); }
        set(D.id); paint(); return close();
      } else if (b.matches(".cn")) return close();
      else if (b.matches(".dl")) { if (!d.sure) { d.sure = 1; b.textContent = "בטוח? ללחוץ שוב כדי למחוק"; return; } store(plans().filter((p) => p.id !== D.id)); set(READY[0].id); paint(); return close(); }
      draw();
    };
    draw(); open();
  }
  paint(); return paint;
}
