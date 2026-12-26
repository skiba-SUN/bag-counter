# ברך, טיפ או תנועה אחרת, לפי שנייה של תנועה סביב הרמת הרגל. python -X utf8 qa/leg_train.py legs.json out.js [folds.json]
# folds.json = לכל הקלטה רשתות שלא ראו אותה. qa/leg_eval.mjs בודק איתן את הקוד של האפליקציה. אותו חישוב תכונות כמו legFeat ב-knee.js
import json,numpy as np,torch,sys
from collections import Counter
D=json.load(open(sys.argv[1],encoding='utf8'));C=['other','knee','teep'];torch.set_num_threads(8)
TE=340
TT=np.arange(-500,TE+1,75)
def feat(o,shift=0):
    t=np.array([x[0] for x in o['w']],float);W=np.array([x[1] for x in o['w']]);L=np.array([x[2] for x in o['w']])
    if len(t)<12 or t[-1]<TE-30: return None
    R=o['side']=='R'
    idx=lambda i:i if R else (i if i==0 else (i+1 if i%2 else i-1))
    P=[24,26,28,32,23,25,27,12,11,0];ii=[idx(i) for i in P]
    w=W[:,ii].copy();l=L[:,ii,:2].copy();l[:,:,0]*=o['asp']
    if not R: w[:,:,0]*=-1;l[:,:,0]*=-1
    # זווית גוף לפי האגן לפני ההרמה
    b=(t<-450) if (t<-450).sum()>4 else (t<t[0]+300)
    r=np.median(w[b,0]-w[b,4],0) # ימין פחות שמאל
    yaw=np.arctan2(r[2],-r[0]);c,s=np.cos(yaw),np.sin(yaw)
    hip=(w[:,0]+w[:,4])/2;sh=(w[:,7]+w[:,8])/2;T=np.median(np.linalg.norm(sh-hip,axis=1)[b])+1e-6
    p=(w-hip[:,None])/T;q=p.copy();q[:,:,0]=p[:,:,0]*c+p[:,:,2]*s;q[:,:,2]=-p[:,:,0]*s+p[:,:,2]*c
    h2=(l[:,0]+l[:,4])/2;s2=(l[:,7]+l[:,8])/2;T2=np.median(np.linalg.norm(s2-h2,axis=1)[b])+1e-6;k=(l-h2[:,None])/T2
    g=lambda v:np.stack([np.interp(TT+shift,t,v[:,j]) for j in range(v.shape[1])],1)
    # ממוצע נע קצר
    A=np.concatenate([q[:,[1,2,3,5,6]].reshape(len(t),-1),q[:,[7,8,9]].mean(1)],1);B=np.concatenate([k[:,[1,2,3,6]].reshape(len(t),-1),(h2-np.median(h2[b],0))/T2],1)
    X=np.concatenate([g(A),g(B)],1)
    return X.astype('f4'),np.array([np.sin(yaw),np.cos(yaw)],'f4')
def build(shift=0):
    X=[];Y=[];M=[]
    for o in D:
        f=feat(o,shift)
        if f is None or o['y']=='dup': continue
        X.append(np.concatenate([f[0].ravel(),f[1]]));Y.append(C.index(o['y']));M.append((o['f'],round(o['t']/1000,1),o['side'],np.degrees(np.arctan2(*f[1]))))
    return np.array(X),np.array(Y),M
X0,Y,M=build();XS={0:X0};
for s in(-60,-30,30,60):XS[s]=build(s)[0]
F=np.array([m[0] for m in M]);yaw=np.array([m[3] for m in M]);print(X0.shape,Counter(Y))
class Net(torch.nn.Module):
    def __init__(s,n,h=24,p=.4):
        super().__init__();s.a=torch.nn.Linear(n,h);s.b=torch.nn.Linear(h,3);s.d=torch.nn.Dropout(p);s.e=torch.nn.Dropout(.2)
    def forward(s,x):return s.b(s.d(torch.relu(s.a(s.e(x)))))
def fit(tr,seed,ep=50):
    torch.manual_seed(seed);X=np.concatenate([XS[s][tr] for s in XS]);y=np.tile(Y[tr],len(XS));mu,sd=X.mean(0),X.std(0)+.05
    x=torch.tensor((X-mu)/sd);y=torch.tensor(y);w=torch.tensor(1/np.bincount(Y[tr],minlength=3)*len(tr)/3,dtype=torch.float32);n=Net(x.shape[1]);opt=torch.optim.AdamW(n.parameters(),2e-3,weight_decay=.05)
    for _ in range(ep):
        for b in torch.randperm(len(x)).split(128):
            opt.zero_grad();z=x[b]+.08*torch.randn_like(x[b]);torch.nn.functional.cross_entropy(n(z),y[b],w,label_smoothing=.05).backward();opt.step()
    n.eval();return n,mu,sd
def pred(ms,X):
    with torch.no_grad():return np.mean([torch.softmax(n(torch.tensor((X-mu)/sd,dtype=torch.float32)),1).numpy() for n,mu,sd in ms],0)
def dump(ms):
    r=lambda a,k:np.round(np.asarray(a,float),k).tolist();return [dict(mu=r(mu,3),sd=r(sd,3),a=r(n.a.weight.detach(),3),ab=r(n.a.bias.detach(),3),b=r(n.b.weight.detach(),3),bb=r(n.b.bias.detach(),3)) for n,mu,sd in ms]
if len(sys.argv)>3:
    lab=[f for f in sorted(set(F)) if any(k in f for k in('knee','teep','free1','21_1014','legs_mix'))];rest=[f for f in sorted(set(F)) if f not in lab];out={}
    for g in [[f] for f in lab]+[rest[i::5] for i in range(5)]:
        tr=np.where(~np.isin(F,g))[0];n=dump([fit(tr,s) for s in range(2)])
        for f in g:out[f]=n
    json.dump(out,open(sys.argv[3],'w'))
open(sys.argv[2],'w',encoding='utf8',newline='\n').write('// נוצר ב-qa/leg_train.py. לא לערוך ידנית\nexport const LEGNET = '+json.dumps(dump([fit(np.arange(len(Y)),s) for s in range(3)]),separators=(',',':'))+';\n')
