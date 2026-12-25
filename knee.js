// ברכיים (עדן 25.12.2026), שלב ההקלטה. כלל פשוט רק כדי לצפצף ולרשום מתי הברך עלתה. הסוג = מה שביקשנו. רשת לרגליים תאומן מההקלטות
// גובה = כמה הברך מתחת לאגן, באורכי גו. בעמידה 0.65-0.75, בעיטה נמוכה סביב 0.3, ברך מגיעה לגובה האגן (נמדד על הסטים מ-25.12)
export const LEG = { L: [23, 25, 27], R: [24, 26, 28] }, isKnee = (k) => /knee/.test(k || "");
export const kneeLow = (w, [h, k]) => (w[k].y - w[h].y) / (Math.hypot(...["x", "y", "z"].map((c) => (w[11][c] + w[12][c] - w[23][c] - w[24][c]) / 2)) || 1);
export class KneeWatch {
  constructor(leg, o = {}) { this.leg = leg; this.o = { up: 0.3, diff: 0.3, down: 0.15, gap: 300, ...o }; this.reset(); this.last = -1e9; }
  reset() { this.min = null; }
  // מחזיר { t } כשהברך התחילה לרדת. diff: הרגל השנייה נשארה למטה, כדי שירידה בברכיים לא תיספר
  update(w, now) {
    const o = this.o, a = kneeLow(w, this.leg), b = kneeLow(w, this.leg === LEG.L ? LEG.R : LEG.L);
    if (!this.min) { if (a < o.up && b - a > o.diff && now - this.last > o.gap) this.min = { a, t: now }; return null; }
    if (a < this.min.a) this.min = { a, t: now };
    if (a < this.min.a + o.down) return null;
    const t = this.min.t; this.min = null; this.last = now; return { t };
  }
}
