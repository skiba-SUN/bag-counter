// תחושת הממשק (עדן 26.12.2026): אור שרץ סביב מה שנבחר, פעימות מהאמצע החוצה, ולחיצה שמתפרקת לקוביות בתלת ממד.
import { drawSpace } from "./space.js";
// הכל מצויר ברזולוציה המלאה של המסך. שום דבר כאן לא רץ בזמן ספירה: הזיהוי קודם.
import { initSky, tickSky } from "./sky.js";
const B = "74,170,225", W = "236,232,224", R = "224,52,43", $ = (id) => document.getElementById(id);
const dpr = () => Math.min(3, devicePixelRatio || 1), calm = () => matchMedia("(prefers-reduced-motion:reduce)").matches, clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x));
const isOn = (b) => b.classList.contains("on") || b.getAttribute("aria-pressed") === "true";

// ---------- המתאר: שתי פינות חתוכות ----------
const corner = (h) => Math.min(14, h / 3);
function outline(w, h, d = 0) { // d = כמה מנופח החוצה
  const c = corner(h) + d * 0.6; return [[c - d, -d], [w + d, -d], [w + d, h - c + d], [w - c + d, h + d], [-d, h + d], [-d, c - d], [c - d, -d]];
}
const trace = (g, P) => { g.beginPath(); P.forEach((p, i) => (i ? g.lineTo(...p) : g.moveTo(...p))); g.closePath(); };

// ---------- האור שרץ סביב הבחירה ----------
const PAD = 22; let run = { el: null, cv: null, key: "" }, runT0 = 0;
function hostOf() { // הבחירה האחרונה. נעלמה מהמסך או צוירה מחדש: מחפשים אותה לפי המקום שלה בקבוצה
  if (run.el?.isConnected && run.el.offsetParent && isOn(run.el)) return run.el;
  const g = run.group && [...document.querySelectorAll(run.group)].find((x) => x.offsetParent); const b = g && [...g.querySelectorAll("button")].find(isOn); return (run.el = b || (run.main?.offsetParent ? run.main : null));
}
export function follow(el, group) { run.el = el; run.group = group; runT0 = performance.now(); }
export const setMain = (el) => { run.main = el; };
function tickRun(now) {
  const el = hostOf(); if (!el) { run.cv?.remove(); return; }
  const w = el.offsetWidth, h = el.offsetHeight, k = dpr(), c = (run.cv ||= Object.assign(document.createElement("canvas"), { className: "fxrun" })); c.setAttribute("aria-hidden", "true");
  if (c.parentNode !== el) el.appendChild(c);
  const W2 = Math.round((w + PAD * 2) * k), H2 = Math.round((h + PAD * 2) * k); if (c.width !== W2 || c.height !== H2) { c.width = W2; c.height = H2; Object.assign(c.style, { width: w + PAD * 2 + "px", height: h + PAD * 2 + "px", left: -PAD - el.clientLeft + "px", top: -PAD - el.clientTop + "px" }); }
  const g = c.getContext("2d"), t = (now - runT0) / 1000, main = el === run.main, col = main ? R : B; g.setTransform(k, 0, 0, k, PAD * k, PAD * k); g.clearRect(-PAD, -PAD, w + PAD * 2, h + PAD * 2);
  g.lineJoin = "miter"; g.globalCompositeOperation = "lighter";
  for (let i = 0; i < 2; i++) { const q = (t / 2.8 + i / 2) % 1, e = 1 - (1 - q) ** 2, d = -h / 2 + 2 + e * (h / 2 + 15); trace(g, outline(w, h, d)); g.lineWidth = 1; g.strokeStyle = `rgba(${col},${Math.sin(q * 3.1416) * (d < 0 ? 0.13 : 0.4)})`; g.stroke(); } // הפעימה: מהאמצע החוצה
  const P = outline(w, h), S = P.slice(1).map((p, i) => Math.hypot(p[0] - P[i][0], p[1] - P[i][1])), L = S.reduce((a, b) => a + b, 0);
  const at = (s) => { s = ((s % L) + L) % L; let i = 0; while (s > S[i]) s -= S[i++]; const f = s / S[i]; return [P[i][0] + (P[i + 1][0] - P[i][0]) * f, P[i][1] + (P[i + 1][1] - P[i][1]) * f]; };
  const head = (t / 3.4) * L, tail = L * 0.36, n = 56; g.lineCap = "butt";
  for (let i = 0; i < n; i++) { const a = (i + 1) / n, s0 = head - tail * (1 - i / n), p = at(s0), q = at(s0 + tail / n), e = a * a; g.beginPath(); g.moveTo(...p); g.lineTo(...q); g.strokeStyle = `rgba(${col},${e * 0.2})`; g.lineWidth = 7; g.stroke(); g.strokeStyle = `rgba(${a > 0.86 ? W : col},${e})`; g.lineWidth = 1 + e; g.stroke(); }
  const p = at(head), f = g.createRadialGradient(...p, 0, ...p, 11); f.addColorStop(0, `rgba(${W},.9)`); f.addColorStop(0.2, `rgba(${col},.55)`); f.addColorStop(1, `rgba(${col},0)`); g.fillStyle = f; g.fillRect(p[0] - 11, p[1] - 11, 22, 22);
}

// ---------- הקוביות (WebGL) ----------
const VS = `attribute vec3 p,n;attribute vec4 a,b;uniform vec2 V;uniform float t,m,s;uniform vec2 o;varying vec3 vC;varying float vL;varying vec2 vU;varying float vF;
mat3 rot(vec3 x,float a){x=normalize(x);float c=cos(a),q=sin(a),k=1.-c;return mat3(c+x.x*x.x*k,x.y*x.x*k+x.z*q,x.z*x.x*k-x.y*q,x.x*x.y*k-x.z*q,c+x.y*x.y*k,x.z*x.y*k+x.x*q,x.x*x.z*k+x.y*q,x.y*x.z*k-x.x*q,c+x.z*x.z*k);}
void main(){float r=b.z,r2=fract(r*57.3),r3=fract(r*131.7),q;vec3 c;float k;vec3 ax=vec3(r-.5,r2-.5,r3-.4);float an=0.;
if(m<.5||m>1.5){float d=length(a.xy-o);float T=m>1.5?(.62-t):t;q=clamp((T-d*.00042-r*.07)/.6,0.,1.);float e=q*q*(3.-2.*q);vec2 D=normalize(a.xy-o+vec2(r-.5,r2-.5)*30.);
c=vec3(a.xy+D*(14.+80.*r2)*e+vec2(sin(q*5.+r*20.),cos(q*4.+r2*20.))*14.*e+vec2(0.,-46.*e*e),(60.+330.*r3)*e*e);k=1.-smoothstep(.35,1.,q);an=e*(2.+6.*r);vF=smoothstep(0.,.18,q)*(1.-smoothstep(.18,.6,q));}
else{q=clamp((t-r*.12)/.34,0.,1.);float e=q*q*(3.-2.*q),h=sin(q*3.14159);c=vec3(mix(b.xy,a.xy,e)+vec2(r2-.5,r3-.5)*22.*h,h*(10.+90.*r3));k=(.22+.75*r2*r2)*smoothstep(0.,.15,q)*(1.-smoothstep(.82,1.,q));an=h*5.*(r+.3);vF=.25+.75*h*r3;}
mat3 M=rot(ax,an);vec3 w=c+M*(p*s*k);vL=.42+.58*max(0.,dot(M*n,normalize(vec3(-.35,-.55,.8))));float z=800./(800.-w.z);vec2 mid=V*.5;vec2 S=mid+(w.xy-mid)*z;vU=a.zw;gl_Position=vec4(S.x/V.x*2.-1.,1.-S.y/V.y*2.,-w.z/1000.,1.);}`;
const FS = `precision highp float;varying float vL;varying vec2 vU;varying float vF;uniform sampler2D x;uniform vec3 col;uniform float m;void main(){vec4 c=texture2D(x,vU);if(m<.5||m>1.5){if(c.a<.08)discard;vec3 k=mix(c.rgb/max(c.a,.01),mix(col,vec3(.925,.91,.878),vF*.4),vF*.8);gl_FragColor=vec4(k*vL,1.);}else gl_FragColor=vec4(mix(col,vec3(.925,.91,.878),(vF-.5)*.7)*(.25+.55*vL+.4*vF),1.);}`;
let G = null, bursts = [];
function gl() {
  if (G) return G; const c = Object.assign(document.createElement("canvas"), { id: "fxgl" }); c.setAttribute("aria-hidden", "true"); document.body.appendChild(c);
  const g = c.getContext("webgl", { antialias: true, premultipliedAlpha: true }); if (!g) return (G = { c, g: null });
  const sh = (t, s) => { const x = g.createShader(t); g.shaderSource(x, s); g.compileShader(x); if (!g.getShaderParameter(x, g.COMPILE_STATUS)) console.warn("fx shader", g.getShaderInfoLog(x)); return x; }, p = g.createProgram(); g.attachShader(p, sh(g.VERTEX_SHADER, VS)); g.attachShader(p, sh(g.FRAGMENT_SHADER, FS)); g.linkProgram(p); g.useProgram(p);
  const A = {}, U = {}; for (const k of ["p", "n", "a", "b"]) { A[k] = g.getAttribLocation(p, k); } for (const k of ["V", "t", "m", "s", "o", "x", "col"]) U[k] = g.getUniformLocation(p, k);
  c.addEventListener("webglcontextlost", (e) => { e.preventDefault(); c.remove(); G = null; bursts = []; }); g.enable(g.DEPTH_TEST); return (G = { c, g, A, U });
}
const CUBE = (() => { const o = []; for (const [n, u, v] of [[[0, 0, 1], [1, 0, 0], [0, 1, 0]], [[1, 0, 0], [0, 0, -1], [0, 1, 0]], [[-1, 0, 0], [0, 0, 1], [0, 1, 0]], [[0, 1, 0], [1, 0, 0], [0, 0, -1]], [[0, -1, 0], [1, 0, 0], [0, 0, 1]], [[0, 0, -1], [-1, 0, 0], [0, 1, 0]]]) for (const [a, b] of [[-1, -1], [1, -1], [1, 1], [-1, -1], [1, 1], [-1, 1]]) o.push(...n.map((x, i) => (x + u[i] * a + v[i] * b) / 2), ...n); return o; })();
// mode 0: מתפרק · 1: עף מהבחירה הישנה לחדשה · 2: נבנה מקוביות
function burst({ pic, box, from, at, mode = 0, col = [0.29, 0.667, 0.882], max = 1500, delay = 0 }) {
  if (calm()) return; const X = gl(), g = X.g; if (!g || box.width < 8) return;
  const s = Math.max(3, Math.sqrt((box.width * box.height) / max)), nx = Math.max(1, Math.round(box.width / s)), ny = Math.max(1, Math.round(box.height / s)), f = from || box, d = new Float32Array(nx * ny * 36 * 14); let k = 0;
  for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) { const u = (i + 0.5) / nx, v = (j + 0.5) / ny, r = Math.random(), q = [box.left + u * box.width, box.top + v * box.height, u, v, f.left + u * f.width, f.top + v * f.height, r, 0]; for (let e = 0; e < 36; e++) { for (let z = 0; z < 6; z++) d[k++] = CUBE[e * 6 + z]; for (let z = 0; z < 8; z++) d[k++] = q[z]; } }
  const buf = g.createBuffer(); g.bindBuffer(g.ARRAY_BUFFER, buf); g.bufferData(g.ARRAY_BUFFER, d, g.STREAM_DRAW); const tx = g.createTexture(); g.bindTexture(g.TEXTURE_2D, tx); g.pixelStorei(g.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
  for (const [a, b] of [[g.TEXTURE_WRAP_S, g.CLAMP_TO_EDGE], [g.TEXTURE_WRAP_T, g.CLAMP_TO_EDGE], [g.TEXTURE_MIN_FILTER, g.LINEAR], [g.TEXTURE_MAG_FILTER, g.LINEAR]]) g.texParameteri(g.TEXTURE_2D, a, b);
  g.texImage2D(g.TEXTURE_2D, 0, g.RGBA, g.RGBA, g.UNSIGNED_BYTE, pic || Object.assign(document.createElement("canvas"), { width: 1, height: 1 }));
  bursts.push({ buf, tx, n: nx * ny * 36, s: Math.max(box.width / nx, box.height / ny) * 1.02, o: at || [box.left + box.width / 2, box.top + box.height / 2], mode, col, t0: performance.now() + delay, life: mode === 1 ? 560 : 800 }); wake();
}
function tickGl(now) {
  if (!G?.g) return; const { c, g, A, U } = G, live = bursts.filter((b) => now - b.t0 < b.life); for (const b of bursts) if (!live.includes(b)) { g.deleteBuffer(b.buf); g.deleteTexture(b.tx); } bursts = live;
  c.style.display = live.length ? "block" : "none"; if (!live.length) return;
  const k = dpr(), w = innerWidth, h = innerHeight; if (c.width !== Math.round(w * k) || c.height !== Math.round(h * k)) { c.width = Math.round(w * k); c.height = Math.round(h * k); }
  g.viewport(0, 0, c.width, c.height); g.clearColor(0, 0, 0, 0); g.clear(g.COLOR_BUFFER_BIT | g.DEPTH_BUFFER_BIT);
  for (const b of live) { if (now < b.t0) continue; g.bindBuffer(g.ARRAY_BUFFER, b.buf); let o = 0; for (const [n, z] of [["p", 3], ["n", 3], ["a", 4], ["b", 4]]) { g.enableVertexAttribArray(A[n]); g.vertexAttribPointer(A[n], z, g.FLOAT, false, 56, o); o += z * 4; } g.bindTexture(g.TEXTURE_2D, b.tx); g.uniform2f(U.V, w, h); g.uniform1f(U.t, (now - b.t0) / 1000); g.uniform1f(U.m, b.mode); g.uniform1f(U.s, b.s); g.uniform2f(U.o, ...b.o); g.uniform3f(U.col, ...b.col); g.drawArrays(g.TRIANGLES, 0, b.n); }
}
function snap(el, r) { // תמונה חדה של הכפתור כמו שהוא נראה עכשיו, כדי שהקוביות יישאו את הטקסט שלו
  const k = dpr(), c = Object.assign(document.createElement("canvas"), { width: Math.max(1, Math.round(r.width * k)), height: Math.max(1, Math.round(r.height * k)) }), g = c.getContext("2d"), main = el.classList.contains("go"); g.scale(k, k);
  trace(g, outline(r.width, r.height)); g.fillStyle = main ? "#8d1d17" : isOn(el) ? "#17496a" : "#0b1c28"; g.fill(); g.lineWidth = 3; g.strokeStyle = main ? `rgb(${R})` : `rgb(${B})`; g.stroke();
  const T = document.createTreeWalker(el, NodeFilter.SHOW_TEXT), q = document.createRange(); let n; g.textAlign = "center"; g.textBaseline = "middle"; g.fillStyle = `rgb(${W})`; g.direction = "rtl";
  while ((n = T.nextNode())) { const s = getComputedStyle(n.parentElement); g.font = `${s.fontWeight} ${s.fontSize} ${s.fontFamily}`; for (const m of n.data.matchAll(/\S+/g)) { q.setStart(n, m.index); q.setEnd(n, m.index + m[0].length); const z = q.getBoundingClientRect(); if (z.width) g.fillText(m[0], z.left - r.left + z.width / 2, z.top - r.top + z.height / 2); } }
  return c;
}

// ---------- השער: המסך החדש נפתח מקו אור, מהמקום שנגעת בו ----------
let touchY = 0, gateN = 0;
export function gate(root) {
  if (calm()) return; const y = clamp(touchY || innerHeight / 2, 60, innerHeight - 60), T = $("fxT"), D = $("fxD"), e = "cubic-bezier(.65,0,.12,1)", o = { duration: 460, easing: e, fill: "both" }; gateN++;
  T.style.height = y + "px"; D.style.top = y + "px"; T.style.display = D.style.display = "block"; const my = gateN;
  T.animate([{ transform: "none" }, { transform: `translateY(${-y - 6}px)` }], o); D.animate([{ transform: "none" }, { transform: `translateY(${innerHeight - y + 6}px)` }], o).onfinish = () => { if (my === gateN) T.style.display = D.style.display = "none"; };
  let i = 0; for (const x of root?.children || []) { const r = x.getBoundingClientRect(); if (!r.height || r.top > innerHeight || r.bottom < 0) continue; if (i > 9) break; x.animate([{ opacity: 0, transform: `translateY(${r.top > y ? 26 : -26}px)` }, { opacity: 1, transform: "none" }], { duration: 420, delay: 90 + i++ * 34, easing: "cubic-bezier(.1,.9,.2,1)", fill: "backwards" }); }
  tone("gate");
}

// ---------- צלילי ממשק ----------
let audio = () => null; // מחזיר ערוץ קול רק כשמותר: כשהמוזיקה מהטלפון לא פותחים ערוץ בלחיצה, כי זה עלול לעצור אותה
function tone(k) {
  const a = audio(); if (!a) return; try { const t = a.currentTime, o = (ty, f0, f1, d, v, w = 0) => { const s = a.createOscillator(), g = a.createGain(); s.type = ty; s.frequency.setValueAtTime(f0, t + w); s.frequency.exponentialRampToValueAtTime(f1, t + w + d); g.gain.setValueAtTime(0.0001, t + w); g.gain.linearRampToValueAtTime(v, t + w + 0.006); g.gain.exponentialRampToValueAtTime(0.0001, t + w + d); s.connect(g).connect(a.destination); s.start(t + w); s.stop(t + w + d + 0.02); };
    if (k === "tap") o("triangle", 1700, 900, 0.05, 0.05); if (k === "pick") { o("sine", 620, 1240, 0.12, 0.06); o("sine", 1240, 1860, 0.14, 0.035, 0.06); } if (k === "gate") { o("sine", 140, 520, 0.34, 0.05); o("triangle", 2400, 700, 0.3, 0.012); }
  } catch (e) { console.warn("tone", e); }
}

// ---------- לחיצות ----------
const GROUPS = "#planList,.modes,.screens,.shots,.seg", HIT = "button,a.btn,label.file";
function onClick(e) { // לפני שהאפליקציה מגיבה: מצלמים את הכפתור. אחרי: רואים מה השתנה, ומגיבים בהתאם
  const el = e.target.closest?.(HIT); if (!el || el.disabled || el.closest("#hud") || el.id === "pause" || el.id === "stop") return;
  const r = el.getBoundingClientRect(), was = isOn(el) || el.closest(".pl.on"), gr = el.closest(GROUPS), sel = (gr && !was && [...gr.querySelectorAll("button")].find(isOn)) || null, old = sel?.getBoundingClientRect(), n = gateN; touchY = e.clientY || r.top + r.height / 2;
  const at = [e.clientX || r.left + r.width / 2, touchY], pic = calm() ? null : snap(el, r), group = gr && (gr.id ? "#" + gr.id : gr.dataset.key ? `.seg[data-key="${gr.dataset.key}"]` : gr.classList.contains("shots") ? ".shots" : null);
  setTimeout(() => {
    const now = el.isConnected ? el : document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2)?.closest("button"), main = el.classList.contains("go");
    if (gateN !== n) return burst({ pic, box: r, at, col: main ? [0.878, 0.204, 0.169] : undefined }); // עבר מסך: הכפתור מתפרק אל תוך המסך החדש
    if (now && !was && isOn(now) && gr) { tone("pick"); const b = now.getBoundingClientRect(); follow(now, group); return burst({ box: b, from: old && old.bottom > 0 && old.top < innerHeight ? old : { left: at[0] - 4, top: at[1] - 4, width: 8, height: 8 }, mode: 1, max: 300 }); }
    tone("tap"); const f = now || el; f.classList.remove("fire"); void f.offsetWidth; f.classList.add("fire"); setTimeout(() => f.classList.remove("fire"), 420);
  }, 0);
}

// ---------- הדמות במסך הבית ----------
let stage = null;
export function initStage(o) { stage = { ...o, cv: $("floor"), img: $("fig"), at: 0 }; }
export async function setFigure(f, anim = true) { // f = { src, yaw, foot: [x, y] בתוך התמונה, w: רוחב הרצפה ביחס לתמונה }
  if (!stage) return; const s = stage, old = s.f, my = (s.at = performance.now()), im = new Image(); im.src = f.src; try { await im.decode(); } catch (e) { return console.warn("figure", e); } if (s.at !== my) return;
  const shot = () => { const r = s.img.getBoundingClientRect(), k = Math.min(dpr(), 2), c = Object.assign(document.createElement("canvas"), { width: Math.max(1, r.width * k), height: Math.max(1, r.height * k) }); c.getContext("2d").drawImage(s.img, 0, 0, c.width, c.height); return { pic: c, box: r }; };
  const go = anim && old && s.img.offsetParent && !calm(); if (go) { burst({ ...shot(), max: 2600 }); s.img.style.opacity = 0; }
  s.img.src = im.src; s.f = f; if (!go) return; await s.img.decode().catch(() => {}); burst({ ...shot(), mode: 2, max: 2600, delay: 260 }); setTimeout(() => { if (s.at === my) s.img.style.opacity = 1; }, 860);
}
// 5.7: השתקפות וצל מגע מתחת לרגליים (הוצע בשיחת ההדגמה, עדן 27.12). קנבס עומד: מצויר רק כשהדמות או הגודל משתנים
const soles = new Map(); // לכל תמונה: איפה כל כף רגל נוגעת ברצפה, מתוך השקיפות. [[שמאל, ימין, תחתית] ×2, קו ההפרדה], הכול 0 עד 1
function solesOf(img) {
  if (soles.has(img.src)) return soles.get(img.src);
  const H = 420, W = Math.max(8, Math.round((img.naturalWidth / img.naturalHeight) * H)), c = Object.assign(document.createElement("canvas"), { width: W, height: H }), g = c.getContext("2d", { willReadFrequently: true }); g.drawImage(img, 0, 0, W, H);
  const d = g.getImageData(0, 0, W, H).data, on = (i, j) => d[(j * W + i) * 4 + 3] > 140, col = Array.from({ length: W }, (_, i) => { for (let j = H - 1; j > H * 0.5; j--) if (on(i, j)) return j; return 0; });
  let cut = W >> 1, best = 1e9; for (let i = Math.round(W * 0.3); i < W * 0.7; i++) { const v = (col[i - 1] + col[i] + col[i + 1]) / 3 + Math.abs(i - W / 2) * 0.02; if (v < best) { best = v; cut = i; } } // המקום הכי גבוה בין הרגליים
  const low = (a, b) => { for (let j = H - 1; j > H * 0.5; j--) { let n = 0; for (let i = a; i < b; i++) n += on(i, j); if (n <= W * 0.02) continue; let m = W, M = 0; for (let k = j; k > j - H * 0.035; k--) for (let i = a; i < b; i++) if (on(i, k)) { m = Math.min(m, i); M = Math.max(M, i); } return [m / W, M / W, (j + 1) / H]; } return null; };
  const r = { f: [low(0, cut), low(cut, W)], cut: cut / W }; soles.set(img.src, r); return r;
}
function paintMirror(s, w, h, x, y, bw, bh) {
  const D = Math.min(dpr(), 2), c = (s.mir ||= s.img.parentNode.insertBefore(Object.assign(document.createElement("canvas"), { id: "mir" }), s.img)); c.setAttribute("aria-hidden", "true"); c.width = Math.round(w * D); c.height = Math.round(h * D); const g = c.getContext("2d"); g.scale(D, D);
  let q; try { q = solesOf(s.img); } catch (e) { return console.warn("mirror", e); }
  const F = q.f.map((v) => v && [x + v[0] * bw, x + v[1] * bw, y + v[2] * bh]), cut = x + q.cut * bw;
  F.forEach((v, i) => { if (!v) return; const back = F[1 - i] && v[2] < F[1 - i][2] - 6, L = Math.min(back ? 52 : 95, h - v[2]); if (L < 6) return; // ההשתקפות ברזולוציה נמוכה: יוצאת רכה בלי filter, שלא עובד בכל אייפון
    const z = 0.8, r = Object.assign(document.createElement("canvas"), { width: Math.round(w * z), height: Math.round(h * z) }), k = r.getContext("2d"); k.scale(z, z); k.save(); k.beginPath(); k.rect(i ? cut : 0, v[2] - 2, i ? w - cut : cut, L + 2); k.clip(); k.translate(0, v[2] * 2 - 3); k.scale(1, -1); k.drawImage(s.img, x, y, bw, bh); k.restore();
    k.globalCompositeOperation = "destination-in"; const G = k.createLinearGradient(0, v[2], 0, v[2] + L); G.addColorStop(0, "rgba(0,0,0,.42)"); G.addColorStop(1, "rgba(0,0,0,0)"); k.fillStyle = G; k.fillRect(0, 0, w, h); g.drawImage(r, 0, 0, w, h); });
  for (const v of F) { if (!v) continue; const cx = (v[0] + v[1]) / 2, R = Math.max(8, (v[1] - v[0]) / 2); for (const [m, ry, al] of [[1.6, 11, 0.75], [1.02, 4.5, 1]]) { g.save(); g.translate(cx, v[2] - 2); g.scale(1, ry / (R * m)); const G = g.createRadialGradient(0, 0, 0, 0, 0, R * m); G.addColorStop(0, `rgba(0,0,0,${al})`); G.addColorStop(0.5, `rgba(0,0,0,${al * 0.75})`); G.addColorStop(1, "rgba(0,0,0,0)"); g.fillStyle = G; g.fillRect(-R * m, -R * m, R * m * 2, R * m * 2); g.restore(); } }
}
let drawFloor = null; export const useFloor = (f) => { drawFloor = f; };
function tickStage(now) {
  if (!stage?.f || !stage.cv.offsetParent) return; const c = stage.cv, k = dpr(), w = c.offsetWidth, h = c.offsetHeight; if (c.width !== Math.round(w * k) || c.height !== Math.round(h * k)) { c.width = Math.round(w * k); c.height = Math.round(h * k); }
  const g = c.getContext("2d"), a = c.getBoundingClientRect(), b = stage.img.getBoundingClientRect(), f = stage.f; g.setTransform(k, 0, 0, k, 0, 0); g.clearRect(0, 0, w, h); if (!b.height) return; const key = [stage.img.src, w, h, Math.round(b.width), Math.round(b.left - a.left), Math.round(b.top - a.top), k].join(); const seen = stage.img.style.opacity !== "0"; if (seen && stage.key !== key && stage.img.complete && stage.img.naturalWidth) { stage.key = key; paintMirror(stage, w, h, b.left - a.left, b.top - a.top, b.width, b.height); } if (stage.mir) stage.mir.style.opacity = seen ? 1 : 0;
  g.setTransform(1, 0, 0, 1, 0, 0); drawSpace(g, { w: c.width, h: c.height, cx: (b.left - a.left + b.width / 2) * k, cy: (b.top - a.top + b.height * 0.38) * k, r: Math.min(b.height * 0.4, w * 0.45) * k, hz: (b.top - a.top + b.height * 0.8) * k, t: calm() ? 0.6 : now / 1000, u: k, hot: 0, words: true }); g.setTransform(k, 0, 0, k, 0, 0);
  drawFloor(g, { x: b.left - a.left + b.width * f.foot[0], y: b.top - a.top + b.height * f.foot[1], r: Math.min(b.height * (f.w || 0.25), w * 0.33), k: 0.36, yaw: f.yaw, t: calm() ? 0.6 : now / 1000, u: 1.25, main: "b", hot: 0 });
}

// ---------- הלולאה: עובדת רק כשיש מה לצייר, ואף פעם לא באימון ----------
const SKY = ["vPick", "vSet", "stats", "plan", "done", "notes", "join"]; // המסכים עם הירחים ברקע
let on = false, idle = () => false;
function wake() { if (!on) { on = true; requestAnimationFrame(tick); } }
function tick(now) { if (document.hidden || (idle() && !bursts.length)) { on = false; $("sky").classList.remove("on"); run.cv?.remove(); return; } requestAnimationFrame(tick); tickGl(now); if (!idle()) { tickRun(calm() ? runT0 + 900 : now); tickStage(now); const sky = $("sky"), v = SKY.some((id) => $(id)?.offsetParent); sky.classList.toggle("on", v); if (v) tickSky(now, dpr(), calm()); } else $("sky").classList.remove("on"); }
export function initFx(o) {
  document.body.insertAdjacentHTML("afterbegin", '<canvas id="sky" aria-hidden="true"></canvas>'); initSky($("sky")); idle = o.idle; audio = o.audio || audio; document.body.insertAdjacentHTML("beforeend", '<div id="fxT" aria-hidden="true"></div><div id="fxD" aria-hidden="true"></div>');
  document.addEventListener("click", onClick, true); document.addEventListener("visibilitychange", wake); wake();
}
export { wake };
