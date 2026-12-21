// משותף ל-replay ול-bench: קריאת סשן מוקלט, והמסננים של האפליקציה (גוף בפריים, אותו בן אדם, שורש כף היד נראה)
import { bodyCheck, Tracker, vis } from "../counters.js";
// שלבים: F מסגרת, G גארד, L לימוד, C ספירה לאחור, O סופרים, E הגיע ליעד
export const loadFrames = (m) => m.raw.filter((r) => r[2]).map(([t, ph, lm, w]) => ({ t, ph, lm: lm.map(([x, y, v]) => ({ x, y, visibility: v })), w: w.map(([x, y, z]) => ({ x, y, z })) }));
export function* gated(frames, arm, W, H) {
  const trk = new Tracker();
  for (const f of frames) {
    const b = bodyCheck(f.lm, W, H); if (!b.core) continue;
    if (!trk.lock) trk.lockOn(b);
    if (!trk.update([f.lm], W, H, f.t).same || vis(f.lm, arm[2]) <= 0.4) continue;
    yield { f, b };
  }
}
