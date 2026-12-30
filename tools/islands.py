"""Performs the themes of the Port and of Jungle Island. Two original pieces for recorded instruments.
Run: python3 tools/islands.py <vsco-2-ce folder> <guitar folder> the-port|jungle-island   (what it needs: see band.py)
"""
from band import *
clarinet, horn = Inst(v('Woodwinds/Clarinet/susLong/*_v2_*.wav'), N, 12), Inst(v('Brass/F Horn/sus/*_v2_*.wav'), N, 12)
P = lambda txt: [(None if a == 'r' else midi(a), float(b)) for a, b in (w.split(':') for w in txt.replace('|', ' ').split())]
chord = lambda s: [midi(n) for n in s.split()]
drums = lambda *p: [(lambda x: x / (np.abs(x).max() + 1e-9))(load(f)[:SR * 4]) for q in p for f in v(f'Percussion/{q}')]

class Score:
    """4/4. Beats are quarter notes; the tempo breathes a little with every phrase of eight bars, off-beats are slightly late."""
    def __init__(s, bpm, bars, parts, swing=0.):
        n = bars * 4; b = np.full(n * 4 + 1, 15 / bpm); q = (np.arange(n * 4 + 1) / 16) % 8; b *= 1 - .012 * np.sin(np.pi * q / 8) + .05 * np.clip((q - 7.4) / .6, 0, 1); s.T = np.concatenate([[0], np.cumsum(b[:-1])]); s.g = np.arange(n * 4 + 1) / 4; s.end = n; s.LEN = int(round(s.T[-1] * SR)); s.bus = {k: np.zeros((s.LEN + SR * 8, 2)) for k in parts.split()}; s.swing = swing; s.drift = 0.
    def at(s, e): f = e % 1; return float(np.interp(e, s.g, s.T)) + (s.swing if .4 < f < .6 else 0)
    def hum(s, k=.007): s.drift = s.drift * .85 + rng.normal(0, k * .5); return s.drift + rng.normal(0, k * .5)
    def put(s, b, y, t, g, pan=0.):
        i = int(t * SR); i += s.LEN if i < 0 else 0; l, r = np.cos((pan + 1) * np.pi / 4) * 1.414, np.sin((pan + 1) * np.pi / 4) * 1.414; m = min(len(y), len(s.bus[b]) - i); s.bus[b][i:i + m] += y[:m] * g * [l, r]
    def ring(s, I, b, m, e, d, g, pan=0., rel=.5): s.put(b, I.note(m, s.at(min(s.end, e + d)) - s.at(e), 0, rel), s.at(e) + s.hum(), g * rng.uniform(.88, 1.1), pan)
    def hit(s, b, k, e, g, pan=0.): s.put(b, k[rng.integers(len(k))], s.at(e % s.end) + s.hum(.005), g * rng.uniform(.82, 1.12), pan)
    def tune(s, I, b, notes, bar, g, pan=0., tr=0, leg=.09, atk=.03, rel=.16, grace=0, late=0.):
        e = bar * 4
        for m, d in notes:
            if m is not None:
                g2 = g * (.8 + .2 * np.sin(np.pi * ((e / 16) % 1)) + .15 * (m + tr - 74) / 24 + (.08 if d >= 1.5 else 0)) * rng.uniform(.93, 1.05); t = s.at(e) + s.hum() + late
                if grace and d >= 1 and rng.random() < grace: s.put(b, I.note(m + tr + 2, .06, .01, .05), t - .07, g2 * .45, pan)
                s.put(b, I.note(m + tr, s.at(min(s.end, e + d)) - s.at(e) + leg, atk, rel), t, g2, pan)
            e += d
        assert (e - bar * 4) % 4 == 0, (e, 'a phrase must fill its bars')
    def swell(s, m, bar, g, pan, I, b='pad', beats=4): d = s.at((bar * 4) + beats - 1e-6) - s.at(bar * 4); s.put(b, I.note(m, d + .3, .35, .6), s.at(bar * 4) - .1 + rng.uniform(0, .04), g, pan)

bow = dict(leg=.16, atk=.1, rel=.3); pluck = dict(leg=.45, atk=0, rel=.5)
def port():
    """D minor, a walking tune for a harbour town: guitar and flute tell it, the strings lift it, the clarinet wonders what lies beyond."""
    s = Score(112, 60, 'guitar lead flute clar violins celli pad harp bass marimba perc', .012)
    A = P('A4:.5 D5:.5 F5:1 E5:.5 D5:.5 A4:1 | G4:.5 C5:.5 E5:1.5 D5:.5 C5:1 | A4:.5 C5:.5 F5:1 G5:.5 F5:.5 C5:1 | D5:3 r:.5 A4:.5 | A#4:.5 D5:.5 G5:1.5 F5:.5 E5:.5 D5:.5 | F5:1 E5:.5 D5:.5 A4:2')
    A1, A2 = A + P('D5:.5 E5:.5 F5:.5 E5:.5 D5:1 C#5:1 | E5:3 r:1'), A + P('A#4:.5 C5:.5 D5:.5 E5:.5 D5:1 C#5:1 | D5:3 r:1')
    B = P('D5:1 F5:.5 A#5:1.5 A5:1 | G5:1.5 E5:.5 C5:1 D5:1 | E5:1 C5:.5 E5:.5 A5:1.5 G5:.5 | F5:3 E5:.5 D5:.5 | G5:1 A#5:.5 A5:.5 G5:1 D5:1 | E5:1.5 F5:.5 G5:1 C5:1 | A5:2 G5:.5 F5:.5 C5:1 | E5:2 C#5:1 A4:1')
    C = P('D4:2 F4:1 A4:1 | A4:3 F4:1 | G4:1.5 A4:.5 A#4:1 D5:1 | C#5:3 r:1 | D5:1.5 C5:.5 A4:2 | A#4:1.5 G4:.5 D#4:2 | G4:1 A#4:1 D5:1.5 C5:.5 | A4:4')
    H = {k: chord(x) for k, x in dict(Dm='D2 A2 D3 F3 A3 D4', C='C3 G3 C4 E4 G4 C5', F='F2 C3 F3 A3 C4 F4', Bb='A#2 F3 A#3 D4 F4 A#4', Gm='G2 D3 G3 A#3 D4 G4', A='A2 E3 A3 C#4 E4 A4', As='A2 E3 A3 D4 E4 A4', Am='A2 E3 A3 C4 E4 A4', Eb='D#3 A#3 D#4 G4 A#4 D5', DF='F2 A2 D3 A3 D4 F4', B7='A#2 F3 A3 D4 F4 A4', CE='E2 C3 G3 C4 E4 G4').items()}
    a1, a2, b, c = 'Dm CE F Bb Gm DF As A'.split(), 'Dm CE F Bb Gm DF A Dm'.split(), 'Bb C Am Dm Gm CE F A'.split(), 'Dm B7 Gm A Dm Eb Gm A'.split()
    seq = 'Dm Gm Dm A'.split() + a1 + a2 + b + c + a2 + b + 'Dm Bb Gm A'.split(); starts = [0, 4, 12, 20, 28, 36, 44, 52]; seq = seq[:52] + 'Dm Bb F C Gm DF As A'.split()
    shaker, conga, tap, tumba, tamb, tri = drums('Tamb1-Shake_v1*'), drums('Conga-HitN_v[12]*'), drums('Conga-Tap1*'), drums('Tumba-HitN_v[12]*'), drums('Tamb1-Hit_v1*'), drums('Triangle6-Hit_v1*')
    for bar, n in enumerate(seq):
        c = H[n]; e = bar * 4; k = max(i for i, x in enumerate(starts) if x <= bar); r = bar - starts[k]; full = k in (3, 6); quiet = k in (0, 4)
        # guitar: a strolling pattern in eighths that leans on 1, the and of 2, and 4
        for i, (j, g) in enumerate(zip([[0, 2, 3, 2, 4, 2, 3, 5], [0, 3, 2, 4, 3, 5, 4, 2], [0, 2, 4, 3, 5, 3, 4, 2]][(bar + bar // 4) % 3], [1, .5, .62, .84, .55, .6, .8, .5])):
            if quiet and i % 2 and rng.random() < .55: continue
            s.ring(guitar, 'guitar', c[j], e + i / 2, 2.4, g * [.85, .7, .75, .85, .6, .8, .85, .6][k], -.3, .5)
        if k:  # bass walks to the next chord
            root = c[0] - 12 if c[0] > 43 else c[0]; nxt = H[seq[(bar + 1) % 60]][0]; nxt = nxt - 12 if nxt > 43 else nxt
            s.ring(bass, 'bass', root, e, 1.4, 1)
            if not quiet: s.ring(bass, 'bass', root + 7 if root + 7 < 46 else root, e + 1.5, 1, .62); s.ring(bass, 'bass', root, e + 2.5, 1, .7); (s.ring(bass, 'bass', nxt + (1 if nxt < root else -1), e + 3.5, .5, .5) if bar % 2 else None)
        if k in (2, 3, 4, 5, 6):
            g = [0, 0, .5, .85, .6, .7, 1, 0][k]; s.swell(c[0] if c[0] > 40 else c[0] + 12, bar, g * .8, .3, celli); [s.swell(m, bar, g * .55, q, violas) for m, q in zip(c[2:5], (.35, .1, -.12))]
            if full: s.swell(c[4] + (12 if c[4] < 66 else 0), bar, g * .38, -.4, violins)
        if full or k == 5: [s.ring(marimba, 'marimba', c[j] + 12, e + t, .8, g, .5) for t, j, g in ((.5, 3, .5), (1.5, 4, .62), (2.5, 3, .5), (3, 5, .6)) if rng.random() < .9]
        if k == 4: [s.ring(harp, 'harp', c[j] + 12, e + t, 3, .5, .45) for t, j in ((0, 2), (.5, 3), (1, 4), (2.5, 5))]
        if r == 0 and k in (3, 5, 6): [s.ring(harp, 'harp', m, e - 1 + i / 6, 3, .3 + .05 * i, .45) for i, m in enumerate(sorted(c + [x + 12 for x in c[2:]])[2:8])]; s.hit('perc', tri, e, .2, .5)
        f = [0, .5, .75, 1, .25, .85, 1, .5][k]
        if f:
            for i, g in enumerate([.7, .3, .55, .34, .7, .3, .55, .42]): rng.random() < .95 and s.hit('perc', shaker, e + i / 2, g * f * .16, .4)
            if not quiet: s.hit('perc', tumba, e, .5 * f, -.2); s.hit('perc', conga, e + 1.5, .34 * f, .1); s.hit('perc', tap, e + 2, .22 * f, .1); s.hit('perc', conga, e + 3, .4 * f, .1); s.hit('perc', tumba, e + 3.5, .3 * f, -.2)
            if full: s.hit('perc', tamb, e + 1, .12, .4); s.hit('perc', tamb, e + 3, .15, .4)
            if bar % 8 == 3 and not quiet: s.hit('perc', conga, e + 3.25, .25 * f, .1); s.hit('perc', conga, e + 3.75, .3 * f, .1)
    s.tune(guitar, 'lead', A1, 4, 1.05, -.05, grace=.2, **pluck); s.tune(guitar, 'lead', [(m and m - 12, d) for m, d in A1], 4, .25, -.05, **pluck)
    s.tune(flute, 'flute', A2, 12, .95, .12, grace=.3); s.tune(guitar, 'lead', A2, 12, .4, -.1, tr=-12, **pluck)
    s.tune(violins, 'violins', B, 20, 1, -.3, late=-.03, **bow); s.tune(celli, 'celli', B, 20, .5, .3, tr=-12, **bow); s.tune(flute, 'flute', P('r:16 | r:4 | r:2 G5:.5 A5:.5 A#5:1 | C6:2 A5:2 | r:4'), 20, .5, .15)
    s.tune(clarinet, 'clar', C, 28, 1, .1, leg=.12, atk=.05, rel=.25); s.tune(flute, 'flute', P('r:8 | r:8 | r:4 | r:2 G5:1 F5:1 | r:4 | C#5:1 E5:1 A5:2'), 28, .45, .2)
    s.tune(flute, 'flute', A2, 36, .85, .15, grace=.3); s.tune(violins, 'violins', A2, 36, .6, -.3, late=-.03, **bow); s.tune(celli, 'celli', P('D3:2 F3:2 | E3:3 G3:1 | F3:2 A3:2 | A#3:2 A3:1 F3:1 | G3:3 A#3:1 | A3:2 F3:2 | E3:2 A3:2 | D3:4'), 36, .6, .3, **bow)
    s.tune(violins, 'violins', B, 44, 1.08, -.3, late=-.03, **bow); s.tune(flute, 'flute', B, 44, .6, .15); s.tune(celli, 'celli', B, 44, .55, .3, tr=-12, **bow)
    s.tune(guitar, 'lead', P('A4:.5 D5:.5 F5:1 E5:2 | r:4 | A4:.5 C5:.5 F5:1 G5:2 | r:4 | A#4:.5 D5:.5 G5:1 F5:1 E5:1 | D5:2 A4:2 | r:8'), 52, .85, -.05, **pluck); s.tune(clarinet, 'clar', P('r:4 | D5:1.5 C5:.5 A#4:2 | r:4 | E5:1.5 D5:.5 C5:2 | r:8 | D5:2 E5:2 | C#5:4'), 52, .6, .15, leg=.12, atk=.05, rel=.25)
    master(s.bus, dict(guitar=.6, lead=.7, flute=.62, clar=.6, violins=.6, celli=.55, pad=.3, harp=.42, bass=.72, marimba=.26, perc=.95), dict(guitar=.16, lead=.24, flute=.42, clar=.42, violins=.48, celli=.4, pad=.5, harp=.4, bass=.06, marimba=.3, perc=.2), s.LEN, 'the-port')

def jungle():
    """E dorian over hand drums in groups of 3+3+2: marimba and log drums make the path, the flute calls from the trees, horns and strings open the view."""
    s = Score(108, 60, 'marimba logs drums shake flute horn violins celli pad harp bass big guitar', .01)
    A = P('E5:1.5 G5:.5 A5:.5 B5:1.5 | A5:.5 G5:.5 E5:1 D5:.5 E5:1.5 | C#5:1.5 E5:.5 A5:.5 G5:1.5 | E5:3 r:1 | G5:1.5 A5:.5 G5:.5 E5:1.5 | F#5:1 A5:.5 F#5:.5 D5:2')
    A1, A2 = A + P('E5:.5 D5:.5 B4:1 D5:.5 E5:1.5 | E5:3 r:1'), A + P('E5:.5 G5:.5 A5:1 B5:.5 D6:1.5 | B5:3 r:1')
    B = P('B4:1 D5:1 G5:1.5 F#5:.5 | A5:2.5 F#5:.5 D5:1 | E5:1 G5:.5 A5:.5 C6:1.5 B5:.5 | B5:3 G5:1 | E5:1 G5:1 B5:1 A5:1 | G5:1.5 A5:.5 B5:1 D5:1 | F#5:1.5 G5:.5 A5:2 | B5:1.5 A5:.5 F#5:1 D#5:1')
    H = {k: chord(x) for k, x in dict(Em='E2 B2 E3 G3 B3 E4', A='A2 E3 A3 C#4 E4 A4', C='C3 G3 C4 E4 G4 B4', D='D3 A3 D4 F#4 A4 D5', G='G2 D3 G3 B3 D4 G4', Am='A2 E3 A3 C4 E4 A4', B='B2 F#3 B3 D#4 F#4 B4', Bm='B2 F#3 B3 D4 F#4 B4').items()}
    a, b, c = 'Em Em A A C D Em Em'.split(), 'G D Am Em C G D B'.split(), 'Em Em C C Am Am Bm B'.split(); seq = ['Em'] * 4 + a + a + b + c + a + b + 'Em Em A A C D Em Em'.split(); starts = [0, 4, 12, 20, 28, 36, 44, 52]
    lo, hi, conga, quinto, tumba, tap, shaker, guiro, big, tri, cym = drums('LogDrumLo_MedM_v[23]*'), drums('LogDrumHi_MedM_v[23]*'), drums('Conga-HitN_v[12]*'), drums('Quinto-HitN_v[12]*'), drums('Tumba-HitN_v[23]*'), drums('Conga-Tap1*', 'Quinto-Tap1*'), drums('Tamb1-Shake*'), drums('Guiro-Hit*'), drums('BDrumNewhit_v4*'), drums('Triangle3-Hit_v1*'), drums('susCymb1-cresc-Short*')
    for bar, n in enumerate(seq):
        c = H[n]; e = bar * 4; k = max(i for i, x in enumerate(starts) if x <= bar); r = bar - starts[k]; full = k in (3, 6); f = [.7, .8, .9, 1, .45, .95, 1.05, .7][k]
        # marimba: the same small figure climbs and falls with the chord, never two bars alike
        pat = [(0, 2), (.5, 4), (1, 3), (1.5, 2), (2, 4), (2.5, 5), (3, 4), (3.5, 3)] if bar % 2 == 0 else [(0, 2), (.5, 3), (1.5, 4), (2, 5), (2.5, 4), (3, 3), (3.5, 4)]
        if k or bar > 1: [s.ring(marimba, 'marimba', c[j] + 12, e + t, .9, (.95 if t in (0, 1.5, 3) else .5) * [.6, .8, .85, .7, 1, .85, .7, .8][k], .3) for t, j in pat if rng.random() < .93]
        [s.hit('logs', lo if j else hi, e + t, g * f, -.35 if j else -.1) for t, j, g in ((0, 1, .8), (.75, 0, .35), (1.5, 1, .6), (2, 0, .45), (2.75, 0, .32), (3, 1, .62), (3.5, 0, .4)) if rng.random() < (.96 if g > .5 else .75)]
        if k != 4 or r > 3:
            s.hit('drums', tumba, e, .8 * f, -.15); s.hit('drums', conga, e + 1.5, .5 * f, .15); s.hit('drums', tumba, e + 2.5, .4 * f, -.15); s.hit('drums', quinto, e + 3, .5 * f, .3); [s.hit('drums', tap, e + t, .16 * f, .15) for t in (.5, 1, 2, 3.5) if rng.random() < .8]
            if bar % 4 == 3: [s.hit('drums', quinto if i % 2 else conga, e + 2.5 + i / 4, (.3 + .07 * i) * f, .3 - .1 * i) for i in range(6)]
        if k: [s.hit('shake', shaker, e + i / 2, (.7 if i % 2 else .4) * f * .5, .45) for i in range(8)]
        if k in (2, 5, 6) and bar % 2: s.hit('shake', guiro, e + 2, .3, -.5)
        if r == 0: s.hit('big', big, e, .9 if k in (1, 3, 5, 6) else .5); s.hit('shake', tri, e, .25, .5)
        if r == 7 and k in (2, 5) or bar == 3: s.put('shake', cym[0], s.at(e + 4 - 1e-6) - 1.5, .22, 0)
        root = c[0] - 12 if c[0] > 43 else c[0]
        if k: s.ring(bass, 'bass', root, e, 1.4, 1); k != 4 and (s.ring(bass, 'bass', root, e + 1.5, 1.2, .7), s.ring(bass, 'bass', root + 7 if root + 7 < 46 else root + 12 if root < 32 else root, e + 3, 1, .7))
        if k > 1:
            g = [0, 0, .45, .9, .75, .6, 1, .4][k]; s.swell(c[0] if c[0] > 40 else c[0] + 12, bar, g * .85, .3, celli); [s.swell(m, bar, g * .55, q, violas) for m, q in zip(c[2:5], (.35, .1, -.12))]
            if full: s.swell(c[4] + (12 if c[4] < 66 else 0), bar, g * .4, -.4, violins)
        if full or k == 5: [s.ring(guitar, 'guitar', c[j], e + t, 1.4, g * .7, -.35, .4) for t, j, g in ((0, 1, .8), (0, 3, .5), (1.5, 2, .6), (1.5, 4, .5), (3, 3, .6), (3, 5, .5))]
        if k == 4 or r == 7 and k in (1, 2, 5): [s.ring(harp, 'harp', c[j % 6] + 12 * (j // 6 + 1), e + 2 + j / 4 if k != 4 else e + j / 2, 3, .42, .5) for j in (range(8) if k != 4 else (1, 3, 5, 4))]
    s.tune(flute, 'flute', A1, 4, 1, .1, grace=.4); s.tune(flute, 'flute', A2, 12, 1, .1, grace=.4); s.tune(celli, 'celli', P('E3:4 | G3:2 B3:2 | A3:3 G3:1 | A3:4 | G3:2 E3:2 | F#3:2 A3:2 | B3:3 A3:1 | B3:4'), 12, .6, .3, **bow)
    s.tune(violins, 'violins', B, 20, 1.02, -.3, late=-.03, **bow); s.tune(horn, 'horn', B, 20, .75, .2, tr=-12, leg=.14, atk=.06, rel=.3)
    s.tune(horn, 'horn', P('B3:2 E4:1 G4:1 | F#4:3 E4:1 | G4:2 E4:1 C4:1 | D4:4 | E4:2 A4:1 G4:1 | E4:3 r:1 | D4:1 F#4:1 B4:2 | D#4:4'), 28, .85, .15, leg=.14, atk=.06, rel=.3); s.tune(flute, 'flute', P('r:4 | r:1 B5:.5 D6:.5 B5:2 | r:4 | r:1 A5:.5 B5:.5 G5:2 | r:4 | r:1 E5:.5 G5:.5 A5:2 | r:4 | F#5:1 A5:1 B5:2'), 28, .5, -.3, grace=.6)
    s.tune(flute, 'flute', A2, 36, .95, .1, grace=.4); s.tune(violins, 'violins', A2, 36, .55, -.3, late=-.03, **bow); s.tune(violins, 'violins', B, 44, 1.08, -.3, late=-.03, **bow); s.tune(horn, 'horn', B, 44, .85, .2, tr=-12, leg=.14, atk=.06, rel=.3); s.tune(flute, 'flute', B, 44, .55, .12)
    s.tune(flute, 'flute', P('E5:1.5 G5:.5 B5:2 | r:4 | C#5:1.5 E5:.5 A5:2 | r:4 | G5:1.5 E5:.5 D5:2 | r:4 | B4:1 D5:1 E5:2 | r:4'), 52, .7, .1, grace=.4)
    master(s.bus, dict(marimba=.5, logs=.85, drums=.95, shake=.5, flute=.66, horn=.5, violins=.58, celli=.55, pad=.3, harp=.36, bass=.7, big=.8, guitar=.4), dict(marimba=.28, logs=.3, drums=.24, shake=.2, flute=.55, horn=.5, violins=.5, celli=.4, pad=.5, harp=.45, bass=.06, big=.35, guitar=.2), s.LEN, 'jungle-island', 2.9)
{'the-port': port, 'jungle-island': jungle}[sys.argv[3]]()
