# רשת קטנה על מסלול התנועה (1.3 שנ'), לכל יד בנפרד. python -X utf8 qa/tcn_train.py data.json out.json [--final]
# בדיקה לפי סשן: כל סשן נבדק ברשת שלא ראתה אף הקלטה ממנו.
import os, json, sys, re, numpy as np, torch, torch.nn as nn, time
SEED = int(os.environ.get('SEED', 0)); torch.manual_seed(SEED); np.random.seed(SEED); torch.set_num_threads(2)
EX = json.load(open(os.environ['EXTRA'])) if os.environ.get('EXTRA') else []; HOLD = os.environ.get('HOLD', '').split(',')
EXN = {e['set'] for e in EX}; S = json.load(open(sys.argv[1], encoding='utf8')) + EX; K = ['none', 'straight', 'hook', 'upper']; HZ = 30; LA = int(os.environ.get('LA', 7)); EARLY = int(os.environ.get('EARLY', 0)); LOWF = float(os.environ.get('LOWF', 0)); HID = int(os.environ.get('HID', 40))  # LA = כמה פריימים קדימה (0.23 שנ')
def session(s):
    if 'fast_' in s: return 'fast-' + s.split('fast_')[1][:4]  # כל יד ברצף המהיר = סשן נפרד: מתאמנים על אחת ונבחנים על השנייה
    d, t = re.search(r'12-(\d+)_(\d+)\.json', s).groups(); h = int(t[:-4] or 0) if len(t) > 4 else int(t[:-2] or 0)
    return f"{d}-{'a' if h < 6 else 'b' if h < 13 else 'c' if h < 15 else 'd' if h < 18 else 'e'}"
MIR = [0, 2, 1, 4, 3, 6, 5, 8, 7, 10, 9, 12, 11, 14, 13]
def frames(s):
    t = np.array(s['t'], float); w = np.array(s['w'], np.float32).reshape(len(t), 15, 3); v = np.array(s['v'], np.float32)
    g = np.arange(t[0], t[-1], 1000 / HZ); i = np.clip(np.searchsorted(t, g), 1, len(t) - 1); a = ((g - t[i - 1]) / np.maximum(t[i] - t[i - 1], 1))[:, None, None]
    return g, w[i - 1] * (1 - a) + w[i] * a, v[i], (t[i] - t[i - 1]) > 400
def arm_view(w, v, arm):  # תמיד כאילו היד השמאלית: ימין = שיקוף
    if arm == 'R': w = w[:, MIR].copy(); w[..., 0] *= -1; v = v[:, MIR]
    return w, v
def norm(w):  # ביחס לכיוון הממוצע האיטי של הגוף, ובגודל גו
    yaw = np.arctan2(w[:, 8, 2] - w[:, 7, 2], w[:, 7, 0] - w[:, 8, 0]); c, s = np.cos(yaw), np.sin(yaw); C, Sn = c[0], s[0]; psi = np.zeros(len(w)); al = 1 / (1.5 * HZ)
    for i in range(len(w)): C += al * (c[i] - C); Sn += al * (s[i] - Sn); psi[i] = np.arctan2(Sn, C)
    T = np.linalg.norm((w[:, 1] + w[:, 2] - w[:, 7] - w[:, 8]) / 2, axis=1); T = np.maximum(np.median(T), 1e-3); return w / T, psi
def rot(w, psi):
    c, s = np.cos(psi)[:, None], np.sin(psi)[:, None]; return np.stack([w[..., 0] * c - w[..., 2] * s, w[..., 1], w[..., 0] * s + w[..., 2] * c], -1)
USE = [0, 1, 2, 3, 4, 5, 6, 7, 8, 11, 12]
def feat(w, psi, v):
    r = rot(w, psi); X = r[:, USE].reshape(len(r), -1); arm = np.concatenate([r[:, 5] - r[:, 1], r[:, 5] - r[:, 3], r[:, 5] - r[:, 0]], 1)
    return np.concatenate([X, arm, v[:, [5, 6]]], 1).astype(np.float32)
items = []
for s in S:
    g, w, v, gap = frames(s)
    for arm in 'LR':
        aw, av = arm_view(w, v, arm); nw, psi = norm(aw); W = [x for x in s['W'] if x.get('arm') == arm and x['a'] < s['end']]
        ign = np.zeros(len(g), bool)
        for a, b in s['ignore']: ign |= (g >= a) & (g <= b)
        ign |= g > s['end']; ign |= av[:, 5] < .3
        items.append(dict(set=s['set'], ses=session(s['set']), arm=arm, g=g, w=nw, psi=psi, v=av, W=W, all=s['W'], ign=ign, coach=s['set'].startswith('coach')))
class Net(nn.Module):
    def __init__(s, n, h=HID):
        super().__init__(); s.i = nn.Conv1d(n, h, 1); s.c = nn.ModuleList([nn.Conv1d(h, h, 3, dilation=d, padding=0) for d in (1, 2, 4, 6, 6)]); s.o = nn.Conv1d(h, 4, 1); s.d = nn.Dropout(.25); s.R = 2 * (1 + 2 + 4 + 6 + 6)
    def forward(s, x):  # x: B,n,T -> B,4,T. הפלט בזמן t רואה עד t+LA
        x = nn.functional.pad(x, (s.R - LA, LA), mode='replicate'); x = s.i(x)
        for c, d in zip(s.c, (1, 2, 4, 6, 6)): x = x[..., 2 * d:] + s.d(torch.relu(c(x)))
        return s.o(x)
def first_guess(it, W):  # שיא התחלתי בתוך חלון: הרגע שהיד הכי רחוקה מהמקום האיטי שלה
    r = rot(it['w'], it['psi']); p = r[:, 5] - (r[:, 1] + r[:, 2]) / 2; return p
def peaks(sc, n, d=9):
    sc = sc.copy(); out = []
    for _ in range(n):
        i = int(sc.argmax()); 
        if not np.isfinite(sc[i]): break
        out.append(i); sc[max(0, i - d):i + d + 1] = -np.inf
    return out
def label(it, P=None):
    T = len(it['g']); y = np.zeros(T, int); wt = np.ones(T, np.float32); hit = []
    if P is None:
        p = first_guess(it, None); med = np.stack([np.convolve(np.pad(p[:, k], 30, 'edge'), np.ones(61) / 61, 'valid') for k in range(3)], 1); base = np.linalg.norm(p - med, axis=1)
    for x in it['W']:
        if x['kind'] == 'none': continue
        m = (it['g'] >= x['a']) & (it['g'] <= x['b']); 
        if not m.any(): continue
        if 't' in x and P is None: q = [int(np.argmin(abs(it['g'] - x['t'])))]
        else:
            sc = np.where(m, base if P is None else P[:, K.index(x['kind'])], -np.inf); q = peaks(sc, x['n'])
        lo, hi = np.where(m)[0][[0, -1]]; wt[max(0, lo - 10):hi + 1] = np.minimum(wt[max(0, lo - 10):hi + 1], .35 if 't' not in x else 1)
        hit += [(i, K.index(x['kind'])) for i in q]
    for i, k in hit: wt[max(0, i - 8):i + 9] = np.where(y[max(0, i - 8):i + 9] == 0, 0, wt[max(0, i - 8):i + 9])
    a, b = (3, 1) if EARLY else (2, 2)  # EARLY: כבר ביציאה, 0.1 שנ' לפני השיא
    for i, k in hit: y[max(0, i - a):i + b + 1] = k; wt[max(0, i - a):i + b + 1] = 2.5
    wt[it['ign']] = 0; return y, wt
def batch(its, L=150, B=48):  # קצב: מ-0.7 (לאט) עד פי 2 מהר
    X, Y, Wt = [], [], []
    for _ in range(B):
        it = its[np.random.choice(len(its), p=batch.p)]; T = len(it['g']); sp = np.exp(np.random.uniform(np.log(.7), np.log(2.0))); n = int(L * sp) + 2
        pos = np.where(it['y'] > 0)[0]; c = np.random.choice(pos) if len(pos) and np.random.rand() < .65 else np.random.randint(T); a = int(np.clip(c - np.random.randint(20, n - 10), 0, max(0, T - n)))
        idx = np.clip(a + np.arange(L) * sp, 0, T - 1); j = idx.astype(int); k = np.minimum(j + 1, T - 1); f = (idx - j)[:, None, None].astype(np.float32)
        if np.random.rand() < LOWF:  # טלפון איטי: 12 עד 20 תמונות בשנייה, ובין תמונה לתמונה קו ישר, כמו ב-MotionNet
            q = np.random.uniform(1.5, 2.5) * max(sp, .7); o = np.random.uniform(0, q); lo = np.clip(np.floor((idx - o) / q) * q + o, 0, T - 1); hi = np.clip(lo + q, 0, T - 1); f = np.clip((idx - lo) / np.maximum(hi - lo, 1e-6), 0, 1)[:, None, None].astype(np.float32); jj, k = np.round(lo).astype(int), np.round(hi).astype(int)
        else: jj = j
        w = it['w'][jj] * (1 - f) + it['w'][k] * f; w = w * np.random.uniform(.88, 1.12, (1, 1, 3)); w = w + np.random.normal(0, .012, w.shape)
        X.append(feat(w, it['psi'][j] + np.random.normal(0, .25), it['v'][j])); Y.append(it['y'][j]); Wt.append(it['wt'][j])
    return torch.tensor(np.array(X)).transpose(1, 2), torch.tensor(np.array(Y)), torch.tensor(np.array(Wt))
def train(tr, steps=700, rounds=2, seeds=1):
    for it in tr: it['y'], it['wt'] = label(it)
    p = np.array([len(it['g']) * (1 if it['W'] else .5) * (float(os.environ.get('BOOST', 1)) if it['set'] in EXN else 1) for it in tr], float); batch.p = p / p.sum()
    F = np.concatenate([feat(it['w'], it['psi'], it['v']) for it in tr]); mu, sd = torch.tensor(F.mean(0)), torch.tensor(F.std(0) + 1e-3)
    for r in range(rounds + 1):
        net = Net(F.shape[1]); net.mu, net.sd = mu, sd; st = steps if r == rounds else steps // 2; opt = torch.optim.AdamW(net.parameters(), 3e-3, weight_decay=.02); sch = torch.optim.lr_scheduler.OneCycleLR(opt, 4e-3, st)
        for _ in range(st):
            x, y, w = batch(tr); o = net((x - mu[None, :, None]) / sd[None, :, None]); l = nn.functional.cross_entropy(o, y, reduction='none', weight=torch.tensor([1., 1.6, 1.6, 1.6])); l = (l * w).sum() / w.sum(); opt.zero_grad(); l.backward(); opt.step(); sch.step()
        if r < rounds:
            for it in tr: it['y'], it['wt'] = label(it, np.log(prob(net, it) + 1e-9))
    return net
def prob(net, it):
    net.eval()
    with torch.no_grad(): x = torch.tensor(feat(it['w'], it['psi'], it['v'])).T[None]; o = torch.softmax(net((x - net.mu[None, :, None]) / net.sd[None, :, None]), 1)[0].T.numpy()
    net.train(); return o
def detect(P, g, v, th):  # שיא מקומי מעל הסף
    q = np.stack([np.convolve(P[:, k], [.25, .5, .25], 'same') for k in range(4)], 1); s = q[:, 1:].max(1); out = []
    for i in np.argsort(-s):
        if s[i] < th: break
        if all(abs(i - j) > 9 for j, _ in out): out.append((i, int(q[i, 1:].argmax()) + 1))
    return sorted((g[i], K[k], float(s[i])) for i, k in out)
def export(net, path, th=.5):  # משקלים לדפדפן
    r = lambda t: np.round(t.detach().numpy().astype(float), 4).tolist(); L = lambda m: dict(w=r(m.weight[:, :, 0]) if m.weight.shape[2] == 1 else np.round(m.weight.detach().numpy().transpose(0, 2, 1).astype(float), 4).tolist(), b=r(m.bias))
    d = dict(th=th, mu=r(net.mu), sd=r(net.sd), i=L(net.i), c=[L(c) for c in net.c], o=L(net.o)); open(path, 'w', encoding='utf8', newline='\n').write('// נוצר ב-qa/tcn_train.py --final. לא לערוך ידנית\nexport const TCN = ' + json.dumps(d, separators=(',', ':')) + ';\n')
if __name__ == '__main__' and '--final' in sys.argv:  # כל הסטים חוץ מהמאמן, שנשאר מבחן
    tr = [i for i in items if not i['coach'] or (i['set'] in EXN and i['set'] not in HOLD)]; net = train(tr, steps=1200); export(net, sys.argv[sys.argv.index('--final') + 1]); res = {}
    for it in items: res.setdefault(it['set'], {})[it['arm']] = dict(g=it['g'].tolist(), P=np.round(prob(net, it), 3).tolist())
    json.dump(res, open(sys.argv[2], 'w')); sys.exit()
if __name__ == '__main__':
    t0 = time.time(); res = {}; ses = [q for q in sorted({i['ses'] for i in items}) if not os.environ.get('FOLDS') or q in os.environ['FOLDS'].split(',')]; print({q: len({i['set'] for i in items if i['ses'] == q}) for q in ses})
    for q in ses:
        tr = [i for i in items if i['ses'] != q and not i['coach']]; te = [i for i in items if i['ses'] == q]; net = train(tr)
        for it in te: res.setdefault(it['set'], {})[it['arm']] = dict(g=it['g'].tolist(), P=np.round(prob(net, it), 3).tolist())
        print(q, round(time.time() - t0), 'שנ', flush=True)
    json.dump(res, open(sys.argv[2], 'w'))
