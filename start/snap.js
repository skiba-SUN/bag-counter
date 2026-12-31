// הצליל של המכה (עדן 26.12.2026: "כדי שזה יישמע כאילו מתי שפגעתי", גם בקומבינציה)
// רשת קטנה נפרדת (snap_net.js, אומנה ב-qa/tcn_train.py עם LA=1 EARLY=1) שמזהה שהיד יוצאת, בלי לחכות לסוף המכה. היא לא סופרת ולא קובעת סוג: זה נשאר לרשת הגדולה
// בדיקה: node qa/snap.mjs <קובץ או תיקייה>
import { MotionNet } from "./tcn.js";
import { SNAP } from "./snap_net.js";
export class Snap {
  constructor(arm) { this.net = new MotionNet(SNAP, arm); this.reset(); }
  reset() { this.net.reset(); this.t = 0; this.armed = this.arm2 = true; this.u = 0; this.last = -1e9; }
  push(w, lm, now, P) { // true = היד בדרך לסוף המכה, להשמיע עכשיו. P = הביטחון של הרשת הגדולה: רשת ביטחון למכה שהקטנה פספסה, כ-0.1 שנ' אחרי השיא
    this.net.push(w, lm, now); let r = false;
    for (const q of this.net.P) { if (q.t <= this.t) continue; this.t = q.t; const s = 1 - q.p[0]; if (s < 0.25) this.armed = true; if (this.armed && s >= 0.8 && now - this.last > 250) { this.armed = false; this.last = now; r = true; } }
    for (const q of P) { if (q.t <= this.u) continue; this.u = q.t; const s = Math.max(q.p[1], q.p[2], q.p[3]); if (s < 0.3) this.arm2 = true; if (this.arm2 && s >= 0.55) { this.arm2 = false; if (!r && now - this.last > 380) { this.last = now; r = true; } } }
    return r;
  }
}
// ארבעה צלילים על אותו רעיון: גוף נמוך + נקישה שנשמעת מעל מוזיקה. b = גוף [מתדר, לתדר, זמן ירידה, דעיכה, עוצמה], n = רעש [סוג, תדר, חדות, דעיכה, עוצמה, השהיה]
const DEF = {
  boom: { b: [190, 52, 0.09, 0.2, 0.9], n: [["bandpass", 2600, 0.8, 0.05, 0.8, 0]] },
  bag: { b: [118, 36, 0.13, 0.34, 1], n: [["lowpass", 850, 0.7, 0.07, 0.9, 0], ["bandpass", 3200, 0.8, 0.012, 0.45, 0]] },
  pad: { b: [270, 115, 0.05, 0.09, 0.55], n: [["bandpass", 1700, 0.6, 0.035, 1.3, 0], ["bandpass", 2300, 0.8, 0.03, 0.7, 0.014]] },
  snap: { b: [340, 68, 0.045, 0.12, 0.8], n: [["highpass", 3400, 0.7, 0.014, 1, 0]] },
};
let noise = null;
export function playHit(ac, kind) {
  const d = DEF[kind], t = ac.currentTime; if (!d) return false; const [f0, f1, sw, dec, vol] = d.b, o = ac.createOscillator(), g = ac.createGain();
  o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(f1, t + sw); g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.001, t + dec); o.connect(g).connect(ac.destination); o.start(t); o.stop(t + dec + 0.01);
  noise ||= (() => { const b = ac.createBuffer(1, 9600, 48000), x = b.getChannelData(0); for (let i = 0; i < x.length; i++) x[i] = Math.random() * 2 - 1; return b; })();
  for (const [type, fr, q, de, v, at] of d.n) { const s = ac.createBufferSource(), f = ac.createBiquadFilter(), h = ac.createGain(); s.buffer = noise; f.type = type; f.frequency.value = fr; f.Q.value = q; h.gain.setValueAtTime(v, t + at); h.gain.exponentialRampToValueAtTime(0.001, t + at + de * 3); s.connect(f).connect(h).connect(ac.destination); s.start(t + at, Math.random() * 0.05); s.stop(t + at + de * 3 + 0.01); }
  return true;
}
