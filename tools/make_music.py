# מוזיקה מקורית שנוצרת בקוד: אין הקלטות, דגימות או לחנים של אחרים. לולאות של 32 תיבות
import numpy as np, scipy.signal as sg, subprocess, sys, os
SR=44100; rng=np.random.default_rng(7)
def env(n,a=.002,d=.2): t=np.arange(n)/SR; return np.minimum(1,t/a)*np.exp(-t/d)
def filt(x,f,kind="low",o=2): return sg.sosfilt(sg.butter(o,np.clip(f,20,20000)/(SR/2),kind,output="sos"),x)
def sweep(x,f):  # lowpass שמשתנה: בלוקים קצרים עם מצב
    out=np.zeros_like(x); zi=np.zeros((1,2)); B=256
    for i in range(0,len(x),B):
        s=sg.butter(2,np.clip(f[min(i,len(f)-1)],40,18000)/(SR/2),output="sos"); out[i:i+B],zi=sg.sosfilt(s,x[i:i+B],zi=zi)
    return out
def saw(f,n,det=0,ph=0): 
    t=np.arange(n)/SR; return 2*((f*(1+det)*t+ph)%1)-1
def sup(f,n,v=7,d=.009): return sum(saw(f,n,x,rng.random()) for x in np.linspace(-d,d,v))/v**.6
mt=lambda m:440*2**((m-69)/12)
def kick(p=.28,f0=170,f1=48): n=int(.4*SR); t=np.arange(n)/SR; f=f1+(f0-f1)*np.exp(-t/.028); x=np.sin(2*np.pi*np.cumsum(f)/SR)*np.exp(-t/p); x[:200]+=rng.normal(0,.35,200)*np.linspace(1,0,200); return np.tanh(1.8*x)
def noise(d,lo,hi=None,n=None): n=n or int(d*5*SR); x=rng.normal(0,1,n); x=filt(x,lo,"high"); x=filt(x,hi) if hi else x; return x*env(n,.001,d)
def clap(): n=int(.35*SR); x=np.zeros(n)
class Mix:
    def __init__(s,bpm,bars=32): s.b=60/bpm; s.n=int(round(bars*4*s.b*SR)); s.L=np.zeros(s.n); s.R=np.zeros(s.n); s.bars=bars
    def add(s,x,beat,g=1,pan=0,bus=None):
        i=(int(beat*s.b*SR)+np.arange(len(x)))%s.n; L,R=bus or (s.L,s.R)
        np.add.at(L,i,x*g*np.sqrt((1-pan)/2)*1.41); np.add.at(R,i,x*g*np.sqrt((1+pan)/2)*1.41)
    def bus(s): return np.zeros(s.n),np.zeros(s.n)
    def duck(s,beats,depth=.75,rel=.22):
        e=np.ones(s.n); k=int(.45*SR); c=1-depth*np.exp(-np.arange(k)/SR/rel)
        for b in beats: i=(int(b*s.b*SR)+np.arange(k))%s.n; e[i]=np.minimum(e[i],c)
        return e
    def mixin(s,bus,g=1,e=1): s.L+=bus[0]*g*e; s.R+=bus[1]*g*e
    def verb(s,bus,g=.25,t=1.4):
        n=int(t*2*SR); 
        for k,x in enumerate(bus): ir=rng.normal(0,1,n)*np.exp(-np.arange(n)/SR/(t/3)); ir=filt(filt(ir,250,"high"),7000); ir/=np.sqrt((ir**2).sum()); w=np.fft.irfft(np.fft.rfft(x)*np.fft.rfft(ir,s.n),s.n); (s.L if k==0 else s.R)[:]+=w*g
    def delay(s,bus,beats,g=.3):
        for r in range(1,4): d=int(beats*s.b*SR*r); s.L+=np.roll(bus[r%2],d)*g**r; s.R+=np.roll(bus[1-r%2],d)*g**r
    def out(s,name,drive=1.25):
        x=np.stack([s.L,s.R],1); x-=x.mean(0); x=np.concatenate([x[-SR:],x,x[:SR]]); x=sg.sosfilt(sg.butter(2,28/(SR/2),"high",output="sos"),x,axis=0)
        x/=np.percentile(np.abs(x),99.7); x=np.tanh(x*drive*.8)/np.tanh(drive); x*=.89/np.abs(x).max()
        k=SR; pre=int(.2*SR); y=x[k-pre:k+s.n+pre]  # הזנב והראש חוזרים, כדי שהלולאה תיסגר בלי רווח
        p=name+".wav"; from_=(y*32767).astype("<i2"); import wave; w=wave.open(p,"wb"); w.setnchannels(2); w.setsampwidth(2); w.setframerate(SR); w.writeframes(from_.tobytes()); w.close()
        subprocess.run(["ffmpeg","-v","error","-y","-i",p,"-b:a","128k","-map_metadata","-1",name+".mp3"],check=True)
        r=np.sqrt((y**2).mean()); print(name,"len",round(s.n/SR,4),"rms dB",round(20*np.log10(r),1))
def note(f,n,cut,dec,q=.0): t=np.arange(n)/SR; return sweep(saw(f,n)+.5*saw(f*1.005,n),cut*np.exp(-t/dec)+180)*env(n,.003,.35)
def hats(m,a,b,off=.5,g=.16):
    for i in range(int(a*4),int(b*4)): m.add(noise(.05,7500),i+off,g,.1)
CL=lambda:sum(np.pad(noise(.09,900,6500,int(.4*SR)),(d,0))[:int(.4*SR)] for d in(0,420,900))*.6
def techno():
    m=Mix(132); K=kick(.25); ks=[b for b in range(128) if not(60<=b<64 or 124<=b<128)]
    for b in ks: m.add(K,b,.95)
    B=m.bus(); 
    for bar in range(32):
        for st in range(16):
            if st%4: m.add(filt(note(mt(33),int(.14*SR),500,.06),420),bar*4+st/4,.55,0,B)
    m.mixin(B,1,m.duck(ks,.6,.1)); hats(m,4,32)
    for b in range(32*8): 
        if b>=128: m.add(noise(.018,9000),b/2+.25,.07,-.3); m.add(noise(.018,9000),b/2,.05,.3)
    for b in range(33,128,2): m.add(CL(),b,.3)
    A=m.bus(); seq=[45,45,57,45,48,45,56,45,45,52,45,57,45,44,48,55]
    for bar in range(8,32):
        if bar in(15,31): pass
        for st in range(16):
            if (st*7+bar)%5==0 and st%4: continue
            op=600+3200*(.5-.5*np.cos(2*np.pi*(bar*16+st)/256)); ac=1.3 if st in(2,7,10,14) else .8
            m.add(np.tanh(1.6*note(mt(seq[st]),int(.2*SR),op*ac,.07)),bar*4+st/4,.2*ac,.15,A)
    m.mixin(A,1,m.duck(ks,.4,.08)); m.delay(A,.75,.32); m.verb(A,.3)
    S=m.bus()
    for bar in range(0,32,2): 
        for o in(2.5,5.75): n=int(.3*SR); m.add(sum(filt(sup(mt(x),n,3),1600) for x in(57,60,64,67))*env(n,.003,.1),bar*4+o,.13,-.2,S)
    m.mixin(S,1); m.verb(S,.5,2.2); m.delay(S,.75,.4); m.out("techno")
def trance():
    m=Mix(138); K=kick(.22); ks=[b for b in range(128) if not 56<=b<64]
    for b in ks: m.add(K,b,.95)
    ch=[(45,[57,60,64]),(41,[57,60,65]),(48,[55,60,64]),(43,[55,59,62])]; B=m.bus(); P=m.bus(); A=m.bus(); L=m.bus()
    for bar in range(32):
        r,c=ch[(bar//2)%4]
        for q in range(4):
            for s in(1,2,3): m.add(filt(note(mt(r-12 if r>43 else r),int(.13*SR),900,.06),700),bar*4+q+s/4,.6,0,B)
        if bar%2==0:
            n=int(8*m.b*SR); cut=700+5200*(((bar%16)+np.arange(n)/n*2)/16)**1.5; e=np.minimum(1,np.arange(n)/2000)*np.minimum(1,np.arange(n)[::-1]/2000)
            for k,x in enumerate(c+[c[0]+12]): m.add(sweep(sup(mt(x),n),cut)*e,bar*4,.085,(-.6,.6,-.3,.3)[k],P)
        if bar>=8:
            ar=[c[0],c[1],c[2],c[0]+12,c[2],c[1],c[2],c[0]+12]
            for s in range(16): m.add(note(mt(ar[s%8]+12),int(.22*SR),1500+3500*((bar-8)%12)/12,.12),bar*4+s/4,.13,.4*(-1)**s,A)
    mel=[(0,76,1.5),(1.5,74,.5),(2,72,1),(3,74,1),(4,76,2),(6,79,1),(7,76,1),(8,77,1.5),(9.5,76,.5),(10,74,1),(11,72,1),(12,69,3),(15,71,1),(16,72,1.5),(17.5,71,.5),(18,72,1),(19,74,1),(20,76,2),(22,79,2),(24,74,1.5),(25.5,72,.5),(26,71,1),(27,67,1),(28,74,3),(31,74,1)]
    for o in(64,96):
        for b,x,d in mel: n=int(d*m.b*SR*.95); e=np.minimum(1,np.arange(n)/300)*np.minimum(1,np.arange(n)[::-1]/900); m.add(filt(sup(mt(x),n,7,.011),7500)*e,o+b,.2,0,L)
    d=m.duck(ks,.8,.13); m.mixin(B,1,m.duck(ks,.5,.08)); m.mixin(P,1,d); m.mixin(A,1,m.duck(ks,.5,.1)); m.mixin(L,1,m.duck(ks,.45,.12)); m.delay(A,.75,.35); m.delay(L,.75,.38); m.verb(P,.35,2.5); m.verb(L,.4,2.5)
    hats(m,2,14); hats(m,16,32)
    for b in range(17,128,2): 
        if not 56<=b<64: m.add(CL(),b,.32)
    for i in range(32): m.add(noise(.05,1200,8000),60+i/8,.03+.2*i/32)
    m.out("trance")
def dub():
    m=Mix(140); K=kick(.3,190,45); SN=noise(.13,500,9000)*.8; t=np.arange(len(SN))/SR; SN=np.tanh(2*(SN+np.sin(2*np.pi*(185+80*np.exp(-t/.02))*t)*np.exp(-t/.09))); ks=[]
    for bar in range(32):
        q=8<=bar<32
        for b in([0,2.5] if bar%2==0 else [0,.75,3.5]) : m.add(K,bar*4+b,1); ks.append(bar*4+b)
        m.add(SN,bar*4+2,.75); m.add(CL(),bar*4+2,.3)
        for s in range(8): m.add(noise(.03 if s%4!=3 else .09,8000),bar*4+s/2,.11,.2)
        if bar%4==3: 
            for s in(3.25,3.5,3.75): m.add(SN,bar*4+s,.3)
    B=m.bus(); roots=[29,29,32,27]; rates=[[(0,1,3),(1,1,6),(2.5,.5,4),(3,1,8)],[(0,1.5,2),(1.5,.5,8),(2.5,1.5,3)],[(0,.5,4),(.5,.5,4),(1,1,6),(2.5,.75,3),(3.25,.75,12)],[(0,2,2),(2.5,.5,6),(3,1,16)]]
    for bar in range(8,32):
        r=roots[(bar//2)%4]
        for b,d,rt in rates[(bar*3+bar//4)%4]:
            n=int(d*m.b*SR*.97); tt=np.arange(n)/SR/m.b; l=.5-.5*np.cos(2*np.pi*rt/2*tt/ max(d,1)*max(d,1)); f=mt(r); s=np.arange(n)/SR
            x=saw(f*2,n)+saw(f*2.01,n)+.7*np.sign(np.sin(2*np.pi*f*s)); x=np.tanh(2.5*sweep(x,160+3800*l**2)); x+=.35*filt(x,1100,"high")*np.sin(2*np.pi*f*3*s)
            e=np.minimum(1,np.arange(n)/200)*np.minimum(1,np.arange(n)[::-1]/500); m.add(x*e,bar*4+b,.3,0,B); m.add(np.sin(2*np.pi*f*s)*e*(.4+.6*l),bar*4+b,.55,0,B)
    m.mixin(B,1,m.duck(ks,.7,.08)); m.verb(B,.06,.8)
    P=m.bus(); ch=[[53,56,60],[53,56,60],[56,60,63],[51,55,58]]; ln=[72,68,65,68,72,75,72,68]
    for bar in range(32):
        c=ch[(bar//2)%4]
        if bar%2==0: n=int(8*m.b*SR); e=np.minimum(1,np.arange(n)/6000)*np.minimum(1,np.arange(n)[::-1]/6000); [m.add(filt(sup(mt(x),n,5),1500 if bar>=8 else 900+100*bar)*e,bar*4,.07 if bar>=8 else .11,p,P) for x,p in zip(c,(-.5,0,.5))]
        if bar<8 or bar%8>=6: [m.add(note(mt(ln[(s+bar)%8]),int(.3*SR),2600,.12),bar*4+s/2,.13,.3*(-1)**s,P) for s in range(8)]
    m.mixin(P,1); m.delay(P,.75,.4); m.verb(P,.5,2.6); m.out("dubstep")
def miz():
    m=Mix(118); K=kick(.22,150,52); ks=list(range(128))
    for b in ks: m.add(K,b,.75 if b<112 else .8)
    def dum(): n=int(.35*SR); t=np.arange(n)/SR; return np.sin(2*np.pi*(95*t+3*(1-np.exp(-t/.03))))*np.exp(-t/.11)
    def tek(p=1): n=int(.12*SR); t=np.arange(n)/SR; return (noise(.02,2200,9000,n)*.6+np.sin(2*np.pi*620*p*t)*np.exp(-t/.025))
    for bar in range(32): # מקסום: דום טק-טק דום טק
        for b,k,g in[(0,"d",1),(.5,"t",.75),(1.5,"t",.75),(2,"d",.95),(3,"t",.85)]: m.add(dum() if k=="d" else tek(),bar*4+b,.62*g if k=="d" else .5*g,-.15)
        for s in(.25,.75,1,1.25,1.75,2.5,2.75,3.25,3.5,3.75): m.add(tek(1.25),bar*4+s,.12+.05*rng.random(),.25)
        if bar%4==3:
            for s in(3,3.125,3.25,3.375,3.5,3.625,3.75,3.875): m.add(tek(1.1),bar*4+s,.3,-.1)
        for s in range(16): m.add(noise(.022,6500),bar*4+s/4,.05+.05*(s%4==2),.35)
        if bar>=8: m.add(CL(),bar*4+1,.24); m.add(CL(),bar*4+3,.24)
    # חיג'אז ברה: רה מיb פה# סול לה סיb דו
    ch=[(38,[50,54,57]),(38,[50,54,57]),(43,[50,55,58]),(36,[52,55,60]),(38,[50,54,57]),(39,[51,55,58]),(36,[52,55,60]),(38,[50,54,57])]; B=m.bus(); G=m.bus(); O=m.bus(); V=m.bus()
    def pl(f,d=.45,br=.5): # מיתר פרוט (קרפלוס-סטרונג), כמו עוד או בוזוקי
        n=int(d*2.2*SR); N=int(SR/f); x=np.zeros(n+N); x[:N]=filt(rng.uniform(-1,1,N),5200); b=np.r_[np.zeros(N),.5*np.array([1,1])*(.994)]; a=np.r_[1,np.zeros(N-1),-.5*.994,-.5*.994]; y=sg.lfilter([1],a,np.r_[x[:N],np.zeros(n-N)]); return filt(y,90,"high")*np.minimum(1,np.arange(n)[::-1]/1500)
    for bar in range(32):
        r,c=ch[bar%8]
        for b,o in[(0,0),(.75,0),(1.5,7),(2,0),(2.75,12),(3.5,7)]: m.add(filt(note(mt(r+o),int(.3*SR),700,.12),800),bar*4+b,.62,0,B)
        for b in(.5,1.5,2.5,3.5): [m.add(pl(mt(x+12),.18),bar*4+b,.17,.45,G) for x in c]
    A=[(0,62,.5),(.5,63,.5),(1,66,.75),(1.75,67,.25),(2,66,.5),(2.5,63,.5),(3,62,1),(4,66,.5),(4.5,67,.5),(5,69,1),(6,70,.5),(6.5,69,.25),(6.75,67,.25),(7,66,1),(8,67,.5),(8.5,69,.5),(9,70,.75),(9.75,72,.25),(10,70,.5),(10.5,69,.5),(11,67,1),(12,69,.25),(12.25,67,.25),(12.5,66,.5),(13,67,.25),(13.25,66,.25),(13.5,63,.5),(14,62,2)]
    C=[(0,69,1),(1,70,.25),(1.25,69,.25),(1.5,67,.5),(2,69,1),(3,74,1),(4,72,.5),(4.5,70,.5),(5,69,.5),(5.5,67,.5),(6,69,2),(8,70,.75),(8.75,69,.25),(9,67,.5),(9.5,66,.5),(10,67,1),(11,70,1),(12,69,.5),(12.5,67,.25),(12.75,66,.25),(13,63,.5),(13.5,66,.5),(14,62,2)]
    def oud(o,M,g=.5):
        for b,x,d in M:
            m.add(pl(mt(x),.5),o+b,g,-.2,O); m.add(pl(mt(x-12),.5),o+b+.01,g*.5,.1,O)
            if d>=1: [m.add(pl(mt(x),.2),o+b+.25*k,g*.55,-.2,O) for k in range(1,int(d*4)) if k%1==0]
    def strs(o,M,g=.12):
        for b,x,d in M: n=int(d*m.b*SR); t=np.arange(n)/SR; f=mt(x)*(1-.03*np.exp(-t/.035))*(1+.007*np.sin(2*np.pi*5.8*t)*np.minimum(1,t/.25)); p=np.cumsum(f)/SR; y=sum(2*((p*k+q)%1)-1 for k,q in((1,0),(1.004,.3),(.996,.6),(2,.1))); m.add(filt(y,4200)*np.minimum(1,np.arange(n)/900)*np.minimum(1,np.arange(n)[::-1]/900),o+b,g,.15,V)
    for i,o in enumerate(range(16,128,16)):
        (oud(o,A) if i in(0,1,4) else strs(o,C) if i in(2,5) else (oud(o,A,.4),strs(o,A,.08)))
    m.mixin(B,1,m.duck(ks,.5,.1)); m.mixin(G); m.mixin(O); m.mixin(V); m.verb(O,.3,1.6); m.verb(V,.45,2.2); m.verb(G,.2); m.delay(V,.75,.25); m.out("mizrahi",1.15)
for f in(techno,trance,dub,miz): f()
