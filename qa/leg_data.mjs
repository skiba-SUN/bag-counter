// נתונים לזיהוי הרגליים: כל הרמת רגל שהמאתר תפס, עם מה שהיא באמת לפי qa/truth.json (knee, teep, other). node qa/leg_data.mjs <תיקיית נתונים> <out.json>
import fs from "fs";
import { rawFrames } from "../feedback.js"; import * as K from "../knee.js"; import { vis } from "../counters.js";
const [dir, OUT] = process.argv.slice(2), G=dir+"/",T=JSON.parse(fs.readFileSync(new URL("./truth.json", import.meta.url), "utf8"));
const L={};for(const f in T._knee){if(f[0]=="_")continue;(L[f]??=[]).push(...T._knee[f].knees.map(([t,s])=>[t,s,"knee"]),...(T._knee[f].checks||[]).map(t=>[t,"?","other"]))}
for(const f in T._teep){if(f[0]=="_")continue;const v=T._teep[f];L[f]=[...(L[f]||[]),...(v.teeps||[]).map(([t,s])=>[t,s,"teep"])]}
// teep_like: 3 ברכיים ראשונות בכל זווית לפי הקריאות
{const f="guided4_teep_like_data_12-26_191701.json",d=JSON.parse(fs.readFileSync(G+f)),br=d.guide.calls.filter(c=>c.burst);L[f]=T._teep[f].like.map(([t,s])=>{const b=br.find(c=>t*1000>c.t-700&&t*1000<(c.end??c.t+12000)+300);return[t,s,b?"knee":"other"]})}
for(const f in T._low)if(f[0]!="_")L[f]??=[]; // 8.1: לואו קיק הוא "אחר" בשביל הרשת הזו
const TEST=/^(coach|plan)|free_data_12-27_2/; // יש בהם ברכיים וטיפים אמיתיים בלי סימון, והם רק למבחן: לא נכנסים לאימון (8.1)
const out=[];let miss={};
const med=a=>{a=[...a].sort((x,y)=>x-y);return a[a.length>>1]};
for(const f of fs.readdirSync(G).filter(f=>/_data_.*json$/.test(f)&&!/\(\d\)/.test(f)&&!TEST.test(f))){let F;const d=JSON.parse(fs.readFileSync(G+f));if(!d.raw)continue;F=rawFrames(d.raw,L[f]?"OEGLCF":"OE");if(F.length<50)continue;
 const ev=[];const C=new K.LegLifts();for(const x of F){const e=C.update(x.w,x.t,i=>vis(x.lm,i)>=0.4);if(e)ev.push(e)}
 const lab=L[f];const used=new Set();
 for(const e of ev){let y="other",s="?";if(lab){const m=lab.map((l,i)=>[Math.abs(l[0]*1000-e.t),i]).sort((a,b)=>a[0]-b[0])[0];if(m&&m[0]<600){if(used.has(m[1]))y="dup";else{used.add(m[1]);y=lab[m[1]][2];s=lab[m[1]][1]}}else if(/knee_combo|free/.test(f))y="other"}
  const w=F.filter(x=>x.t>e.t-1500&&x.t<e.t+900);out.push({f,t:e.t,side:e.side,ts:s,y,asp:d.video.w/d.video.h,w:w.map(x=>[x.t-e.t,x.w.map(p=>[p.x,p.y,p.z].map(v=>+v.toFixed(3))),x.lm.map(p=>[p.x,p.y,p.visibility].map(v=>+v.toFixed(3)))])})}
 if(lab){const ms=lab.filter((_,i)=>!used.has(i));console.log(f.slice(0,44),"ev",ev.length,"lab",lab.length,"missed",ms.map(x=>x[0]+x[2][0]).join(" "),"side✗",out.filter(o=>o.f==f&&o.ts!="?"&&o.ts!=o.side).map(o=>(o.t/1000).toFixed(1)).join(" "))}
}
fs.writeFileSync(OUT,JSON.stringify(out));const c={};out.forEach(o=>c[o.y]=(c[o.y]||0)+1);console.log(c, "files",new Set(out.map(o=>o.f)).size);
