// מסכי האימון (עדן 25.12.2026): שניים, והמתאמן בוחר (ההבזק ירד 26.12). צבעי המותג בלבד: שחור, לבן, תכלת, אדום.
// תכלת = תקין או נתפס. אדום = לתקן (סנטר עולה, יצאת מהפריים). הכל מעל המצלמה ולא בתוכה, ולכן הסרטון שנשמר נקי.
import { mountAct, resetAct, sizeAct, setAct, hitAct } from "./act.js"; // מסך האקשן: המילה, המונה והראש
export const SCREENS = [["2", "לוח", "המילה הכי גדולה"], ["1", "על התמונה", "רואים את עצמך בגדול"]];
const HEAD = '<svg viewBox="0 0 100 100" aria-hidden="true"><g><path d="M56 10C34 9 21 23 22 41l-9 16c-1 3 1 5 4 5h5l1 13c0 5 4 7 9 7l12-2 3 14h31l-5-24c9-7 13-17 12-29C84 21 73 11 56 10Z"/></g></svg>';
let root, el, last = {}, timers = {};
export function initHud(run) {
  root = run;
  const h = document.createElement("div"); h.id = "hud";
  h.innerHTML = `<div class="edge"></div><div class="top"><div class="msg"></div><div class="words"></div><div class="cnt"><b></b><small></small></div><div class="side"></div><div class="info"></div><i class="prog"><i></i></i></div><div class="vp"><i></i><i></i><i></i><i></i></div>
    <div class="chin">${HEAD}<span></span><i class="meter"><i></i></i></div><img class="mk" src="img/mark.png" alt="סקיבה ארטס"><div class="cd"><i class="rings"></i><span></span></div><div class="menu" hidden></div>`;
  run.insertBefore(h, run.querySelector("#micRun")); // אחרי הקנבס, לפני הכפתורים
  const q = (s) => h.querySelector(s);
  el = { h, msg: q(".msg"), words: q(".words"), n: q(".cnt b"), of: q(".cnt small"), side: q(".side"), info: q(".info"), chin: q(".chin"), chinT: q(".chin span"), bar: q(".meter i"), prog: q(".prog"), progI: q(".prog i"), cdT: q(".cd span"), head: q(".chin svg g"), cd: q(".cd"), menu: q(".menu") };
  mountAct(run, h); addEventListener("resize", size); size();
}
function size() { const w = root.clientWidth || innerWidth, h = root.clientHeight || innerHeight; root.style.setProperty("--u", Math.min(w / 390, h / 640) + "px"); root.style.setProperty("--cw", Math.min(w * 0.68, h * 0.6 * 9 / 16) + "px"); last.words = null; last.view = null; sizeAct(); }
// איפה המצלמה על המסך. els = נגן הווידאו, והקנבס של השלד בדיוק מעליו. לוח: חלון קבוע.
// על התמונה: המתאמן תמיד נראה בין הפס העליון לתחתון, מהראש עד הרגליים. y0,y1 = איפה הוא בתמונה (0 עד 1)
export function frameView(els, ar, y0, y1) {
  const W = root.clientWidth, all = root.clientHeight, p = last.view; let v, fit = "fill";
  const act = root.dataset.act === "1", u = Math.min(W / 390, all / 640);
  if (root.dataset.screen === "2") { const w = Math.min(W * 0.68, (all * 0.6 * 9) / 16); v = act ? [w - 10 * u, all * 0.6 - 34 * u, W - w, all * 0.4 + 16 * u] : [w, all * 0.6, W - w, all * 0.4]; fit = "cover"; }
  else {
    const a = act ? 140 * u : el.h.querySelector(".top").offsetHeight, H = act ? all - a - 14 * u : el.chin.offsetTop - a, span = Math.max(0.45, Math.min(1, y1 - y0)), dh = Math.min(H / span, (W * 1.1) / ar);
    v = [dh * ar, dh, (W - dh * ar) / 2, a + H / 2 - ((y0 + y1) / 2) * dh]; v[3] = Math.min(a, Math.max(a + H - dh, v[3])); // לא משאירים רווח ריק מעל או מתחת
    if (p && Math.abs(v[1] - p[1]) < p[1] * 0.07 && Math.abs(v[3] - p[3]) < H * 0.05) return; // תזוזה קטנה: התמונה לא רועדת
  }
  if (p && v.every((x, k) => Math.abs(x - p[k]) < 0.5)) return;
  last.view = v; for (const e of els) Object.assign(e.style, { width: v[0] + "px", height: v[1] + "px", left: v[2] + "px", top: v[3] + "px", objectFit: fit, transition: p ? "width .35s,height .35s,left .35s,top .35s" : "none" });
}
export function resetHud(screen) { last = {}; root.dataset.screen = screen; resetAct(); for (const t of Object.values(timers)) clearTimeout(t); el.h.className = ""; el.info.textContent = ""; size(); }
const set = (k, v, f) => { if (last[k] === v) return false; last[k] = v; f(v); return true; };
function fit(box, spans, gap = 0) { // המילה הכי גדולה שנכנסת, בלי לחתוך
  const W = box.clientWidth, H = box.clientHeight; if (!W || !H) return;
  box.style.fontSize = "100px"; const cells = root.dataset.screen === "2" && spans.length > 1;
  const cols = spans.length > 3 ? 2 : spans.length, rows = Math.ceil(spans.length / cols), tall = spans.some((s) => s.querySelector("em")) ? 1.6 : 1, w = cells ? Math.max(...spans.map((s) => s.firstChild.offsetWidth)) / ((1 / cols) * 0.9) : (spans.reduce((n, s) => n + s.offsetWidth, 0) * W) / (W - gap * (spans.length - 1)); // הרווח בין המילים לא קטן עם הפונט
  box.style.fontSize = Math.floor(Math.min((W / w) * 100, H / (cells ? Math.max(rows > 1 ? rows * 1.2 * tall : 1.9, rows * 1.05 * tall) : 1.02 * tall))) + "px";
}
const pulse = (c, ms) => { el.h.classList.remove(c); void el.h.offsetWidth; el.h.classList.add(c); clearTimeout(timers[c]); timers[c] = setTimeout(() => el.h.classList.remove(c), ms); };
export function hit(info = "", now = 0) { pulse("hit", 420); hitAct(now); if (info) note(info); } // המהירות של המכה הקודמת נשארת על המסך גם כשבאה מכה חדשה
export function note(t, ms = 1300) { el.info.textContent = t; el.info.classList.toggle("long", t.length > 11); el.info.dataset.k = /הפוכה|^לא /.test(t) ? "fix" : /^שיא/.test(t) ? "rec" : ""; if (el.info.dataset.k === "rec") pulse("rec", 900); clearTimeout(timers.info); if (t) timers.info = setTimeout(() => (el.info.textContent = ""), ms); }

// s = { msg, bad, words: [{ t, on }], side, n, of, cd, chin: { lv, up, seen }, foot, menu }
export function paintHud(s, now) {
  setAct(s, now);
  set("msg", s.msg || "", (v) => { const [a, b] = v.split("\n"); el.msg.textContent = b ? "" : v; if (b) for (const [t, x] of [["b", a], ["span", b]]) el.msg.appendChild(document.createElement(t)).textContent = x; }); // שתי שורות = מנוחה: השעון גדול, ומתחתיו השלב הבא
  el.h.classList.toggle("say", !!s.msg); el.h.classList.toggle("bad", !!s.msg && !!s.bad); el.h.classList.toggle("good", !!s.msg && s.bad === false);
  el.h.classList.toggle("multi", s.words.length > 1); el.h.classList.toggle("four", s.words.length > 3); el.h.classList.toggle("timed", !!s.timed);
  const key = s.words.map((w) => w.t + (w.sd || "")).join("|") + "/" + s.side;
  const fresh = set("words", key, () => { el.words.innerHTML = s.words.map((w) => `<span><b>${w.t}${w.sd ? `<em>${w.sd}</em>` : ""}</b></span>`).join(""); fit(el.words, [...el.words.children], 14); el.side.textContent = s.side || ""; });
  set("on", s.words.map((w) => +!!w.on).join(""), () => [...el.words.children].forEach((x, i) => x.classList.toggle("on", !!s.words[i].on))); if (fresh) last.on = null;
  set("n", s.n ?? "", (v) => (el.n.textContent = v)); set("of", s.of || "", (v) => (el.of.textContent = v));
  set("cd", s.cd ?? "", (v) => { el.cdT.textContent = v; el.cd.hidden = v === ""; });
  set("prog", s.frac == null ? -1 : Math.round(Math.max(0, Math.min(1, s.frac)) * 100), (v) => { el.prog.hidden = v < 0; el.progI.style.width = Math.max(0, v) + "%"; });
  const c = s.chin, lv = !c.seen ? "x" : c.lv > 0 ? "2" : "0";
  if (set("chin", lv + (c.lv > 1 ? "+" : ""), () => { el.chinT.textContent = !c.seen ? "הסנטר מוסתר" : c.lv > 1 ? "סנטר גבוה" : c.lv > 0 ? "סנטר עולה" : "סנטר תקין"; })) { el.chin.dataset.lv = lv; }
  const up = c.seen ? Math.max(0, Math.min(35, c.up)) : 0;
  set("bar", Math.round(up), (v) => { el.bar.style.width = (c.seen ? Math.max(4, (v / 35) * 100) : 0) + "%"; el.head.setAttribute("transform", `rotate(${v * 1.3} 52 60)`); });
  if (s.foot && !el.info.textContent && !el.h.classList.contains("hit")) note("רגל הפוכה", 900);
}
export function paintMenu(m, title, gest, frac, pick) { // תפריט בסוף סט: הרמת יד, קול או לחיצה
  el.menu.hidden = !title; if (!title) { last.menu = null; return; }
  const sub = m?.words ? m.words.join(" · ") + (m.note ? `${m.words.length ? "<br>" : ""}${m.note}` : "") : ""; // תרגול חופשי: מה זוהה, ומה לא תאם לבקשה
  set("menu", title + sub + (m ? m.opts.map((o) => o.label).join() : ""), () => {
    el.menu.innerHTML = `<h2>${title}</h2>` + (sub ? `<p>${sub}</p>` : "") + (m ? m.opts.map((o, i) => `<button data-i="${i}"><i></i><b>${o.label}</b><small>${gest[o.g]} למעלה</small></button>`).join("") : "");
    el.menu.querySelectorAll("button").forEach((b) => (b.onclick = () => pick(m.opts[+b.dataset.i])));
  });
  if (m) el.menu.querySelectorAll("button i").forEach((x, i) => (x.style.width = m.g === m.opts[i].g ? Math.round(100 * frac) + "%" : "0"));
}
export function chooser(box, get, setS) { // בחירת מסך במסך הבית, עם תצוגה מוקטנת של כל אחד
  const mini = { 1: '<i class="a"></i><b>הוק</b><u></u>', 2: '<i class="a"></i><b>הוק</b><s></s><u></u>' };
  box.innerHTML = SCREENS.map(([k, t, d]) => `<button data-v="${k}" aria-pressed="false"><span class="mini m${k}">${mini[k]}</span><b>${t}</b><small>${d}</small></button>`).join("");
  const paint = () => box.querySelectorAll("button").forEach((b) => b.setAttribute("aria-pressed", b.dataset.v === get()));
  box.onclick = (e) => { const b = e.target.closest("button"); if (b) { setS(b.dataset.v); paint(); } }; paint();
}
