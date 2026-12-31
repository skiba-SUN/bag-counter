// מוזיקה באימון (עדן 25.12.2026). הלולאות נוצרו בקוד (tools/make_music.py): אין בהן הקלטות או לחנים של אחרים
// ext = מוזיקה מאפליקציה אחרת בטלפון: כאן לא מנגנים כלום, והמיקרופון לא נפתח באף שלב
export const MUSIC = [["ext", "מהטלפון שלי", "ספוטיפיי, יוטיוב"], ["techno", "טכנו"], ["trance", "טראנס"], ["dubstep", "דאבסטפ"], ["mizrahi", "מזרחית"], ["off", "בלי מוזיקה"]];
const BPM = { techno: 132, trance: 138, dubstep: 140, mizrahi: 118 }, VOL = { low: 0.12, mid: 0.24, high: 0.42 }, BUF = {};
let src = null, g = null, ac = null, vol = 0, want = 0;
export async function playMusic(ctx, kind, level) {
  stopMusic(); const run = want; if (!BPM[kind] || !ctx) return false;
  let buf; try { buf = BUF[kind] || (await ctx.decodeAudioData(await (await fetch(`music/${kind}.mp3`)).arrayBuffer())); } catch (e) { console.warn("music", kind, e); return false; }
  if (run !== want) return false; // בינתיים עצרו או בחרו סגנון אחר
  for (const k in BUF) if (k !== kind) delete BUF[k]; BUF[kind] = buf; // דקה של מוזיקה פתוחה = כ-20MB, ולכן רק אחת
  ac = ctx; vol = VOL[level] || VOL.mid; g = ctx.createGain(); g.gain.setValueAtTime(0.0001, ctx.currentTime); g.gain.setTargetAtTime(vol, ctx.currentTime, 0.3); g.connect(ctx.destination);
  src = ctx.createBufferSource(); src.buffer = buf; src.loop = true; src.loopStart = 0.1; src.loopEnd = 0.1 + (128 * 60) / BPM[kind]; src.connect(g); src.start(0, 0.1); return true;
}
export function stopMusic() { want++; try { src?.stop(); } catch {} src = null; g?.disconnect(); g = null; }
export function duck(until) { // הקול של המאמן מעל המוזיקה. until = מתי הדיבור נגמר
  if (!g) return; const t = ac.currentTime; g.gain.cancelScheduledValues(t);
  if (until > t) { g.gain.setTargetAtTime(vol * 0.3, t, 0.04); g.gain.setTargetAtTime(vol, until, 0.25); } else g.gain.setTargetAtTime(vol, t, 0.2);
}
export const musicOn = () => !!src;
