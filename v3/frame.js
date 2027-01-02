// 9.7: האגרוף יוצא מהתמונה (אור, 31.12: 23 ו-33 פעמים בשתי הקלטות שנפלו, 0 עד 2 בטובות). יד שלא צולמה אי אפשר לזהות, אז מבקשים לזוז.
// בלי DOM. נבדק ב-qa/frame.mjs על ההקלטות עצמן
export const EDGE = { win: 15000, need: 3, calm: 500, gap: 20000, max: 3 };
export class Edge {
  constructor() { this.out = {}; this.hits = []; this.lastOut = -1e9; this.said = -1e9; this.n = 0; }
  // true = לומר עכשיו "חצי צעד אחורה". free = אף אחד לא מדבר עכשיו
  see(lm, now, free = true) {
    for (const i of [15, 16]) { const x = lm[i].x, o = x < 0 || x > 1; if (o) { if (!this.out[i] || now - this.out[i] > 500) this.hits.push(now); this.out[i] = this.lastOut = now; } } // חזרה של רגע לתוך התמונה היא אותה יציאה
    while (this.hits[0] < now - EDGE.win) this.hits.shift();
    if (!free || this.hits.length < EDGE.need || now - this.lastOut < EDGE.calm || now - this.said < EDGE.gap || this.n >= EDGE.max) return false; // לא באמצע קומבינציה, ולא נודניק
    this.said = now; this.n++; this.hits = []; return true;
  }
}

// 9.7: טלפון שנשען לאחור הרבה. אור, 31.12: 80 מעלות, וג'ב-קרוס ישר מול המצלמה יצא 1 מ-7. אחרי יישור הנקודות לפי החיישן 6 מ-7, וכל הקומבינציות שלו 25 לפני, 33 אחרי.
// בטווח הרגיל (87 עד 103) היישור לא שינה כלום על 1,380 מכות, לכן שם לא נוגעים. tilt = beta (90 = ישר), במצלמה אחורית הכיוון הפוך
export const LEVEL = { from: 86, to: 92 };
export function levelDeg(tilt, cam, portrait) { if (!portrait || tilt?.[0] == null) return 0; const b = cam === "user" ? tilt[0] : 180 - tilt[0]; return b < LEVEL.from && b > 55 ? LEVEL.to - b : 0; }
export function level(w, deg) { if (!deg) return w; const a = (deg * Math.PI) / 180, c = Math.cos(a), n = Math.sin(a); return w.map((p) => ({ x: p.x, y: p.y * c - p.z * n, z: p.y * n + p.z * c, visibility: p.visibility })); }
