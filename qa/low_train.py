# לואו קיק או לא (8.1): רשת על התנועה לאורך זמן ורשת על 12 מדידות פשוטות, והממוצע שלהן. python -X utf8 qa/low_train.py low.json low_net.js folds.json
# folds.json = לכל הקלטה רשתות שלא ראו אותה (qa/low_eval.mjs בודק איתן את הקוד של האפליקציה)
import json,sys,numpy as np,torch
D=json.load(open(sys.argv[1],encoding='utf8'));torch.set_num_threads(8)
Y=np.array([o['y'] for o in D]);F=np.array([o['f'] for o in D]);T=np.array([o['x'] for o in D],'f4');P=np.array([o['m'] for o in D],'f4')[:,None]
def fit(X,tr,seed,h,dr,din,ep,wd,noise,lr):
    x=X[tr].reshape(-1,X.shape[2]);y=np.repeat(Y[tr],X.shape[1]);mu,sd=x.mean(0),x.std(0)+.05;x=torch.tensor((x-mu)/sd);t=torch.tensor(y);w=torch.tensor(len(y)/2/np.bincount(y),dtype=torch.float32)
    torch.manual_seed(seed);a,b=torch.nn.Linear(x.shape[1],h),torch.nn.Linear(h,2);n=torch.nn.Sequential(torch.nn.Dropout(din),a,torch.nn.ReLU(),torch.nn.Dropout(dr),b);o=torch.optim.AdamW(n.parameters(),lr,weight_decay=wd)
    for _ in range(ep):
        for i in torch.randperm(len(x)).split(64):o.zero_grad();torch.nn.functional.cross_entropy(n(x[i]+noise*torch.randn_like(x[i])),t[i],w,label_smoothing=.05).backward();o.step()
    r=lambda v:np.round(np.asarray(v,float),3).tolist();return dict(mu=r(mu),sd=r(sd),a=r(a.weight.detach()),ab=r(a.bias.detach()),b=r(b.weight.detach()),bb=r(b.bias.detach()))
def both(tr):
    lo,hi=np.percentile(P[tr,0],1,0),np.percentile(P[tr,0],99,0);Q=np.clip(P,lo,hi).astype('f4')
    return dict(t=[fit(T,tr,s,16,.5,.4,40,.3,.3,2e-3) for s in range(3)],p=[fit(Q,tr,s,12,.2,0,150,.05,.15,5e-3) for s in range(3)],lo=np.round(lo.astype(float),3).tolist(),hi=np.round(hi.astype(float),3).tolist())
print(len(Y),'הנפות,',Y.sum(),'לואו');low=sorted(set(F[Y==1]));rest=[f for f in sorted(set(F)) if f not in low];out={}
for g in [[f] for f in low]+[rest[i::6] for i in range(6)]:
    n=both(np.where(~np.isin(F,g))[0])
    for f in g:out[f]=n
json.dump(out,open(sys.argv[3],'w'))
open(sys.argv[2],'w',encoding='utf8',newline='\n').write('// נוצר ב-qa/low_train.py. לא לערוך ידנית\nexport const LOWNET = '+json.dumps(both(np.arange(len(Y))),separators=(',',':'))+';\n')
