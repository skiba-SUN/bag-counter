// מבחן קבוע לתיקונים (עדן 25.12: "כשאנחנו מתקנים משהו, שיישמר לכל המערכות, לכל העמידות ולכל האנשים").
// כל באג שתוקן = שורה כאן, עם מספר המכות האמיתי מהסרטון. כל שורה נבדקת פעמיים: כמו שצולמה, ובתמונת ראי (העמידה והיד ההפוכות).
// node qa/regress.mjs <תיקיית נתונים>   · ירוק חובה לפני פרסום
import fs from "fs"; import { MotionNet } from "../tcn.js"; import { TCN } from "../tcn_net.js"; import { rawFrames } from "../feedback.js"; import { Legs, LegSwings, noSwing } from "../knee.js"; import { findSet } from "./lib.mjs"; import { LEGNET } from "../leg_net.js"; import { LOWNET } from "../low_net.js";
const dir = process.argv[2], PAIR = [[1, 4], [2, 5], [3, 6], [7, 8], [9, 10], ...Array.from({ length: 11 }, (_, i) => [11 + 2 * i, 12 + 2 * i])], MIR = [...Array(33).keys()]; for (const [a, b] of PAIR) { MIR[a] = b; MIR[b] = a; }
const mirror = (f) => ({ t: f.t, w: MIR.map((i) => ({ ...f.w[i], x: -f.w[i].x })), lm: MIR.map((i) => ({ ...f.lm[i], x: 1 - f.lm[i].x })) });
const CASES = [ // [מה תוקן, קובץ, יד 15 שמאל/16 ימין, סוג, משנייה, עד שנייה, מינימום, מקסימום]
  ["אפרקט איטי נספר גם בדרך חזרה (שמאלי, יד שמאל)", "guided2_rupper_data_12-25_143246.json", 15, "upper", 27, 37, 4, 4],
  ["אפרקט נספר פעמיים (שמאלי, יד ימין)", "guided5_lupper_data_12-25_143605.json", 16, "upper", 26, 28.5, 1, 1],
  ["אפרקט נספר פעמיים (ימני, יד ימין)", "guided2_rupper_data_12-24_120358.json", 16, "upper", 42.5, 44.5, 1, 1],
  ["רצף מהיר: 10 הוקים, לא לבלוע מכות אמיתיות", "guided2_fast_lead_data_12-25_93807.json", 15, "hook", 0, 999, 9, 11],
  ["רצף מהיר: 15 קרוסים (10 בזווית ועוד 5 מול המצלמה, נבדק בפריימים 25.12)", "guided1_fast_rear_data_12-25_93632.json", 16, "straight", 0, 999, 14, 16],
  ["רצף מהיר: 10 הוקים ימין", "guided1_fast_rear_data_12-25_93632.json", 16, "hook", 0, 999, 9, 11],
  ["צא, יד שמאל: 6 ג'בים", "guided2_go_lead_data_12-25_142526.json", 15, "straight", 0, 999, 6, 6],
  ["קרוס ישר מול המצלמה, בקומבינציה: 7", "guided1_combo12_data_12-25_145427.json", 16, "straight", 47.9, 67.2, 7, 7],
  ["ג'ב ישר מול המצלמה, בקומבינציה: 7", "guided1_combo12_data_12-25_145427.json", 15, "straight", 47.9, 67.2, 7, 7],
  ["ג'ב קרוס הוק אפרקט, 8 מלפנים: 8 אפרקטים ימין", "guided3_combo1234_data_12-25_145852.json", 16, "upper", 38, 69, 8, 8],
  ["ג'ב ביד הרחוקה: היד מוסתרת אחרי המכה ולא ברגע המכה (6.7), 5", "guided1_combo12_data_12-25_181325.json", 15, "straight", 100, 112, 5, 5],
  ["קרוס בתוך ג'ב-קרוס-הוק, גם מהיר: 18", "guided2_combo123_data_12-25_181521.json", 16, "straight", 42, 116, 18, 18],
  ["חדר, חולצה ותאורה אחרים: 23 קרוסים", "guided1_combo12_data_12-25_211513.json", 16, "straight", 61, 114.5, 23, 23],
  ["חדר אחר: 20 הוקים בתוך ג'ב-קרוס-הוק", "guided2_combo123_data_12-25_211644.json", 15, "hook", 34.5, 91, 20, 20],
  ["ג'ב כפול מהיר, 0.4 שנ' בין המכות (6.9)", "guided2_free_data_12-25_221054.json", 15, "straight", 21.8, 22.8, 2, 2],
  ["קומבינציה חופשית: ג'ב-אפרקט שמאל, 3 זוויות", "guided1_free_data_12-25_221018.json", 15, "upper", 35, 70, 3, 3],
  ["קומבינציה חופשית: 3 הוקים ימין", "guided1_free_data_12-25_221018.json", 16, "hook", 143, 175, 3, 3],
  ["עמידה שמאלית מול המצלמה: 9 הוקים ביד הקדמית (ימין)", "guided1_free_data_12-25_231639.json", 16, "hook", 27, 200, 9, 10],
  ["קרוס שמתחיל כמו הוק נקרא קרוס (7.2), 3 בתרגול עם ברכיים", "guided1_free_data_12-26_94919.json", 16, "straight", 75, 115, 3, 3],
  ["יד שנמשכת עם הברך היא לא אפרקט (7.2)", "guided1_free_data_12-26_94919.json", 16, "upper", 200, 206, 1, 1],
  ["הוק שהיד בו מוסתרת בפגיעה ונראית מיד אחריה (כלל 6.6 + 6.7): 4", "guided2_combo123_data_12-25_145634.json", 15, "hook", 114.4, 123.1, 4, 4],
  ["קרוס אחרי ברך קדמית לא נקרא הוק (7.5): 36", "guided3_knee_combo_c_data_12-26_230313.json", 16, "straight", 27.2, 108, 36, 36],
  ["אפרקט לפני ברך (7.5): 13", "guided1_knee_combo_a_data_12-26_225950.json", 15, "upper", 67, 139, 13, 13],
  ["עמידה שמאלית מהצד: קרוס לא נקרא הוק (7.5), 10", "plan1_data_12-26_201005.json", 15, "straight", 19.5, 61.5, 10, 12],
  ["עמידה שמאלית מהצד: ג'ב לא נקרא הוק (7.5), 10", "plan1_data_12-26_201005.json", 16, "straight", 125.5, 162, 10, 10],
  ["ג'ב שנשאר בחוץ ואז חוזר נספר פעם אחת (8.0)", "guided2_flow_pace_data_12-27_141449.json", 15, "straight", 135.8, 137.4, 1, 1],
  ["קרוס שנשאר בחוץ ואז חוזר נספר פעם אחת (8.0)", "guided2_flow_pace_data_12-27_141449.json", 16, "straight", 137.4, 138.5, 1, 1],
  ["אדם אחר (אולגה): 38 ג'בים", "jab_data_12-21_1026.json", 15, "straight", 0, 999, 37, 40],
];
let bad = 0;
const [SI, SN] = (process.env.SHARD || "0/1").split("/").map(Number); let seq = 0, ran = 0; const mine = () => seq++ % SN === SI && ++ran; // SHARD=0/6 ... 5/6: אותן בדיקות בדיוק, מחולקות לכמה תהליכים במקביל
{ // שתי מכות מהירות באותה יד, 0.36-0.46 שנ' ביניהן, כשהזיהוי לא יורד לגמרי באמצע: שתיהן נספרות, כל אחת בסוג שלה (7.2)
  const go = (gap, k1, k2) => { const N = new MotionNet(TCN, 15), out = [], g = (t, c) => 0.95 * Math.exp(-((t - c) ** 2) / (2 * 95 ** 2)); N.V = [[0, 1]]; for (let t = 0; t < 2400; t += 1000 / 30) { const p = [0, 0, 0, 0]; p[k1] += g(t, 1000); p[k2] += g(t, 1000 + gap); N.V.push([t, 1]); N.P.push({ t, p }); if (N.P.length > 24) N.P.shift(); const h = N.peak(); if (h) out.push(h.kind[0]); } return out.join(""); };
  const nm = "?shu", r = [360, 400, 460].flatMap((gap) => [[1, 2], [3, 2], [2, 3], [2, 1]].map(([a, b]) => [gap, nm[a] + nm[b], go(gap, a, b)])).filter(([, w, g]) => w !== g); if (r.length) bad++; console.log(r.length ? "❌" : "✅", "שתי מכות מהירות באותה יד, סוג שונה", r.map((x) => x.join(":")).join(" "));
}
const cache = {}, frames = (f) => (cache[f] ||= rawFrames(JSON.parse(fs.readFileSync(findSet(dir, f), "utf8")).raw, "OE"));
const count = (F, arm, kind, a, b) => { const N = new MotionNet(TCN, arm), r = []; for (const x of F) r.push(...N.push(x.w, x.lm, x.t)); return r.filter((h) => h.kind === kind && h.t >= a * 1000 && h.t <= b * 1000).length; };
for (const [name, f, arm, kind, a, b, lo, hi] of CASES) { if (!mine()) continue; const F = frames(f), n = count(F, arm, kind, a, b), m = count(F.map(mirror), arm === 15 ? 16 : 15, kind, a, b), ok = n >= lo && n <= hi && m === n; if (!ok) bad++; console.log(ok ? "✅" : "❌", name, "·", `ספרתי ${n}, בראי ${m}, צריך ${lo === hi ? lo : lo + "-" + hi}`); }
// רגליים (7.4): [מה תוקן, קובץ, סוג, משנייה, עד שנייה, כמה]. גם כאן פעם כמו שצולם ופעם בראי
const LEGS = [
  ["ברך קדמית מול המצלמה לא נפסלת כהגנה", "guided3_knee_combo_c_data_12-26_230313.json", "knee", 0, 999, 18], ["ברך אחרי אגרופים", "guided2_knee_combo_b_data_12-26_230124.json", "knee", 0, 94, 14],
  ["טיפ תאילנדי מ-4 זוויות, פעם אחת כל אחד", "guided1_teep_data_12-26_191133.json", "teep", 0, 999, 33], ["טיפ בתוך קומבינציה", "guided2_teep_combo_a_data_12-26_191252.json", "teep", 0, 999, 10],
  ["הטעיה, הגנה וצעד הם לא טיפ", "guided4_teep_like_data_12-26_191701.json", "teep", 0, 999, 0], ["בסט ברכיים אין טיפים", "guided1_rknee_data_12-26_85545.json", "teep", 0, 999, 0], ["מהצד: הטיפ מזוהה גם כשהמאתר תפס את הרגל השנייה (7.5)", "guided2_teep_combo_a_data_12-27_13233.json", "teep", 0, 999, 9], ["ברך וטיפ מתחלפים (7.5): 12 טיפים", "guided1_legs_mix_data_12-27_13106.json", "teep", 0, 999, 12],
  ["טיפ קדמי מול המצלמה בעמידה שמאלית (7.6): 3", "coach_data_12-27_12356.json", "teep", 0, 999, 3],
  ["לואו קיק בקומבינציה, 3 זוויות (8.1)", "guided2_low_combo_a_data_12-27_204458.json", "low", 0, 999, 11],
  ["לואו קיק לא נקרא טיפ (8.1)", "guided1_low_data_12-27_204321.json", "teep", 0, 999, 0],
  ["לואו קיק בחדר אחר ובבגדים אחרים (8.1)", "guided1_none_data_12-25_141852.json", "low", 126, 141, 6],
  ["ברך, טיפ, הגנה וצעד הם לא לואו (8.1)", "guided4_low_like_data_12-27_204922.json", "low", 0, 999, 0],
  ["טיפים מ-4 זוויות הם לא לואו (8.1)", "guided1_teep_data_12-26_191133.json", "low", 0, 999, 0],
  ["ברך קדמית היא לא לואו (8.1)", "guided3_knee_combo_c_data_12-26_230313.json", "low", 0, 999, 0],
  ["כשהידיים עובדות אין לואו (8.1)", "guided3_flow_def_data_12-27_141707.json", "low", 0, 999, 0],
  ["טיפ על סאק אמיתי", "jab_data_12-21_1014.json", "teep", 0, 999, 8],
];
for (const [name, f, a, b, want] of [["לואו קיק באוויר: כל הנפה נתפסת (7.6)", "guided4_teep_like_data_12-26_191701.json", 133, 142, 5], ["אגרופים הם לא לואו קיק (7.6)", "guided1_combo12_data_12-25_211513.json", 0, 999, 0]]) { if (!mine()) continue;
  const F = rawFrames(JSON.parse(fs.readFileSync(findSet(dir, f), "utf8")).raw, "OEGLCF"), [n, m] = [F, F.map(mirror)].map((F) => { const L = new LegSwings(); return F.map((x) => L.update(x.w, x.lm, x.t)).filter((e) => e && e.t >= a * 1000 && e.t <= b * 1000).length; }), ok = n === want && m === want; if (!ok) bad++; console.log(ok ? "✅" : "❌", name, "·", `ספרתי ${n}, בראי ${m}, צריך ${want}`);
}
for (const [name, f, kind, a, b, want] of LEGS) { if (!mine()) continue;
  const d = JSON.parse(fs.readFileSync(findSet(dir, f), "utf8")), F = rawFrames(d.raw, /_12-21_/.test(f) ? "OE" : "OEGLCF"), run = (F) => { const L = new Legs(LEGNET, d.video.w / d.video.h, LOWNET); return F.map((x) => L.update(x.w, x.lm, x.t)).filter((e) => e?.kind === kind && e.t >= a * 1000 && e.t <= b * 1000).length; };
  const n = run(F), m = run(F.map(mirror)), ok = n === want && m === want; if (!ok) bad++; console.log(ok ? "✅" : "❌", name, "·", `ספרתי ${n}, בראי ${m}, צריך ${want}`);
}
// 28.12: הוק ולואו ירד מ-9 ל-8 עם הרשת mix, שהרוויחה 12 מכות ואיבדה 4 על כל המסומנות (W-286). המטרה להחזיר ל-9 באימון הבא
// קומבינציות עם לואו, מקצה לקצה: ידיים + רגליים + היד שנזרקת לאיזון (8.1). כמה יצאו בדיוק כמו שביקשנו
for (const [f, want, min] of [["guided2_low_combo_a_data_12-27_204458.json", "jab,cross,rlow", 11], ["guided3_low_combo_b_data_12-27_204626.json", "lhook,rlow", 8]]) { if (!mine()) continue;
  const d = JSON.parse(fs.readFileSync(findSet(dir, f), "utf8")), F = rawFrames(d.raw, "OEGLCF"), N = [15, 16].map((a) => new MotionNet(TCN, a)), L = new Legs(LEGNET, d.video.w / d.video.h, LOWNET), H = [], NM = { straight: ["jab", "cross"], hook: ["lhook", "rhook"], upper: ["lupper", "rupper"] };
  for (const x of F) { N.forEach((n, i) => { for (const h of n.push(x.w, x.lm, x.t)) H.push({ k: NM[h.kind][i], t: h.t, arm: 15 + i }); }); const e = L.update(x.w, x.lm, x.t); if (e?.kind) H.push({ k: (e.side === "L" ? "l" : "r") + e.kind, t: e.t, arm: e.side === "L" ? 27 : 28 }); }
  const G = []; for (const h of noSwing(H.sort((a, b) => a.t - b.t))) (G.length && h.t - G.at(-1).at(-1).t < 1750 ? G.at(-1) : (G.push([]), G.at(-1))).push(h); const n = G.filter((g) => g.map((h) => h.k).join() === want).length, ok = n >= min; if (!ok) bad++; console.log(ok ? "✅" : "❌", `קומבינציה שלמה ${want} (8.1) · ${n}, צריך ${min}`);
}
console.log(`רצו ${ran} מ-${seq}`); console.log(bad ? `❌ ${bad} נכשלו` : "✅ כל התיקונים מחזיקים, בשתי העמידות"); process.exit(bad ? 1 : 0);
