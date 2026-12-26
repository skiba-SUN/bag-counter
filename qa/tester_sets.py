# מוסיף את סטי המאמן מגרסת הבודקים לנתוני האימון. האמת: מה שנקרא, ותיקונים ידניים מהסרטון. מכה לא צפויה = לא לומדים ממנה
import json,sys,subprocess,os,shutil,glob
X="C:/Users/Eden/AppData/Local/Temp/claude/s/560444052567/scratchpad/"; os.makedirs("ldata",exist_ok=True)
F=[X+"s2/coach_data_12-25_225751.json",X+"s2/coach_data_12-25_230622.json",X+"s3/coach_data_12-26_90837.json",X+"s3/coach_data_12-26_91719.json",X+"s3/coach_data_12-26_91951.json"]
for f in F: shutil.copy(f,"ldata/")
subprocess.run(["node","qa/tcn_data.mjs","ldata","l0.json"],check=True,stdout=subprocess.DEVNULL)
LEAD=("jab","lhook","lupper"); KIND={"jab":"straight","cross":"straight","lhook":"hook","rhook":"hook","lupper":"upper","rupper":"upper"}
# (קובץ, מספר קריאה): [(יד, סוג, מ"ש אחרי הקריאה)] = מה שנראה בסרטון
MAN={("coach_data_12-26_90837.json",1):[("R","straight",1642),("L","straight",2109),("R","straight",4042),("L","straight",4409),("R","straight",5909),("L","straight",6276)],
("coach_data_12-26_90837.json",7):[("R","straight",3371),("L","straight",3737)],
("coach_data_12-25_225751.json",0):[("R","upper",1841),("R","upper",4552)],("coach_data_12-25_225751.json",3):[("L","straight",1950)],
("coach_data_12-25_230622.json",10):[("R","straight",1924),("L","straight",2391)]}
S=json.load(open("l0.json",encoding="utf8")); out=[]
for s in S:
    m=json.load(open("ldata/"+s["set"],encoding="utf8")); orth=m["settings"]["stance"]=="orth"; side=lambda k:"L" if (k in LEAD)==orth else "R"
    W=[];ig=[];C=m["coach"]["calls"]
    for i,c in enumerate(C):
        nx=C[i+1]["t"] if i+1<len(C) else c["t"]+6000; net=[(t,"L" if a==15 else "R",k,p) for t,a,k,p in m["net"] if c["t"]+200<t<nx+200]; man=MAN.get((s["set"],i))
        if man: want=[(a,k,c["t"]+t) for a,k,t in man]
        else:
            want=[];need=[(side(k),KIND[k]) for k in c["k"]]
            for t,a,k,p in net:
                if (a,k) in need: need.remove((a,k)); want.append((a,k,t))
            if need: ig.append([c["t"],nx+200]); continue   # הקריאה לא נתפסה ולא נבדקה בסרטון: לא לומדים ממנה
        for a,k,t in want: W.append(dict(arm=a,kind=k,n=1,a=t-260,b=t+260,t=t))
        for t,a,k,p in net:
            if not any(a==q[0] and abs(t-q[2])<350 for q in want): ig.append([t-450,t+450])
    s["W"]=W; s["ignore"]=ig; out.append(s); print(s["set"],"south" if not orth else "orth",len(W),"מכות,",len(ig),"חלונות בלי למידה")
json.dump(out,open("lefty.json","w"))
