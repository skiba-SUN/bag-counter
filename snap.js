// הצליל של המכה (עדן 26.12.2026: "שהצליל יהיה כשאני בסוף המכה", "לכל מכה שספרת יהיה צליל")
// הרשת מאשרת מכה כ-0.34 שנ' אחרי השיא. כאן מסתכלים על הביטחון שלה לפני האישור: 437 מ-441 מכות נתפסו כ-0.11 שנ' אחרי השיא, עם 5 צלילים מיותרים בסטים של מכות (qa/snap.mjs)
const TK = ["none", "straight", "hook", "upper"];
export class Snap {
  constructor() { this.t = 0; this.armed = true; this.last = -1e9; }
  push(P, now) { // P = הביטחון של MotionNet לכל נקודת זמן. מחזיר את סוג המכה, או null
    let r = null;
    for (const q of P) { if (q.t <= this.t) continue; this.t = q.t; const k = [1, 2, 3].reduce((a, b) => (q.p[b] > q.p[a] ? b : a)), s = q.p[k]; if (s < 0.3) this.armed = true; if (this.armed && s >= 0.55 && now - this.last > 280) { this.armed = false; this.last = now; r = TK[k]; } }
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
