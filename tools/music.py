"""Performs the Rookie Island theme and writes assets/rookie-island.mp3.
Run: python3 tools/music.py <vsco-2-ce folder> <guitar folder>   (what it needs: see band.py)
"""
from band import *

# ---- score: 6/8, D major, 56 bars ----
E8 = 60 / 172; BARS = 56; TOT = BARS * 6
sect = [0, 4, 12, 20, 28, 36, 44, 52]
beat = np.full(TOT + 1, E8)
for i in range(TOT):  # breathe: tiny push inside phrases, ease into each new section
    p = (i / 6 - 4) % 8; beat[i] *= 1 - .018 * np.sin(np.pi * p / 8) + .05 * max(0, (p - 7.2) / .8)
T = np.concatenate([[0], np.cumsum(beat[:TOT])]); LEN = int(round(T[-1] * SR))
at = lambda e: float(np.interp(e, np.arange(TOT + 1), T))
bus = {k: np.zeros((LEN + SR * 8, 2)) for k in 'guitar lead piano pad celli flute violins harp marimba bass perc'.split()}
def put(b, y, t, g, pan=0.):
    i = int(t * SR)
    if i < 0: i += LEN  # an early upbeat belongs to the end of the loop
    l, r = np.cos((pan + 1) * np.pi / 4) * 1.414, np.sin((pan + 1) * np.pi / 4) * 1.414; bus[b][i:i + len(y)] += y * g * [l, r]
drift = 0.
def hum(s=.007):  # players drift slowly rather than jittering at random
    global drift; drift = drift * .85 + rng.normal(0, s * .5); return drift + rng.normal(0, s * .5)
def P(txt): return [(None if a == 'r' else midi(a), float(b)) for a, b in (w.split(':') for w in txt.replace('|', ' ').split())]
A1 = P('A4:1 D5:1 E5:1 F#5:3 | E5:2 D5:1 A4:3 | B4:1 D5:1 E5:1 D5:2 B4:1 | B4:3 A4:2 G4:1 | G4:1 B4:1 D5:1 E5:3 | F#5:2 E5:1 C#5:3 | D5:2 E5:1 F#5:2 A5:1 | E5:5 r:1')
A2 = A1[:-9] + P('F#5:2 E5:1 C#5:3 | B4:1 D5:1 F#5:1 E5:2 C#5:1 | D5:5 r:1')
B = P('D5:3 G5:2 F#5:1 | E5:3 A5:2 G5:1 | F#5:3 C#5:2 E5:1 | D5:5 C#5:1 | B4:2 D5:1 G5:2 A5:1 | B5:3 A5:2 G5:1 | F#5:2 D5:1 E5:2 F#5:1 | E5:5 r:1')
C = P('F#3:3 B3:3 | C#4:2 B3:1 A3:3 | B3:2 D4:1 G3:3 | A3:3 F#3:3 | G3:2 B3:1 E4:3 | D4:2 C#4:1 B3:3 | D4:3 A#3:3 | C#4:3 E4:3')
CH = dict(D='D2 A2 D3 F#3 A3 D4', AC='C#3 A2 E3 A3 C#4 E4', Bm='B2 F#3 B3 D4 F#4 B4', G='G2 D3 G3 B3 D4 G4', Em='E2 B2 G3 B3 D4 G4', A='A2 E3 A3 C#4 E4 A4', DF='F#2 D3 A3 D4 F#4 A4', Fm='F#2 C#3 F#3 A3 C#4 F#4', Gm='G2 D3 G3 A#3 D4 G4', As='A2 E3 A3 D4 E4 A4', G9='G2 D3 A3 B3 D4 A4')
CH = {k: [midi(n) for n in s.split()] for k, s in CH.items()}
pa1, pa2, pb, pc = 'D AC Bm G9 Em A DF As'.split(), 'D AC Bm G9 Em A G D'.split(), 'G A Fm Bm G A Bm As'.split(), 'Bm Fm G9 D Em Bm Gm A'.split()
prog = 'D G9 D G9'.split() + pa1 + pa2 + pb + pa2 + pc + pb + 'D G9 DF As'.split()

def melody(inst, b, notes, bar, g, pan=0., tr=0, leg=.09, atk=.03, rel=.16, grace=0, late=0.):
    e = bar * 6; tot = sum(d for _, d in notes)
    for i, (m, d) in enumerate(notes):
        if m is not None:
            ph = (e - bar * 6) / tot; hi = (m + tr - 74) / 24; g2 = g * (.8 + .3 * np.sin(np.pi * ((e / 24) % 1)) + .16 * hi + (.08 if d >= 3 else 0)) * rng.uniform(.93, 1.05); t = at(e) + hum() + late; dur = at(e + d) - at(e)
            if grace and d >= 3 and rng.random() < grace: put(b, inst.note(m + tr + 2, .07, .01, .05), t - .075, g2 * .5, pan)
            put(b, inst.note(m + tr, dur + leg, atk, rel), t, g2, pan)
        e += d
def ring(inst, b, m, e, d, g, pan=0., rel=.5): put(b, inst.note(m, at(min(TOT, e + d)) - at(e), 0, rel), at(e) + hum(), g * rng.uniform(.88, 1.1), pan)

pats = [[0, 2, 3, 4, 3, 2], [0, 2, 4, 3, 5, 3], [0, 3, 4, 5, 4, 2], [0, 2, 3, 5, 4, 3]]
for bar, name in enumerate(prog):
    c = CH[name]; e = bar * 6; s = max(i for i, x in enumerate(sect) if x <= bar); rel = bar - sect[s]
    # guitar arpeggio, with a different picking pattern every few bars
    q = pats[(bar * 3 + bar // 4) % 4]; dyn = [.9, .62, .72, .85, .85, .55, .85, .8][s]
    for i, k in enumerate(q):
        if (i == 5 and rng.random() < .18) or (s == 5 and i in (1, 4)): continue
        ring(guitar, 'guitar', c[k], e + i, 6 - i if k < 2 else 3.2, dyn * [1, .62, .7, .84, .62, .66][i], -.28, .6)
    # bass
    if s:
        r = c[0] if c[0] < 43 else c[0] - 12; ring(bass, 'bass', r, e, 3.2, 1); 
        if s not in (5,) and rng.random() < .8: ring(bass, 'bass', r + (7 if rng.random() < .6 and name != 'AC' else 0), e + 3, 2.4, .7)
        if s in (3, 4, 6) and rel % 2: ring(bass, 'bass', r, e + 5, 1, .5)
    # string pad: bowed chords that overlap by half a second
    if s >= 2 and s != 7 or bar == 52:
        dur = at(e + 6) - at(e); g = [0, 0, .55, .95, .8, .6, 1, .5][s] * (1 + .12 * np.sin(np.pi * rel / 8)); top = [x for x in c[2:5]]
        put('pad', celli.note(c[0] if c[0] > 40 else c[0] + 12, dur + .3, .32, .6), at(e) - .1, g * .8, .3)
        for i, m in enumerate(top): put('pad', violas.note(m, dur + .3, .38, .65), at(e) - .1 + rng.uniform(0, .05), g * .6, [.35, .1, -.1][i])
        if s in (3, 4, 6): put('pad', violins.note(c[4] + (12 if c[4] < 66 else 0), dur + .3, .4, .65), at(e) - .1, g * .42, -.4)
    # piano: open voicings under the tune, little answers where the tune rests
    if s in (1, 2): 
        ring(piano, 'piano', c[0] + 12, e, 6, .55, .15); ring(piano, 'piano', c[4], e + 3, 3, .42, .2)
    if s in (3, 6):
        for i, k in enumerate([1, 3, 5, 4, 5, 3]): ring(piano, 'piano', c[k] + (12 if k > 2 else 0), e + i, 6 - i, [.6, .3, .42, .5, .34, .3][i], .18)
    if s == 5: 
        for i, k in [(0, 0), (0, 2), (2, 3), (3, 4), (5, 5)]: ring(piano, 'piano', c[k] + (0 if i == 0 else 12), e + i, 6 - i, [.6, .38, .34, .42, .3][min(i, 4)], .12)
    # harp and marimba colour
    if rel == 0 and s in (2, 3, 4, 6): [ring(harp, 'harp', m, e - 1.5 + i * .25, 5, .35 + .05 * i, .45) for i, m in enumerate(sorted(c + [x + 12 for x in c[2:]])[1:8])] if e else None
    if s == 5: [ring(harp, 'harp', c[k] + 12, e + i, 5, .4, .45) for i, k in ((1, 3), (4, 5))]
    if s in (4, 6): [ring(marimba, 'marimba', c[k] + 12, e + i, 1.5, g, .5) for i, k, g in ((1, 3, .5), (2, 4, .65), (4, 5, .6), (5, 3, .42)) if rng.random() < .9]
    if s == 2 and rel >= 4: [ring(marimba, 'marimba', c[k] + 12, e + i, 1.5, .4, .5) for i, k in ((2, 4), (5, 3))]

melody(guitar, 'lead', A1, 4, 1.0, -.08, leg=.5, atk=0, rel=.5, grace=.25); melody(guitar, 'lead', [(m and m - 12, d) for m, d in A1], 4, .28, -.08, leg=.4, atk=0, rel=.5)
melody(flute, 'flute', A2, 12, .95, .12, grace=.3); melody(violins, 'violins', B, 20, 1., -.3, leg=.16, atk=.1, rel=.3, late=-.03); melody(celli, 'celli', B, 20, .5, .3, tr=-12, leg=.16, atk=.1, rel=.3)
melody(flute, 'flute', A2, 28, .9, .12, grace=.35); melody(violins, 'violins', A2, 28, .5, -.3, leg=.16, atk=.1, rel=.3, late=-.03)
melody(celli, 'celli', C, 36, 1.05, .15, leg=.18, atk=.09, rel=.35)
melody(violins, 'violins', B, 44, 1.05, -.3, leg=.16, atk=.1, rel=.3, late=-.03); melody(flute, 'flute', B, 44, .6, .15, tr=0); melody(celli, 'celli', B, 44, .5, .3, tr=-12, leg=.16, atk=.1, rel=.3)
# answers and countermelodies
melody(piano, 'piano', P('r:3 F#5:1 E5:1 D5:1 | A4:6'), 10, .5, .2, leg=.8, atk=0, rel=.6); melody(flute, 'flute', P('r:2 D5:1 E5:2 F#5:1 | A5:4 r:2'), 42, .55, .12)
melody(guitar, 'lead', P('r:3 A4:1 B4:1 D5:1 | E5:3 D5:3 | A4:3 r:3 | r:6'), 52, .7, -.08, leg=.6, atk=0, rel=.6); melody(flute, 'flute', P('F#5:3 E5:2 D5:1 | B4:3 A4:3'), 54, .5, .12)

# hand percussion: several takes of each stroke, soft and loose
D = 'VSCO 1 Percussion/drums/other/ethnic/congo/'; hits = {'lo': v(D + 'open/ethnicLowOpen_hit_mp*') + v(D + 'open/ethnicLowOpen_hit_pp*'), 'hi': v(D + 'muted/ethnicHigh_hit_mp*') + v(D + 'muted/ethnicHigh_hit_pp*'), 'sh': v("VSCO 1 Percussion/varWood/Camo's Shaker/*.wav"), 'tr': v('VSCO 1 Percussion/varMetal/triangle/1/triangle1_hit_pp.wav')}
hits = {k: [(lambda x: x / (np.abs(x).max() + 1e-9))(load(f)[:SR * 3]) for f in fs] for k, fs in hits.items()}
def hit(k, e, g, pan): put('perc', hits[k][rng.integers(len(hits[k]))], at(e) + hum(.006), g * rng.uniform(.8, 1.12), pan)
for bar in range(BARS):
    s = max(i for i, x in enumerate(sect) if x <= bar); e = bar * 6; f = [0, .35, .7, 1, 1, 0, 1, .3][s]
    if not f: continue
    for i, g in enumerate([.8, .38, .5, .7, .36, .6]):
        if rng.random() < .95: hit('sh', e + i, g * f * .22, .4)
    if s in (2, 3, 4, 6):
        hit('lo', e, .55 * f, -.15); hit('hi', e + 2, .22 * f, .1); hit('hi', e + 3, .4 * f, .1); hit('lo', e + 5, .3 * f, -.15)
        if (bar + 1) % 4 == 0: hit('hi', e + 4, .3 * f, .1); hit('hi', e + 4.5, .22 * f, .1)
    if bar in sect and s > 1: hit('tr', e, .16, .5)

gain = dict(guitar=.62, lead=.68, piano=.55, pad=.30, celli=.62, flute=.62, violins=.62, harp=.4, marimba=.3, bass=.72, perc=.9); send = dict(guitar=.16, lead=.24, piano=.24, pad=.5, celli=.4, flute=.42, violins=.48, harp=.4, marimba=.3, bass=.06, perc=.2)
master(bus, gain, send, LEN, 'rookie-island')
