# python -X utf8 qa/strike_train.py rows.json strike_net.js folds.json  (numpy בלבד. folds = מודל לכל סט שלא ראה את הסט, לבדיקה)
import json, sys, numpy as np
R = json.load(open(sys.argv[1], encoding='utf8')); C = ['none', 'straight', 'hook', 'upper']; F = list(R[0]['x'])
X = np.array([[r['x'][k] for k in F] for r in R], float); y = np.array([C.index(r['lab']) for r in R]); S = np.array([r['set'] for r in R])
amb = np.zeros(len(y), bool)  # תנועה צמודה למכה מסומנת באותה יד (הכנה, חזרה) אינה דוגמה נקייה ל"כלום"
for i, r in enumerate(R):
    amb[i] = y[i] == 0 and any(q['set'] == r['set'] and q['arm'] == r['arm'] and q['lab'] != 'none' and q['t0'] - r['t1'] < 700 and r['t0'] - q['t1'] < 700 for q in R)
def fit(X, y, l2=.05, it=600):
    m, s = X.mean(0), X.std(0) + 1e-6; Z = np.c_[np.clip((X - m) / s, -4, 4), np.ones(len(X))]; w = np.array([len(y) / (4 * max(1, (y == c).sum())) for c in range(4)]) ** .5
    w = w[y]; Y = np.eye(4)[y]; W = np.zeros((Z.shape[1], 4)); M = V = 0
    for t in range(1, it + 1):
        E = Z @ W; P = np.exp(E - E.max(1, keepdims=True)); P /= P.sum(1, keepdims=True); g = Z.T @ ((P - Y) * w[:, None]) / len(y) + l2 * W
        M = .9 * M + .1 * g; V = .999 * V + .001 * g * g; W = W - .03 * (M / (1 - .9 ** t)) / (np.sqrt(V / (1 - .999 ** t)) + 1e-8)
    r = lambda a: np.round(a, 4).tolist(); return dict(f=F, m=r(m), s=r(s), w=r(W))
ok = ~amb; net = fit(X[ok], y[ok])
open(sys.argv[2], 'w', encoding='utf8', newline='\n').write('// נוצר ב-qa/strike_train.py. לא לערוך ידנית\nexport const NET = ' + json.dumps(net, separators=(',', ':')) + ';\n')
json.dump({s: fit(X[ok & (S != s)], y[ok & (S != s)]) for s in sorted(set(S))}, open(sys.argv[3], 'w'))
print(len(y), 'rows', int(amb.sum()), 'ambiguous')
