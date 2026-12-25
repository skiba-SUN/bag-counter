# אותו מבחן לכל השיטות, לפי סשן. python -X utf8 qa/tcn_eval.py data.json [probs.json] [thr]
import json, sys, re, numpy as np
S = json.load(open(sys.argv[1], encoding='utf8')); P = json.load(open(sys.argv[2])) if len(sys.argv) > 2 else None; K = ['none', 'straight', 'hook', 'upper']
def session(s):
    if 'fast_' in s: return 'fast-' + s.split('fast_')[1][:4]
    d, t = re.search(r'12-(\d+)_(\d+)\.json', s).groups(); h = int(t[:-4] or 0) if len(t) > 4 else int(t[:-2] or 0); return f"{d}-{'a' if h < 6 else 'b' if h < 13 else 'c' if h < 15 else 'd' if h < 18 else 'e'}"
def peaks(d, th):
    g = np.array(d['g']); Q = np.array(d['P']); q = np.stack([np.convolve(Q[:, k], [.25, .5, .25], 'same') for k in range(4)], 1); s = q[:, 1:].max(1); o = []
    for i in np.argsort(-s):
        if s[i] < th: break
        if all(abs(i - j) > 9 for j in o): o.append(i)
    return [(g[i], K[int(q[i, 1:].argmax()) + 1]) for i in o]
def score(s, det):  # לכל חלון: האם זוהתה המכה הנכונה. מיותרות: זיהוי מסוג אחר, או מעבר למספר
    R = {}; used = set()
    for x in sorted(s['W'], key=lambda x: x['a']):
        if x['kind'] == 'none' or x['a'] > s['end']: continue
        c = [i for i, (a, k, t) in enumerate(det) if i not in used and a == x['arm'] and k == x['kind'] and x['a'] - 150 <= t <= x['b'] + 150]
        c = c[:x['n']]; used |= set(c); z = R.setdefault(x['kind'] + (' מהיר' if x.get('fast') else ''), [0, 0]); z[0] += len(c); z[1] += x['n']
    ex = [d for i, d in enumerate(det) if i not in used and d[2] < s['end'] and not any(a <= d[2] <= b for a, b in s['ignore'])]
    return R, len(ex), ex
def dets(s, m, th=.5):
    if m == 'רשת': return [(a, k, t) for a in 'LR' if a in P[s['set']] for t, k in peaks(P[s['set']][a], th)]
    return sorted([tuple(x) for x in s['det'][m]], key=lambda x: x[2])
if __name__ == '__main__':
    th = float(sys.argv[3]) if len(sys.argv) > 3 else .5; ms = ['4.9', '5.6'] + (['רשת'] if P else []); T = {}
    for s in S:
        if P and s['set'] not in P: continue
        for m in ms:
            R, e, _ = score(s, dets(s, m, th)); kind = 'coach' if s['set'].startswith('coach') else 'none' if all(x['kind'] == 'none' for x in s['W']) else 'x'; q = session(s['set']) + (' מאמן' if kind == 'coach' else ' בלי מכות' if kind == 'none' else '')
            z = T.setdefault(q, {}).setdefault(m, dict(ex=0, min=0)); z['ex'] += e; z['min'] += (s['t'][-1] - s['t'][0]) / 60000
            for k, v in R.items(): y = z.setdefault(k, [0, 0]); y[0] += v[0]; y[1] += v[1]
    for q in sorted(T):
        print('##', q)
        for m in ms:
            z = T[q][m]; h = [v for k, v in z.items() if isinstance(v, list)]; a, b = sum(v[0] for v in h), sum(v[1] for v in h); print('  ', m.ljust(5), f'{a}/{b}' + (f' = {100*a/b:.0f}%' if b else ''), '|', ' · '.join(f'{k} {v[0]}/{v[1]}' for k, v in sorted(z.items()) if isinstance(v, list)), f"| מיותרות {z['ex']} ({z['ex']/z['min']:.0f} לדקה)")
    for m in ms:
        z = {}; ex = 0
        for q in T:
            if 'מאמן' in q: continue
            ex += T[q][m]['ex']
            for k, v in T[q][m].items():
                if isinstance(v, list): y = z.setdefault(k, [0, 0]); y[0] += v[0]; y[1] += v[1]
        a, b = sum(v[0] for v in z.values()), sum(v[1] for v in z.values()); print('סה"כ', m, f'{a}/{b} = {100*a/b:.0f}% · מיותרות {ex} · דיוק {100*a/(a+ex):.0f}%', z)
